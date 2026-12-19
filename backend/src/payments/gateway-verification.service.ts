import { Injectable, ServiceUnavailableException } from "@nestjs/common";

export interface VerifiedPayment {
  status: "succeeded" | "failed" | "pending";
  amount: unknown;
  currency: unknown;
  transactionId: string;
  clientReference?: string;
}

/** Only provider API responses can decide whether to grant access. */
@Injectable()
export class GatewayVerificationService {
  private async request(url: string, options: RequestInit) {
    try {
      const response = await fetch(url, {
        ...options,
        redirect: "error",
        signal: AbortSignal.timeout(4000),
      });
      if (!response.ok) throw new Error("Provider HTTP error");
      return await response.json();
    } catch {
      // Do not consume a payment on timeout, invalid JSON or provider outage.
      throw new ServiceUnavailableException(
        "Payment verification unavailable."
      );
    }
  }

  async verify(
    gateway: string,
    transactionId: string
  ): Promise<VerifiedPayment> {
    if (gateway === "wave") {
      const apiKey = process.env.WAVE_API_KEY;
      if (!apiKey)
        throw new ServiceUnavailableException("WAVE_API_KEY missing.");
      const data = await this.request(
        `https://api.wave.com/v1/checkout/sessions/${encodeURIComponent(
          transactionId
        )}`,
        { headers: { Authorization: `Bearer ${apiKey}` } }
      );
      if (
        data?.id !== transactionId ||
        typeof data.client_reference !== "string" ||
        !["open", "complete", "expired"].includes(data.checkout_status)
      ) {
        throw new ServiceUnavailableException(
          "Invalid Wave verification response."
        );
      }
      if (
        data.checkout_status === "complete" &&
        data.payment_status !== "succeeded"
      ) {
        throw new ServiceUnavailableException(
          "Inconsistent Wave verification response."
        );
      }
      return {
        status:
          data.checkout_status === "complete"
            ? "succeeded"
            : data.checkout_status === "expired"
            ? "failed"
            : "pending",
        amount: data.amount,
        currency: data.currency,
        transactionId: data.id,
        clientReference: data.client_reference,
      };
    }

    const apiKey = process.env.CINETPAY_API_KEY;
    const siteId = process.env.CINETPAY_SITE_ID;
    if (gateway !== "cinetpay" || !apiKey || !siteId) {
      throw new ServiceUnavailableException(
        "CinetPay verification not configured."
      );
    }
    const response = await this.request(
      "https://api-checkout.cinetpay.com/v2/payment/check",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apikey: apiKey,
          site_id: siteId,
          transaction_id: transactionId,
        }),
      }
    );
    const data = response?.data;
    // The v2 check response does not always echo the requested transaction ID.
    // It is bound to our authenticated request; reject contradictory echoes.
    if (
      !data ||
      typeof data.status !== "string" ||
      (data.cpm_trans_id !== undefined &&
        data.cpm_trans_id !== transactionId) ||
      (data.transaction_id !== undefined &&
        data.transaction_id !== transactionId)
    ) {
      throw new ServiceUnavailableException(
        "Invalid CinetPay verification response."
      );
    }
    if (data.status === "ACCEPTED" && response.code !== "00") {
      throw new ServiceUnavailableException(
        "Inconsistent CinetPay verification response."
      );
    }
    const status =
      data.status === "ACCEPTED"
        ? "succeeded"
        : ["REFUSED", "CANCELLED"].includes(data.status)
        ? "failed"
        : [
            "PENDING",
            "INITIATED",
            "WAITING_FOR_CUSTOMER",
            "WAITING_CUSTOMER_TO_VALIDATE",
            "WAITING_CUSTOMER_PAYMENT",
          ].includes(data.status)
        ? "pending"
        : null;
    if (!status)
      throw new ServiceUnavailableException("Unknown CinetPay payment status.");
    return {
      status,
      amount: data.amount,
      currency: data.currency,
      transactionId,
    };
  }
}
