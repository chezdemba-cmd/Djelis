import { Injectable, Logger } from "@nestjs/common";
import { createTransport, Transporter } from "nodemailer";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface DeliveryResult {
  delivered: boolean;
  fallback?: boolean;
  error?: string;
}

/** `down` : l'envoi est configuré mais le prestataire le refuse. */
export type EmailState = "absent" | "unknown" | "up" | "down";

const CHECK_INTERVAL_MS = 60 * 60 * 1000;
const env = (name: string) => process.env[name]?.trim() || "";

/**
 * Envoi d'e-mails transactionnels par SMTP (Gmail par défaut) ou via l'API
 * Resend si seule celle-ci est configurée.
 *
 * Ne journalise jamais le destinataire ni le lien de récupération.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter?: Transporter;
  private state: EmailState = "unknown";
  private checkedAt = 0;

  private get usesSmtp(): boolean {
    return Boolean(env("SMTP_USER") && env("SMTP_PASSWORD"));
  }

  isConfigured(): boolean {
    return this.usesSmtp || Boolean(env("RESEND_API_KEY") && env("EMAIL_FROM"));
  }

  /**
   * Dernier état connu, pour la surveillance. La connexion SMTP est revérifiée
   * en arrière-plan une fois par heure au plus.
   */
  status(): EmailState {
    if (!this.isConfigured()) return "absent";
    if (this.usesSmtp && Date.now() - this.checkedAt > CHECK_INTERVAL_MS) {
      this.checkedAt = Date.now();
      this.smtp()
        .verify()
        .then(
          () => (this.state = "up"),
          (error) => this.smtpFailure(error)
        );
    }
    return this.state;
  }

  private smtp(): Transporter {
    if (!this.transporter) {
      const port = Number(env("SMTP_PORT")) || 465;
      this.transporter = createTransport({
        host: env("SMTP_HOST") || "smtp.gmail.com",
        port,
        // Connexion chiffrée obligatoire, directe (465) ou par STARTTLS (587).
        secure: port === 465,
        requireTLS: true,
        auth: {
          user: env("SMTP_USER"),
          // Google affiche le mot de passe d'application avec des espaces.
          pass: env("SMTP_PASSWORD").replace(/\s+/g, ""),
        },
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 10000,
      });
    }
    return this.transporter;
  }

  private smtpFailure(error: { code?: string; responseCode?: number }) {
    // Une adresse refusée ne signifie pas que l'envoi est en panne.
    if (error?.code !== "EENVELOPE") this.state = "down";
    this.logger.error(
      `Échec SMTP (${error?.code || "inconnu"} ${error?.responseCode || ""}).`
    );
  }

  async send(message: EmailMessage): Promise<DeliveryResult> {
    if (!this.isConfigured()) {
      this.logger.warn("E-mail non envoyé (aucun prestataire configuré).");
      return { delivered: false, fallback: true };
    }
    return this.usesSmtp ? this.sendSmtp(message) : this.sendResend(message);
  }

  private async sendSmtp(message: EmailMessage): Promise<DeliveryResult> {
    try {
      await this.smtp().sendMail({
        from: env("EMAIL_FROM") || {
          name: "Djeli'S",
          address: env("SMTP_USER"),
        },
        to: message.to,
        subject: message.subject,
        html: message.html,
        text: message.text,
      });
      this.state = "up";
      this.checkedAt = Date.now();
      return { delivered: true };
    } catch (error) {
      this.smtpFailure(error);
      return { delivered: false, error: "smtp" };
    }
  }

  private async sendResend(message: EmailMessage): Promise<DeliveryResult> {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(8000),
        redirect: "error",
        headers: {
          Authorization: `Bearer ${env("RESEND_API_KEY")}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env("EMAIL_FROM"),
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text,
        }),
      });

      if (!res.ok) {
        if ([401, 403].includes(res.status)) this.state = "down";
        this.logger.error(`Resend a répondu HTTP ${res.status}.`);
        return { delivered: false, error: `resend_${res.status}` };
      }
      this.state = "up";
      return { delivered: true };
    } catch {
      this.logger.error("Échec de la connexion à Resend.");
      return { delivered: false, error: "network" };
    }
  }

  /** E-mail de vérification d'adresse à l'inscription. */
  async sendEmailVerification(
    to: string,
    verifyUrl: string
  ): Promise<DeliveryResult> {
    return this.send({
      to,
      subject: "Confirmez votre adresse e-mail Djeli'S",
      text:
        `Bienvenue sur Djeli'S !\n\n` +
        `Confirmez votre adresse en ouvrant ce lien (valable 24 h) : ${verifyUrl}\n\n` +
        `Si vous n'êtes pas à l'origine de cette inscription, ignorez cet e-mail.`,
      html:
        `<p>Bienvenue sur Djeli'S !</p>` +
        `<p><a href="${verifyUrl}">Confirmer mon adresse e-mail</a> (lien valable 24 h).</p>` +
        `<p>Si vous n'êtes pas à l'origine de cette inscription, ignorez cet e-mail.</p>`,
    });
  }

  /** E-mail de réinitialisation de mot de passe. */
  async sendPasswordReset(
    to: string,
    resetUrl: string
  ): Promise<DeliveryResult> {
    return this.send({
      to,
      subject: "Réinitialisation de votre mot de passe Djeli'S",
      text:
        `Vous avez demandé à réinitialiser votre mot de passe.\n\n` +
        `Ouvrez ce lien (valable 1 heure) : ${resetUrl}\n\n` +
        `Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.`,
      html:
        `<p>Vous avez demandé à réinitialiser votre mot de passe.</p>` +
        `<p><a href="${resetUrl}">Choisir un nouveau mot de passe</a> (lien valable 1 heure).</p>` +
        `<p>Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.</p>`,
    });
  }
}
