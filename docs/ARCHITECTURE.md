# Architecture de Djeli’S

État du 12 novembre 2026, complété le 21 décembre pour le catalogue et les comptes.

## Récupération du compte et publication du catalogue

Le web et Flutter envoient l’adresse à `POST /api/v1/auth/forgot-password`. Le lien reçu ouvre la page web `/reset-password`, y compris depuis un téléphone. La consommation du lien et la suppression des sessions en base forment une seule transaction. Voir [le contrat Auth](../backend/src/auth/README.md).

La publication dépend de `Content.isActive`. Les fiches masquées sont exclues du catalogue, de la lecture, des favoris et de la reprise, sans supprimer les données. Le lecteur ne remplace jamais un média absent par une démo. Les pages publiques de présentation et d’information figurent dans `/sitemap.xml`. Le fichier `/robots.txt` sert au référencement et les contrôles d’accès restent dans l’API.

## Médias du catalogue sur Hostinger

Le module Nest `CatalogModule` lit le volume privé `DJELIS_MEDIA_ROOT` (par défaut `/data/djelis-media`) au démarrage. Son fichier `index.json` associe le SHA-256 de chaque URL historique complète au SHA-256 du fichier suivi de son extension en minuscules. Le serveur vérifie les empreintes des fichiers. Les URL en base restent inchangées. Sauvegarder le volume avec son index indépendamment de PostgreSQL.

L’origine `PUBLIC_API_URL` vaut par défaut `https://api.djelis.com`. Le serveur publie uniquement les images indexées via `GET /api/v1/media/covers/:file`. Le client demande une URL signée via `POST /api/v1/stream/token` après authentification. Les contrôles de lancement, de territoire et de droits s’appliquent avant la signature. La route `GET /api/v1/media/play/:file` vérifie la signature et l’expiration à chaque requête, y compris les lectures partielles. Le lien est utilisable par son détenteur pendant une heure. Ne jamais le journaliser ni le conserver dans le stockage local du navigateur.

## Niveau de séparation

Le dépôt possède un client web Next.js, une API NestJS et un client mobile Flutter. Le travail actuel modularise le code du client web dans son application existante. Il ne crée ni nouveaux services, ni packages indépendants, ni infrastructure. Le backend et le mobile conservent leur organisation fonctionnelle existante ; leurs limites restantes figurent dans AUDIT.md.

## Publication pour Hostinger

Sur un push vers `main` de `chezdemba-cmd/Djelis`, le job `hostinger-production` du workflow `.github/workflows/ci.yml` attend les contrôles de sécurité, du mobile, du web et de l’API. Il vérifie que le commit testé est encore en tête de `main`, puis avance la branche `hostinger-production` sans forcer. Seul ce job reçoit le droit d’écriture du contenu. L’audit npm reste informatif comme auparavant.

Le contrôle des frontières est embarqué dans `web-app/scripts/check-boundaries.cjs`. Inclure les dépendances de développement pour compiler le web, notamment TypeScript. Le point d’entrée historique à la racine reste utilisable.

Dans Coolify, raccorder les applications web et API à cette branche validée. Activer le déploiement sur push pour chaque ressource avec son intégration Git ou un webhook signé. Écarter les déclencheurs directs sur `main`. Réserver les écritures sur la branche de production à la CI. Pour valider le déclenchement automatique, contrôler le même commit dans les deux journaux Coolify après un nouveau push, puis tester le site et la disponibilité de la base via `/api/v1/health`.

En cas d’incident, suspendre les déploiements, conserver les volumes et vérifier la compatibilité des migrations avant le retour à une révision stable. Préférer un commit d’annulation sur `main` suivi des contrôles habituels.

## Client web

| Couche/module | Responsabilité | Entrées | Dépendances |
| --- | --- | --- | --- |
| app | Routes Next, layout, navigation, pages légales et accueil public ; adaptateurs HTTP auth/webhooks | URL existantes | API publiques des modules et shared |
| account | Connexion, inscription, vérification, réinitialisation, sélection de profil, compte, modale d'offres | modules/account/index.js ; data.js pour la suppression du compte | shared |
| catalog | Choix audio/vidéo, catalogue, recherche, favoris, détail, lecteurs, progression, initiation de location | modules/catalog/index.js ; data.js | account pour la sélection de profil ; shared |
| admin | Administration des contenus et indicateurs | modules/admin/index.js | shared |
| shared | Session commune, transport d'authentification, configuration de lancement et client Supabase | fichiers nommés par responsabilité | React/Next et bibliothèques techniques ; aucun module |

