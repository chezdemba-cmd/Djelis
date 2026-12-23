# Déploiement de Djeli’S sur Hostinger

Depuis le 21 décembre 2026, Coolify héberge le site `djelis.com` et l’API
`api.djelis.com`. Le premier test automatique des deux services a réussi
avec [la révision 4626b1d](https://github.com/chezdemba-cmd/Djelis/actions/runs/50700996736).

1. Publier sur `main`. Le [workflow GitHub Actions](.github/workflows/ci.yml)
   avance `hostinger-production` une fois les contrôles bloquants réussis.
2. Dans Coolify, vérifier que `djelis-web` et `djelis-backend` ont livré
   le même commit via la GitHub App. Les jetons temporaires de migration
   peuvent être révoqués après usage.
3. Contrôler [la connexion](https://djelis.com/login), [la santé de l’API](https://api.djelis.com/api/v1/health)
   et les pochettes. Vérifier la disponibilité de PostgreSQL et le refus
   de l’historique sans session. Conserver le volume des médias privés.

Les fichiers `vercel.json` de la racine, de `web-app` et de `backend`
désactivent les [déploiements Git de Vercel](https://vercel.com/docs/project-configuration/git-configuration#gitdeploymentenabled)
avec `git.deploymentEnabled` à `false`. Le réglage s’applique aux branches
qui contiennent cette configuration. Il conserve les projets, les anciennes
livraisons et la zone DNS. Pour réactiver une cible, retirer ce réglage
de sa configuration après avoir vérifié les variables et les domaines.

## Récupération des comptes

Les e-mails partent automatiquement une fois `SMTP_USER` et `SMTP_PASSWORD`
définis dans le service API. Voir [le lancement](LAUNCH.md#activer-les-e-mails-automatiques-une-seule-fois).
