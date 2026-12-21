# Site web Djeli’S

Le site Next.js regroupe le compte, le catalogue et l’administration. Les interfaces publiques des modules et la publication sur Hostinger sont décrites dans [l’architecture](../docs/ARCHITECTURE.md).

## Développement

Installer les dépendances depuis la racine avec `npm ci`. Configurer `web-app/.env.local` selon le modèle fourni. `NEXT_PUBLIC_API_URL` désigne l’origine de Nest sans le préfixe `/api/v1`. Aligner `NEXT_PUBLIC_LAUNCH_MODE` sur le mode du serveur. Lancer `npm run dev --prefix web-app`.

## Contrôles sous PowerShell

Pour le contrôle automatisé de la version de lancement, libérer les ports locaux 3001 et 3461. Le test Chromium démarre Next et une API simulée. Il ne crée aucun compte réel. Exécuter depuis la racine du dépôt.

```powershell
$env:NEXT_PUBLIC_API_URL = 'http://localhost:3001'
$env:NEXT_PUBLIC_LAUNCH_MODE = 'true'
npm run check:boundaries
node --test scripts/check-boundaries.test.cjs web-app/test/auth-client.test.mjs
npm run lint --prefix web-app
npm run build --prefix web-app
npx playwright install --only-shell chromium
npm run test:browser --prefix web-app
```

Le manifeste et les icônes d’installation sont dans `public`. L’accueil présente les instructions pour ajouter le site à l’écran d’accueil. Il faut une connexion réseau pour accéder au catalogue et lire les titres.
