# Sécurité

## Secrets

- Aucun secret dans Git. Les valeurs réelles sont uniquement dans Coolify.
  Modèles : `backend/.env.example`, `mobile/.env.example`,
  `web-app/.env.local.example`.
- La CI exécute `gitleaks` sur tout l'historique à chaque push et PR.
- Un secret publié est compromis même après suppression : le remplacer d'abord,
  nettoyer l'historique ensuite. GitHub peut conserver d'anciens commits dans les
  références de PR et dans son cache.
- Des accès à l'ancienne base, qui n'est plus utilisée, ont été publiés en
  juillet 2026. Ne jamais réutiliser ces mots de passe.

## Remplacer un secret

| Secret | Où | Effet |
|---|---|---|
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | `openssl rand -hex 32`, service API | déconnecte tout le monde et invalide les liens de lecture en cours |
| Mot de passe PostgreSQL | base Coolify, puis `DATABASE_URL` et `DIRECT_URL` | redéployer l'API |
| `SMTP_PASSWORD` | mots de passe d'application Google | révoquer l'ancien |
| `WAVE_WEBHOOK_SECRET`, `CINETPAY_SECRET` | espace marchand | redéployer l'API |

## Signaler un problème

Écrire à contact.djelis@gmail.com, sans joindre de mot de passe.
