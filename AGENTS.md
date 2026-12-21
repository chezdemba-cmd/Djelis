# Consignes du dépôt

## Architecture modulaire

- Préserver les modifications locales, notamment les dossiers non suivis.
- Web : `src/app` compose les routes et la navigation ; `src/modules/{account,catalog,admin}` porte les fonctionnalités ; `src/shared` porte uniquement les services transversaux.
- Importer un module web par `@/modules/<nom>` (interface) ou `@/modules/<nom>/data` (données). Les imports internes sont réservés au module propriétaire. `shared` ne dépend ni des modules ni de `app`. Les modules ne dépendent pas de `app`. Aucun cycle entre modules.
- Garder les URL, redirections, restrictions de rôle et contrôles serveur lors des déplacements. La séparation des dossiers ne constitue pas une frontière de sécurité.
- Backend : conserver les modules Nest et leurs exports DI explicites. Les échanges passent par les modules Nest, `auth/access`, `catalog/public` et `notifications/public`.
- Mobile : composer les routes dans `lib/app`. Importer une autre fonctionnalité par `features/<nom>/<nom>.dart`. Garder `core` indépendant des fonctionnalités. Vérifier les trois applications avec `npm run check:boundaries`.
- Avant livraison web : `npm run check:boundaries`, `npm run lint --prefix web-app`, `npm run build --prefix web-app`. Tester les refus d'accès concernés si les protections changent.
- Actualiser `docs/ARCHITECTURE.md`, le README du module et l'audit lorsque leurs contrats évoluent. Ne pas annoncer des services autonomes pour un simple découpage du code.
