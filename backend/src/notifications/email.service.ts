import { Injectable, Logger } from "@nestjs/common";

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

/**
 * Envoi d'e-mails transactionnels via Resend (API REST, pas de SDK).
 *
 * En l'absence de configuration, signale l'indisponibilité sans journaliser
 * le destinataire ni le lien de récupération.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  isConfigured(): boolean {
    return Boolean(
      process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim()
    );
  }

  async send(message: EmailMessage): Promise<DeliveryResult> {
    if (!this.isConfigured()) {
      this.logger.warn(
        "E-mail non envoyé (RESEND_API_KEY/EMAIL_FROM absents)."
      );
      return { delivered: false, fallback: true };
    }

    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(8000),
        redirect: "error",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY?.trim()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM?.trim(),
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text,
        }),
      });

      if (!res.ok) {
        this.logger.error(`Resend a répondu HTTP ${res.status}.`);
        return { delivered: false, error: `resend_${res.status}` };
      }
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
