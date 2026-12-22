import {
  Injectable,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { PrismaService } from "../prisma.service";
import { visibleNow } from "../catalog/public";
import { PaymentStatus, SubscriptionStatus, Prisma } from "@prisma/client";
import {
  verifyWaveSignature,
  verifyCinetpaySignature,
} from "./webhook-signature";
import { GatewayVerificationService } from "./gateway-verification.service";

@Injectable()
export class PaymentsService {
  constructor(
    private prisma: PrismaService,
    private verification: GatewayVerificationService
  ) {}

  private requireCheckout(gateway: string) {
    if (process.env.ENABLE_PAYMENT_SIMULATION === "true") {
      if (process.env.NODE_ENV === "production") {
        throw new ServiceUnavailableException(
          "Simulation interdite en production."
        );
      }
      return;
    }
    const keys =
      gateway === "wave"
        ? ["WAVE_API_KEY", "WAVE_WEBHOOK_SECRET"]
        : ["CINETPAY_API_KEY", "CINETPAY_SITE_ID", "CINETPAY_SECRET"];
    if (keys.some((key) => !process.env[key]?.trim())) {
      throw new ServiceUnavailableException(
        "Passerelle de paiement indisponible."
      );
    }
  }

  async createTransaction(
    userId: string,
    planId: number,
    gateway: string,
    _phoneMomo?: string
  ) {
    const normalizedGateway = gateway?.toLowerCase();
    if (!["wave", "cinetpay"].includes(normalizedGateway)) {
      throw new BadRequestException(
        "Passerelle de paiement non prise en charge."
      );
    }

    this.requireCheckout(normalizedGateway);
    const plan = await this.prisma.plan.findUnique({ where: { id: planId } });
    if (!plan || !plan.isActive) {
      throw new NotFoundException(
        "La formule d'abonnement sélectionnée n'existe pas ou est inactive."
      );
    }

    // Wave & CinetPay encaissent en XOF.
    const isLocalGateway = ["cinetpay", "wave"].includes(normalizedGateway);
    const amount = isLocalGateway ? plan.priceFcfa : Number(plan.priceEuro);
    const currency = isLocalGateway ? "XOF" : "EUR";

    const payment = await this.prisma.payment.create({
      data: {
        userId,
        planId,
        amount,
        currency,
        gateway: normalizedGateway,
        status: PaymentStatus.PENDING,
      },
    });

    return this.initiateGatewayCheckout({
      payment,
      amount,
      currency,
      gateway: normalizedGateway,
      description: `Abonnement ${plan.name} - Djeli'S`,
    });
  }

  /**
   * Location à l'acte (TVOD). Crée une location "inactive" (expiresAt = epoch)
   * puis un paiement en attente ; la location est activée au webhook de succès
   * (cf. handleWebhook), pour une durée RENTAL_DURATION_HOURS (défaut 48 h).
   */
  async createRental(userId: string, contentId: string, gateway: string) {
    const normalizedGateway = gateway?.toLowerCase();
    if (!["wave", "cinetpay"].includes(normalizedGateway)) {
      throw new BadRequestException(
        "Passerelle de paiement non prise en charge."
      );
    }

    this.requireCheckout(normalizedGateway);
    const content = await this.prisma.content.findFirst({
      where: { id: contentId, ...visibleNow() },
    });
    if (!content) {
      throw new NotFoundException("Contenu introuvable.");
    }
    if (!content.isPremium) {
      throw new BadRequestException(
        "Ce contenu est gratuit : aucune location nécessaire."
      );
    }
    if (content.rentalPriceFcfa == null) {
      throw new BadRequestException(
        "Ce contenu n'est pas proposé à la location."
      );
    }

    // Déjà accessible ? (abonnement actif ou location en cours)
    const now = new Date();
    const [activeSub, activeRental] = await Promise.all([
      this.prisma.subscription.findFirst({
        where: {
          userId,
          status: SubscriptionStatus.ACTIVE,
          endsAt: { gt: now },
        },
      }),
      this.prisma.rental.findFirst({
        where: { userId, contentId, expiresAt: { gt: now } },
      }),
    ]);
    if (activeSub) {
      throw new BadRequestException("Vous avez déjà un abonnement actif.");
    }
    if (activeRental) {
      throw new BadRequestException(
        "Vous avez déjà une location en cours pour ce contenu."
      );
    }

    const isLocalGateway = ["cinetpay", "wave"].includes(normalizedGateway);
    const amount = isLocalGateway
      ? content.rentalPriceFcfa
      : Number(content.rentalPriceEuro ?? 0);
    const currency = isLocalGateway ? "XOF" : "EUR";

    const rental = await this.prisma.rental.create({
      data: { userId, contentId, expiresAt: new Date(0) },
    });
    const payment = await this.prisma.payment.create({
      data: {
        userId,
        rentalId: rental.id,
        amount,
        currency,
        gateway: normalizedGateway,
        status: PaymentStatus.PENDING,
      },
    });

    return this.initiateGatewayCheckout({
      payment,
      amount,
      currency,
      gateway: normalizedGateway,
      description: `Location "${content.title}" - Djeli'S`,
    });
  }

  /** Ouvre une session de paiement chez la passerelle pour un paiement déjà créé. */
  private async initiateGatewayCheckout(params: {
    payment: { id: string };
    amount: number;
    currency: string;
    gateway: string;
    description: string;
  }) {
    const { payment, amount, currency, gateway, description } = params;
    const isSimulation = process.env.ENABLE_PAYMENT_SIMULATION === "true";
    const appUrl =
      process.env.APP_URL || process.env.WEB_APP_URL || "https://djelis.com";
    const apiPublicUrl =
      process.env.PUBLIC_API_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      "https://api.djelis.com";

    if (gateway === "wave") {
      if (isSimulation) {
        return {
          paymentId: payment.id,
          amount,
          currency,
          gateway: "wave",
          waveLaunchUrl: `https://api.wave.com/v1/checkout/${payment.id}`,
        };
      }

      const waveApiKey = process.env.WAVE_API_KEY;
      if (!waveApiKey) {
        throw new ServiceUnavailableException(
          "WAVE_API_KEY non configurée : impossible d'initier un paiement réel Wave."
        );
      }

      try {
        const res = await fetch("https://api.wave.com/v1/checkout/sessions", {
          method: "POST",
          redirect: "error",
          signal: AbortSignal.timeout(8000),
          headers: {
            Authorization: `Bearer ${waveApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: amount.toString(),
            currency: currency,
            error_url: `${appUrl}/profile?payment=error&payment_id=${payment.id}`,
            success_url: `${appUrl}/profile?payment=success&payment_id=${payment.id}`,
            client_reference: payment.id,
          }),
        });

        if (!res.ok) {
          console.error("Wave session creation failed:", res.status);
          throw new ServiceUnavailableException(
            "Échec de l'initialisation du paiement avec Wave."
          );
        }

        const waveData = await res.json();
        const waveLaunchUrl =
          waveData?.wave_launch_url || waveData?.checkout_url;
        if (
          typeof waveData?.id !== "string" ||
          !/^cos-[a-zA-Z0-9_-]+$/.test(waveData.id) ||
          !this.validCheckoutUrl(waveLaunchUrl)
        ) {
          throw new ServiceUnavailableException(
            "Invalid Wave checkout response."
          );
        }
        await this.prisma.payment.update({
          where: { id: payment.id },
          data: { gatewayTransactionId: waveData.id },
        });
        return {
          paymentId: payment.id,
          amount,
          currency,
          gateway: "wave",
          waveLaunchUrl,
        };
      } catch (err: any) {
        if (err instanceof ServiceUnavailableException) throw err;
        throw new ServiceUnavailableException(
          "Erreur lors de la communication avec Wave."
        );
      }
    } else if (gateway === "cinetpay") {
      if (isSimulation) {
        return {
          paymentId: payment.id,
          amount,
          currency,
          gateway: "cinetpay",
          checkoutUrl: `https://checkout.cinetpay.com/${payment.id}`,
        };
      }

      const cinetpayApiKey = process.env.CINETPAY_API_KEY;
      const cinetpaySiteId = process.env.CINETPAY_SITE_ID;
      if (!cinetpayApiKey || !cinetpaySiteId) {
        throw new ServiceUnavailableException(
          "CINETPAY_API_KEY ou CINETPAY_SITE_ID non configurés : impossible d'initier un paiement réel CinetPay."
        );
      }

      try {
        const res = await fetch(
          "https://api-checkout.cinetpay.com/v2/payment",
          {
            method: "POST",
            redirect: "error",
            signal: AbortSignal.timeout(8000),
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              apikey: cinetpayApiKey,
              site_id: cinetpaySiteId,
              transaction_id: payment.id,
              amount: amount,
              currency: currency,
              description,
              return_url: `${appUrl}/profile?payment=success&payment_id=${payment.id}`,
              notify_url: `${apiPublicUrl}/api/v1/payments/webhooks/cinetpay`,
              channels: "ALL",
            }),
          }
        );

        if (!res.ok) {
          console.error("CinetPay payment initiation failed:", res.status);
          throw new ServiceUnavailableException(
            "Échec de l'initialisation du paiement avec CinetPay."
          );
        }

        const cinetData = await res.json();
        const paymentUrl = cinetData?.data?.payment_url;
        if (!this.validCheckoutUrl(paymentUrl)) {
          throw new ServiceUnavailableException(
            "Lien de paiement CinetPay indisponible."
          );
        }

        return {
          paymentId: payment.id,
          amount,
          currency,
          gateway: "cinetpay",
          checkoutUrl: paymentUrl,
        };
      } catch (err: any) {
        if (err instanceof ServiceUnavailableException) throw err;
        throw new ServiceUnavailableException(
          "Erreur lors de la communication avec CinetPay."
        );
      }
    }

    throw new BadRequestException(
      "Passerelle de paiement non prise en charge."
    );
  }

  private validCheckoutUrl(value: unknown): boolean {
    if (typeof value !== "string") return false;
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password;
    } catch {
      return false;
    }
  }

  /** Authenticate, verify with the provider, then atomically consume the payment. */
  async handleWebhook(
    gateway: string,
    headers: Record<string, string>,
    body: any,
    rawBody: string
  ) {
    let transactionId: string;
    let clientReference: string | undefined;
    const uuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (gateway === "wave") {
      const secret = process.env.WAVE_WEBHOOK_SECRET;
      if (!secret)
        throw new ServiceUnavailableException("WAVE_WEBHOOK_SECRET missing.");
      const signature = verifyWaveSignature(
        rawBody,
        headers["wave-signature"],
        secret
      );
      if (!signature.valid)
        throw new UnauthorizedException("Invalid Wave signature.");
      // Consume the exact JSON whose raw bytes were authenticated.
      try {
        body = JSON.parse(rawBody);
      } catch {
        throw new BadRequestException("Invalid Wave JSON.");
      }
      if (!body || typeof body !== "object")
        throw new BadRequestException("Invalid Wave event.");
      if (
        !["checkout.session.completed", "checkout.session.expired"].includes(
          body.type
        )
      ) {
        return { status: "ignored" };
      }
      transactionId = body.data?.id;
      clientReference = body.data?.client_reference;
      if (
        typeof transactionId !== "string" ||
        !/^cos-[a-zA-Z0-9_-]+$/.test(transactionId)
      ) {
        throw new BadRequestException("Invalid Wave checkout ID.");
      }
      if (
        clientReference !== undefined &&
        clientReference !== null &&
        (typeof clientReference !== "string" || !uuid.test(clientReference))
      ) {
        throw new BadRequestException("Invalid Wave payment reference.");
      }
    } else if (gateway === "cinetpay") {
      const secret = process.env.CINETPAY_SECRET;
      const siteId = process.env.CINETPAY_SITE_ID;
      if (!secret || !siteId)
        throw new ServiceUnavailableException(
          "CinetPay webhook not configured."
        );
      if (!body || typeof body !== "object")
        throw new BadRequestException("Invalid CinetPay event.");
      const signature = verifyCinetpaySignature(
        body,
        headers["x-token"],
        secret
      );
      if (!signature.valid || String(body.cpm_site_id) !== siteId) {
        throw new UnauthorizedException("Invalid CinetPay signature or site.");
      }
      transactionId = body.cpm_trans_id;
      if (typeof transactionId !== "string" || !uuid.test(transactionId)) {
        throw new BadRequestException("Invalid CinetPay transaction ID.");
      }
    } else {
      throw new BadRequestException("Unsupported payment gateway.");
    }

    const payment = await this.prisma.payment.findFirst({
      where: {
        gateway,
        ...(gateway === "cinetpay"
          ? { id: transactionId }
          : clientReference
          ? { id: clientReference }
          : { gatewayTransactionId: transactionId }),
      },
    });
    if (!payment) throw new NotFoundException("Payment not found.");
    if (
      payment.gatewayTransactionId &&
      payment.gatewayTransactionId !== transactionId
    ) {
      throw new UnauthorizedException("Checkout does not match payment.");
    }
    const acknowledged = () => ({
      status:
        payment.status === PaymentStatus.SUCCESSFUL ? "success" : "failed",
      duplicate: true,
    });
    if (payment.status !== PaymentStatus.PENDING) return acknowledged();

    const confirmed = await this.verification.verify(gateway, transactionId);
    if (
      confirmed.transactionId !== transactionId ||
      (gateway === "wave" && confirmed.clientReference !== payment.id)
    ) {
      throw new UnauthorizedException(
        "Verified transaction does not match payment."
      );
    }
    // Pending responses may omit amount/currency. Never turn an intermediate
    // notification (or a provider outage) into a terminal failure.
    if (confirmed.status === "pending") return { status: "pending" };
    const amount = confirmed.amount;
    if (
      (typeof amount !== "string" && typeof amount !== "number") ||
      !/^\d+(?:\.\d{1,2})?$/.test(String(amount)) ||
      !new Prisma.Decimal(String(amount)).equals(payment.amount) ||
      confirmed.currency !== payment.currency
    ) {
      throw new UnauthorizedException(
        "Verified amount or currency does not match payment."
      );
    }
    if (!payment.userId) throw new BadRequestException("Payment user missing.");
    if (
      confirmed.status === "succeeded" &&
      !payment.rentalId &&
      !payment.planId
    ) {
      throw new BadRequestException("Payment plan missing.");
    }

    return this.prisma.$transaction(async (tx) => {
      // The conditional UPDATE takes the row lock. A concurrent callback waits,
      // then rechecks PENDING and gets count=0 after the winner commits. All
      // entitlement writes are in this same transaction, so failure rolls back
      // both the claim and the activation. No process-local lock is involved.
      const claimed = await tx.payment.updateMany({
        where: { id: payment.id, gateway, status: PaymentStatus.PENDING },
        data: {
          status:
            confirmed.status === "succeeded"
              ? PaymentStatus.SUCCESSFUL
              : PaymentStatus.FAILED,
          gatewayTransactionId: transactionId,
          errorMessage:
            confirmed.status === "failed"
              ? "Payment declined by provider."
              : null,
        },
      });
      if (claimed.count === 0) {
        const current = await tx.payment.findUnique({
          where: { id: payment.id },
        });
        if (!current) throw new NotFoundException("Payment not found.");
        return {
          status:
            current.status === PaymentStatus.SUCCESSFUL ? "success" : "failed",
          duplicate: true,
        };
      }
      if (confirmed.status === "failed") return { status: "failed" };
      if (payment.rentalId) {
        const configuredHours = Number(process.env.RENTAL_DURATION_HOURS);
        const hours =
          Number.isFinite(configuredHours) && configuredHours > 0
            ? configuredHours
            : 48;
        const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000);
        await tx.rental.update({
          where: { id: payment.rentalId },
          data: { expiresAt },
        });
        return { status: "success", rentalId: payment.rentalId, expiresAt };
      }
      const plan = await tx.plan.findUnique({ where: { id: payment.planId } });
      if (!plan) throw new NotFoundException("Payment plan not found.");
      const now = new Date();
      const subscription = await tx.subscription.create({
        data: {
          userId: payment.userId,
          planId: payment.planId,
          startsAt: now,
          endsAt: new Date(
            now.getTime() + plan.durationDays * 24 * 60 * 60 * 1000
          ),
          status: SubscriptionStatus.ACTIVE,
          paymentMethod: gateway,
        },
      });
      await tx.payment.update({
        where: { id: payment.id },
        data: { subscriptionId: subscription.id },
      });
      return { status: "success", subscriptionId: subscription.id };
    });
  }

  async getPaymentStatus(id: string, userId: string) {
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        id
      );
    const payment = await this.prisma.payment.findFirst({
      where: isUuid ? { id, userId } : { gatewayTransactionId: id, userId },
    });
    if (!payment) {
      throw new NotFoundException("Transaction introuvable.");
    }
    return payment;
  }

  async getPlans(_country?: string) {
    const plans = await this.prisma.plan.findMany({
      where: { isActive: true },
    });
    return plans.map((p) => ({
      id: p.id.toString(),
      name: p.name,
      slug: p.name.toLowerCase().replace(" ", "-"),
      duration_type:
        p.durationDays === 1
          ? "day"
          : p.durationDays === 3
          ? "weekend"
          : "month",
      duration_value: p.durationDays === 1 ? 1 : p.durationDays === 3 ? 3 : 1,
      price_xof: p.priceFcfa,
      price_eur: p.priceEuro ? Number(p.priceEuro) : null,
      countries: ["ML", "SN", "CI", "FR"],
      is_active: p.isActive,
      badge:
        p.name === "Pass Mois"
          ? "Meilleur Prix"
          : p.name === "Pass Week-end"
          ? "Populaire"
          : null,
    }));
  }
}
