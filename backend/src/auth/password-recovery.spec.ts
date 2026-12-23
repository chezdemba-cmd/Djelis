import {
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { createHash } from "crypto";
import { AuthService } from "./auth.service";

describe("Password recovery", () => {
  const account = { id: "one", email: "User@example.org" };
  const digest = (token: string) =>
    createHash("sha256").update(token).digest("hex");
  const user = {
    findMany: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    findFirst: jest.fn(),
  };
  const session = { deleteMany: jest.fn() };
  const email = { isConfigured: jest.fn(), sendPasswordReset: jest.fn() };
  const prisma = {
    user,
    $transaction: (fn: (tx: object) => Promise<void>) => fn({ user, session }),
  };
  const service = new AuthService(
    prisma as never,
    {} as never,
    email as never,
    {} as never
  );
  beforeEach(() => {
    jest.resetAllMocks();
    email.isConfigured.mockReturnValue(true);
    email.sendPasswordReset.mockResolvedValue({ delivered: true });
    user.findMany.mockResolvedValue([account]);
  });

  it("refuses phone-only accounts in production while SMS is unavailable", async () => {
    const previous = process.env.NODE_ENV;
    const findUnique = jest.fn();
    const withoutSms = new AuthService(
      { user: { findUnique } } as never,
      {} as never,
      email as never,
      { isConfigured: () => false } as never
    );
    process.env.NODE_ENV = "production";
    try {
      await expect(
        withoutSms.register({ phone: "+22370000000", password: "password123" })
      ).rejects.toThrow(ServiceUnavailableException);
      expect(findUnique).not.toHaveBeenCalled();
    } finally {
      process.env.NODE_ENV = previous;
    }
  });

  it("reports missing mail configuration before looking up an account", async () => {
    email.isConfigured.mockReturnValue(false);
    await expect(service.forgotPassword(account.email)).rejects.toThrow(
      ServiceUnavailableException
    );
    expect(user.findMany).not.toHaveBeenCalled();
  });

  it("sends a link to the registered address only for a unique active match", async () => {
    const result = await service.forgotPassword("user@example.org");
    const [address, link] = email.sendPasswordReset.mock.calls[0];
    expect(address).toBe(account.email);
    const token = new URL(link).searchParams.get("token");
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect(user.update.mock.calls[0][0].data.passwordResetTokenHash).toBe(
      digest(token ?? "")
    );
    user.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([account, { id: "two" }]);
    await expect(service.forgotPassword(account.email)).resolves.toEqual(
      result
    );
    await expect(service.forgotPassword(account.email)).resolves.toEqual(
      result
    );
    expect(email.sendPasswordReset).toHaveBeenCalledTimes(1);
    expect(user.update).toHaveBeenCalledTimes(1);
  });

  it("sends at most one link every two minutes per account", async () => {
    const minutes = (n: number) => new Date(Date.now() + n * 60 * 1000);
    user.findMany
      .mockResolvedValueOnce([
        { ...account, passwordResetExpiresAt: minutes(59) },
      ])
      .mockResolvedValueOnce([
        { ...account, passwordResetExpiresAt: minutes(50) },
      ]);
    const quiet = await service.forgotPassword(account.email);
    expect(email.sendPasswordReset).not.toHaveBeenCalled();
    await expect(service.forgotPassword(account.email)).resolves.toEqual(quiet);
    expect(email.sendPasswordReset).toHaveBeenCalledTimes(1);
  });

  it("clears only the undelivered token", async () => {
    email.sendPasswordReset.mockResolvedValue({ delivered: false });
    await service.forgotPassword(account.email);
    expect(user.updateMany).toHaveBeenCalledWith({
      where: {
        id: account.id,
        passwordResetTokenHash:
          user.update.mock.calls[0][0].data.passwordResetTokenHash,
      },
      data: { passwordResetTokenHash: null, passwordResetExpiresAt: null },
    });
  });

  it("rejects expired links before changing the password", async () => {
    user.findFirst.mockResolvedValue({
      ...account,
      passwordResetExpiresAt: new Date(0),
    });
    await expect(
      service.resetPassword("a".repeat(64), "password123")
    ).rejects.toThrow(UnauthorizedException);
    expect(user.updateMany).not.toHaveBeenCalled();
    expect(session.deleteMany).not.toHaveBeenCalled();
  });

  it("consumes the token once even when two requests found it valid", async () => {
    const token = "b".repeat(64);
    user.findFirst.mockResolvedValue({
      ...account,
      passwordResetExpiresAt: new Date(Date.now() + 60000),
    });
    user.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    await expect(service.resetPassword(token, "password123")).resolves.toEqual({
      success: true,
    });
    await expect(service.resetPassword(token, "password123")).rejects.toThrow(
      UnauthorizedException
    );
    expect(user.updateMany).toHaveBeenCalledWith({
      where: {
        id: account.id,
        isActive: true,
        passwordResetTokenHash: digest(token),
        passwordResetExpiresAt: { gt: expect.any(Date) },
      },
      data: {
        passwordHash: expect.any(String),
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
      },
    });
    expect(session.deleteMany).toHaveBeenCalledTimes(1);
    expect(session.deleteMany).toHaveBeenCalledWith({
      where: { userId: account.id },
    });
  });
});
