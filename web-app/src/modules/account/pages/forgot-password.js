"use client";

import { useState } from "react";
import Link from "next/link";
import { CONTACT_EMAIL } from "@/shared/config/contact";
import "@/modules/account/login.css";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (pending || done) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch(`${API}/api/v1/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
        signal: AbortSignal.timeout(15000),
      });
      if (response.status === 429) {
        setError("Trop de demandes. Réessayez dans cinq minutes.");
      } else if (response.status === 400) {
        setError("Vérifiez votre adresse e-mail.");
      } else if (response.ok && (await response.json()).success === true) {
        setDone(true);
      } else {
        setError("Service indisponible. Réessayez plus tard.");
      }
    } catch {
      setError("Impossible de joindre le service. Vérifiez votre connexion et réessayez.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="login-page-wrapper">
      <div className="login-card">
        <div className="login-header">
          <Link href="/" className="login-logo-link">
            <img src="/icons/djelis-180.png" alt="Accueil Djeli’S" className="login-logo-img" />
          </Link>
          <h1 className="login-title">Mot de passe oublié ?</h1>
          <p className="login-subtitle" role="status">
            {done
              ? "Si un compte correspond à cette adresse, vous recevrez un lien valable une heure. Pensez à vérifier vos courriers indésirables."
              : "Saisissez l’adresse e-mail de votre compte pour recevoir un lien de réinitialisation."}
          </p>
        </div>
        {!done && (
          <form onSubmit={submit}>
            <div className="login-form-group">
              <label htmlFor="recovery-email" className="login-label">Adresse e-mail</label>
              <div className="login-input-wrapper">
                <span aria-hidden="true" className="material-icons-round login-input-icon">alternate_email</span>
                <input type="email" id="recovery-email" autoComplete="email" className="login-input"
                  placeholder="exemple@djelis.com" value={email} required maxLength={254}
                  disabled={pending} onChange={(event) => setEmail(event.target.value)} />
              </div>
            </div>
            {error && <div role="alert" className="login-error-banner">{error}</div>}
            <button type="submit" className="login-submit-btn tv-focusable" disabled={pending || !email.trim()}>
              {pending ? "Envoi en cours…" : "Recevoir le lien"}
            </button>
          </form>
        )}
        <p className="login-subtitle" style={{ marginTop: 20 }}>
          Pas de lien reçu, ou compte créé avec un numéro de téléphone ? Écrivez à{" "}
          <a className="login-link-gold" style={{ marginLeft: 0 }} href={`mailto:${CONTACT_EMAIL}?subject=Mot%20de%20passe%20oubli%C3%A9`}>{CONTACT_EMAIL}</a>
          , si possible depuis l’adresse de votre compte. N’envoyez jamais votre mot de passe.
        </p>
        <div className="login-footer">
          <Link href="/login" className="login-link-gold">Retour à la connexion</Link>
        </div>
      </div>
    </div>
  );
}
