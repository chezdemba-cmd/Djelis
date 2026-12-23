import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { PrismaService } from "../prisma.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcryptjs";
import * as crypto from "crypto";
import { EmailService, SmsService } from "../notifications/public";

const BCRYPT_ROUNDS = 12;

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private email: EmailService,
    private sms: SmsService
  ) {}

  async register(
    dto: RegisterDto,
    deviceInfo?: { uuid: string; name?: string; os?: string }
  ) {
    if (!dto.email && !dto.phone) {
      throw new BadRequestException(
        "Veuillez fournir au moins un email ou un numéro de téléphone."
      );
    }

    // Sans SMS, un compte par téléphone seul ne pourrait être ni vérifié ni
    // récupéré : ne pas en créer.
    if (
      !dto.email &&
      process.env.NODE_ENV === "production" &&
      !this.sms.isConfigured()
    ) {
      throw new ServiceUnavailableException(
        "L'inscription par téléphone est indisponible. Utilisez votre adresse e-mail."
      );
    }

    // Check if user already exists
    if (dto.email) {
      const existingEmail = await this.prisma.user.findUnique({
        where: { email: dto.email },
      });
      if (existingEmail) {
        throw new ConflictException("Cet email est déjà enregistré.");
      }
    }

    if (dto.phone) {
      const existingPhone = await this.prisma.user.findUnique({
        where: { phone: dto.phone },
      });
      if (existingPhone) {
        throw new ConflictException(
          "Ce numéro de téléphone est déjà enregistré."
        );
      }
    }

    // Hash password
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    // Create user and default profile
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        phone: dto.phone,
        passwordHash,
        profiles: {
          create: {
            name: dto.email ? dto.email.split("@")[0] : "Profil 1",
          },
        },
      },
      include: {
        profiles: true,
      },
    });

    // Vérification de contact : e-mail par lien, téléphone par OTP. Non
    // bloquant (l'utilisateur reçoit ses jetons), mais l'état est réel.
    if (user.email) {
      await this.issueEmailVerification(user.id, user.email);
    }
    if (user.phone) {
      await this.sendPhoneOtp(user.id, user.phone);
    }

    return await this.generateUserTokens(user.id, user.role, deviceInfo);
  }

  /** Génère un token de vérification d'e-mail (24 h), le stocke haché et l'envoie. */
  private async issueEmailVerification(userId: string, email: string) {
    const token = crypto.randomBytes(32).toString("hex");
    const emailVerificationTokenHash = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");
    const emailVerificationExpiresAt = new Date(
      Date.now() + 24 * 60 * 60 * 1000
    );

    await this.prisma.user.update({
      where: { id: userId },
      data: { emailVerificationTokenHash, emailVerificationExpiresAt },
    });

    const appUrl = process.env.APP_URL || "https://djelis.com";
    await this.email.sendEmailVerification(
      email,
      `${appUrl}/verify-email?token=${token}`
    );

    if (
      process.env.NODE_ENV !== "production" &&
      process.env.AUTH_DEBUG_CODES === "true"
    ) {
      console.warn(
        `[AUTH DEBUG] Email verification token for ${email}: ${token}`
      );
    }
  }

  /** Génère un OTP (5 min), le stocke haché et l'envoie par SMS. */
  private async sendPhoneOtp(userId: string, phone: string) {
    const code = crypto.randomInt(100000, 999999).toString();
    const otpCodeHash = crypto.createHash("sha256").update(code).digest("hex");
    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await this.prisma.user.update({
      where: { id: userId },
      data: { otpCodeHash, otpExpiresAt },
    });

    await this.sms.sendOtp(phone, code);

    if (
      process.env.NODE_ENV !== "production" &&
      process.env.AUTH_DEBUG_CODES === "true"
    ) {
      console.warn(`[AUTH DEBUG] OTP for ${phone}: ${code}`);
    }
  }

  /** Confirme une adresse e-mail à partir du token reçu par lien. */
  async verifyEmail(token: string) {
    const tokenHash = crypto
      .createHash("sha256")
      .update(token || "")
      .digest("hex");
    const user = await this.prisma.user.findFirst({
      where: { emailVerificationTokenHash: tokenHash },
    });

    if (
      !user ||
      !user.emailVerificationExpiresAt ||
      user.emailVerificationExpiresAt.getTime() < Date.now()
    ) {
      throw new UnauthorizedException(
        "Lien de vérification invalide ou expiré."
      );
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerifiedAt: new Date(),
        emailVerificationTokenHash: null,
        emailVerificationExpiresAt: null,
      },
    });

    return { success: true, message: "Adresse e-mail confirmée." };
  }

  /** Renvoie un e-mail de vérification (réponse générique anti-énumération). */
  async resendEmailVerification(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user && !user.emailVerifiedAt) {
      await this.issueEmailVerification(user.id, email);
    }
    return {
      success: true,
      message:
        "Si ce compte existe et n'est pas vérifié, un e-mail a été envoyé.",
    };
  }

  async login(
    dto: LoginDto,
    deviceInfo?: { uuid: string; name?: string; os?: string }
  ) {
    if (!dto.email && !dto.phone) {
      throw new BadRequestException(
        "Veuillez fournir votre email ou numéro de téléphone."
      );
    }

    let user;
    if (dto.email) {
      user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    } else if (dto.phone) {
      user = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
    }

    if (!user || !user.isActive) {
      throw new UnauthorizedException(
        "Identifiants incorrects ou compte désactivé."
      );
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.passwordHash
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException("Identifiants incorrects.");
    }

    return await this.generateUserTokens(user.id, user.role, deviceInfo);
  }

  async refresh(refreshToken: string) {
    const jwtRefreshSecret = process.env.JWT_REFRESH_SECRET as string;
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: jwtRefreshSecret,
      });

      // Calculate token hash
      const tokenHash = crypto
        .createHash("sha256")
        .update(refreshToken)
        .digest("hex");

      // Verify that session exists in DB and is not expired
      const session = await this.prisma.session.findUnique({
        where: { tokenHash },
      });

      if (!session || session.expiresAt.getTime() < Date.now()) {
        throw new UnauthorizedException(
          "Session révoquée, invalide ou expirée."
        );
      }

      // Rotate token: delete old session
      await this.prisma.session.delete({
        where: { id: session.id },
      });

      // Generate new tokens (creates a new session)
      return await this.generateUserTokens(payload.sub, payload.role, {
        uuid: session.deviceUuid || undefined,
      });
    } catch (e) {
      throw new UnauthorizedException(
        "Token de rafraîchissement invalide, expiré ou révoqué."
      );
    }
  }

  async requestOtp(phone: string) {
    const user = await this.prisma.user.findUnique({ where: { phone } });
    // Réponse générique dans tous les cas pour éviter l'énumération de comptes.
    if (!user) return { success: true };

    await this.sendPhoneOtp(user.id, phone);
    return { success: true };
  }

  async verifyOtp(phone: string, otp: string) {
    const user = await this.prisma.user.findUnique({ where: { phone } });
    if (!user || !user.otpCodeHash || !user.otpExpiresAt) {
      throw new UnauthorizedException("Code invalide ou expiré.");
    }
    if (user.otpExpiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException("Code invalide ou expiré.");
    }

    const otpHash = crypto
      .createHash("sha256")
      .update(otp || "")
      .digest("hex");
    if (otpHash !== user.otpCodeHash) {
      throw new UnauthorizedException("Code invalide ou expiré.");
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        otpCodeHash: null,
        otpExpiresAt: null,
        phoneVerifiedAt: user.phoneVerifiedAt ?? new Date(),
      },
    });

    return { success: true, message: "Vérification réussie" };
  }

  async forgotPassword(email: string) {
    if (!this.email.isConfigured()) {
      throw new ServiceUnavailableException(
        "La récupération par e-mail est temporairement indisponible."
      );
    }
    // Older mobile accounts may use mixed case. Never pick an ambiguous match.
    const users = await this.prisma.user.findMany({
      where: { email: { equals: email, mode: "insensitive" }, isActive: true },
      select: { id: true, email: true, passwordResetExpiresAt: true },
      take: 2,
    });
    const user = users.length === 1 ? users[0] : null;
    // Un seul e-mail par compte toutes les deux minutes : évite d'inonder une
    // boîte et d'épuiser le quota d'envoi. La réponse reste identique.
    const recent =
      user?.passwordResetExpiresAt?.getTime() > Date.now() + 58 * 60 * 1000;
    if (user?.email && !recent) {
      const token = crypto.randomBytes(32).toString("hex");
      const passwordResetTokenHash = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");
      const passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000);

      await this.prisma.user.update({
        where: { id: user.id },
        data: { passwordResetTokenHash, passwordResetExpiresAt },
      });

      const appUrl = (process.env.APP_URL || "https://djelis.com").replace(
        /\/+$/,
        ""
      );
      const resetUrl = `${appUrl}/reset-password?token=${token}`;
      const delivery = await this.email.sendPasswordReset(user.email, resetUrl);
      if (!delivery.delivered) {
        await this.prisma.user.updateMany({
          where: { id: user.id, passwordResetTokenHash },
          data: { passwordResetTokenHash: null, passwordResetExpiresAt: null },
        });
      }
    }

    // Réponse générique dans tous les cas pour éviter l'énumération de comptes.
    return {
      success: true,
      message:
        "Si ce compte existe, vous recevrez un lien de réinitialisation.",
    };
  }

  async resetPassword(token: string, newPassword: string) {
    if (!newPassword || newPassword.length < 8) {
      throw new BadRequestException(
        "Le mot de passe doit contenir au moins 8 caracteres."
      );
    }
    const tokenHash = crypto
      .createHash("sha256")
      .update(token || "")
      .digest("hex");
    const user = await this.prisma.user.findFirst({
      where: { passwordResetTokenHash: tokenHash },
    });

    if (
      !user ||
      !user.passwordResetExpiresAt ||
      user.passwordResetExpiresAt.getTime() < Date.now()
    ) {
      throw new UnauthorizedException(
        "Lien de réinitialisation invalide ou expiré."
      );
    }

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await this.prisma.$transaction(async (tx) => {
      const changed = await tx.user.updateMany({
        where: {
          id: user.id,
          isActive: true,
          passwordResetTokenHash: tokenHash,
          passwordResetExpiresAt: { gt: new Date() },
        },
        data: {
          passwordHash,
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
        },
      });
      if (changed.count !== 1) {
        throw new UnauthorizedException(
          "Lien de réinitialisation invalide ou expiré."
        );
      }
      await tx.session.deleteMany({ where: { userId: user.id } });
    });

    return { success: true };
  }

  async logout(refreshToken: string) {
    const tokenHash = crypto
      .createHash("sha256")
      .update(refreshToken)
      .digest("hex");

    try {
      await this.prisma.session.delete({
        where: { tokenHash },
      });
    } catch (_) {
      // Ignore if session does not exist
    }
  }

  private async generateUserTokens(
    userId: string,
    role: string,
    deviceInfo?: { uuid: string; name?: string; os?: string }
  ) {
    const jwtSecret = process.env.JWT_SECRET as string;
    const jwtRefreshSecret = process.env.JWT_REFRESH_SECRET as string;

    const payload = { sub: userId, role };
    const accessToken = this.jwtService.sign(payload, {
      expiresIn: "15m",
      secret: jwtSecret,
    });
    const refreshToken = this.jwtService.sign(
      { ...payload, jti: crypto.randomUUID() },
      {
        expiresIn: "30d",
        secret: jwtRefreshSecret,
      }
    );

    if (deviceInfo?.uuid) {
      await this.prisma.device.upsert({
        where: {
          userId_deviceUuid: {
            userId,
            deviceUuid: deviceInfo.uuid,
          },
        },
        update: {
          deviceName: deviceInfo.name || null,
          os: deviceInfo.os || null,
          lastActiveAt: new Date(),
        },
        create: {
          userId,
          deviceUuid: deviceInfo.uuid,
          deviceName: deviceInfo.name || null,
          os: deviceInfo.os || null,
        },
      });

      // Clean up previous sessions for this user on this device to avoid accumulation
      await this.prisma.session.deleteMany({
        where: {
          userId,
          deviceUuid: deviceInfo.uuid,
        },
      });
    }

    // Hash the refresh token
    const tokenHash = crypto
      .createHash("sha256")
      .update(refreshToken)
      .digest("hex");

    // Save active session in DB (30 days validity matching JWT expiration)
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    await this.prisma.session.create({
      data: {
        userId,
        tokenHash,
        deviceUuid: deviceInfo?.uuid || null,
        expiresAt,
      },
    });

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        profiles: true,
        subscriptions: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException("Utilisateur introuvable.");
    }

    const activeSub = user.subscriptions.some(
      (sub) => sub.status === "ACTIVE" && sub.endsAt.getTime() > Date.now()
    );

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        id: user.id,
        email: user.email || null,
        phone: user.phone || null,
        // null = non applicable (pas de contact de ce type sur le compte).
        phone_verified: user.phone ? Boolean(user.phoneVerifiedAt) : null,
        email_verified: user.email ? Boolean(user.emailVerifiedAt) : null,
        status: user.isActive ? "active" : "suspended",
        country_code: null,
        profile: {
          display_name: user.profiles[0]?.name || "Profil 1",
          avatar_url: user.profiles[0]?.avatarUrl || null,
        },
        has_active_subscription: activeSub,
      },
    };
  }
}