Les `page.js` migrés ne font que réexporter l'entrée publique du domaine. Le découpage par route de Next est conservé ; aucun chargement différé supplémentaire n'est introduit. Le layout conserve son état « Chargement... » pendant l'initialisation de session. Les composants de navigation appartiennent à `app/components`. Les feuilles globales et leurs références restent en place fonctionnellement ; le CSS admin réside dans son module.

Les contrats HTTP sont conservés : identifiants de contenu/profil, jeton Bearer vers Nest, jeton de renouvellement dans un cookie HttpOnly via `/api/auth`, URLs de paiement fournies par Nest, `signed_url` obtenu par `/stream/token`. Les écrans web utilisent la session partagée ; la vérification réelle du rôle reste côté API. La suppression du compte appartient désormais à account, ce qui évite le cycle account → catalog → account.

Le module catalogue conserve provisoirement favoris, historique, lecture et location, responsabilités étroitement liées au parcours média actuel. Séparer facturation et bibliothèque quand ces domaines grandiront ; ne pas multiplier les modules pour chaque écran.

## Backend et mobile

Nest possède les modules auth, users, profile, catalog, favorites, payments, admin, notifications et health. Prisma et le cache constituent l'infrastructure commune. Les contrôleurs consomment encore directement des fichiers internes d'authentification ; leurs exports Nest ne suffisent pas à contrôler tous les imports TypeScript. Aucun schéma Prisma ni règle RLS n'a été modifié.

Flutter possède auth, profile, catalog, subscription, downloads et player ; `core` porte réseau, stockage, thème, configuration et routage. Les échanges actuels passent souvent par des imports internes de modèles et de BLoC. Le routeur technique importe les écrans fonctionnels : composition et infrastructure restent à distinguer dans une prochaine migration mobile.

## Contrôle automatique

`node scripts/check-boundaries.cjs` analyse l'AST JS/TS avec le TypeScript installé par les workspaces. Exécuter après installation des dépendances à la racine. Il résout les imports relatifs et l'alias `@/`, les réexports, `import()` et `require()` littéraux ; refuse les imports internes provenant d'un autre domaine ou d'app, shared → modules/app, modules → app, imports locaux introuvables et cycles de modules. Les imports dynamiques calculés sont refusés.

Les seules entrées publiques autorisées sont `index.js` et `data.js`. Le contrôle est relié au lint et au build web, et au build racine. Quatre sondes temporaires ont vérifié le refus d'un import relatif interne, d'un réexport depuis shared, d'un import dynamique et d'un require internes ; elles ont été supprimées.

Limites : contrôle du web seulement ; pas d'analyse des imports CSS, des accès réseau, des chaînes utilisées par eval, ni de l'isolation des dépendances npm. Les cycles internes à un même domaine ne sont pas recherchés. Il ne valide pas les permissions d'une base distante. Les API serveur et les politiques RLS constituent des contrôles distincts.

## Contrats renforcés après audit

Le module auth utilise des DTO concrets héritant des champs appareil validés. La configuration HTTP commune est exportée par bootstrap.ts et réutilisée dans les tests de validation et l'e2e existant.

Le module payments distingue désormais la vérification fournisseur (GatewayVerificationService), l'authentification de notification (webhook-signature.ts) et l'orchestration transactionnelle (PaymentsService). Seule une réponse de l'API fournisseur peut accorder l'accès. Une mise à jour conditionnelle PENDING acquiert le paiement avant toute activation, dans la même transaction. Les doublons sont acquittés. Les erreurs de vérification et les réponses intermédiaires ne consomment pas le paiement. Le contrat HTTP conserve les URL existantes ; aucun schéma de données ne change.

Le module catalog détermine le pays avec trusted-country.ts. Sur Vercel, il utilise seulement l'en-tête de pays de la plateforme ; ailleurs, le pair socket immédiat doit appartenir à GEO_TRUSTED_PROXY_IPS pour accepter cf-ipcountry. Cette liste doit désigner un proxy qui écrase cet en-tête et dont l'origine ne peut pas être contournée. Les médias ayant des restrictions sont refusés si le pays est inconnu ; les médias mondiaux restent accessibles sans géolocalisation. Voir les README backend des trois modules et l'état de validation dans AUDIT.md.
