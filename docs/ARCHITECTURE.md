# Architecture de Djeli’S

État du 12 novembre 2026, complété le 22 décembre pour les clients web et mobile.

## Session web et limitation des requêtes

`shared/auth` conserve le jeton Bearer dans la mémoire de l’onglet. Après rechargement, `shared/session` restaure l’affichage via `GET /api/auth/me` qui vérifie le cookie auprès de Nest avant de renvoyer le rôle. Au premier appel direct nécessitant un jeton, le client utilise `POST /api/auth/refresh`. Les navigateurs compatibles sérialisent la rotation des cookies entre onglets avec Web Locks. BroadcastChannel signale les connexions et déconnexions sans transmettre de jeton.

Le garde global de Nest conserve les quotas des routes en cas de panne Redis grâce à des compteurs bornés par processus. Voir [le fonctionnement en cas de panne](../backend/REDIS.md#limitation-des-requêtes).

## Récupération du compte et publication du catalogue

Les routes publiques `/privacy`, `/terms` et `/delete-account` utilisent le composant de présentation `app/components/LegalPage`. La dernière route explique les démarches et renvoie vers `/profile`. Seul le module compte demande la suppression de l’utilisateur connecté après confirmation. Nest vérifie la session pour `DELETE /api/v1/users/me`.

Le web et Flutter envoient l’adresse à `POST /api/v1/auth/forgot-password`. Le lien reçu ouvre la page web `/reset-password`, y compris depuis un téléphone. La consommation du lien et la suppression des sessions en base forment une seule transaction. Voir [le contrat Auth](../backend/src/auth/README.md).

La publication dépend de `Content.isActive`, de `publishedAt` et de `unpublishedAt`. Le backend applique cette règle avec `visibleNow()`, exporté par `catalog/public`. Les dates sont comptées en temps universel et le dernier jour choisi est inclus. L’accueil de l’API reste cinq minutes en cache et les pages publiques une minute. Les fiches masquées, planifiées ou terminées sont exclues du catalogue, de la lecture, des favoris et de la reprise, sans supprimer les données. Le lecteur ne remplace jamais un média absent par une démo. Les pages publiques et les fiches des titres tout public figurent dans `/sitemap.xml`. Le fichier `/robots.txt` sert au référencement et les contrôles d’accès restent dans l’API.

## Médias du catalogue sur Hostinger

Le module Nest `CatalogModule` lit le volume privé `DJELIS_MEDIA_ROOT` (par défaut `/data/djelis-media`) au démarrage. Son fichier `index.json` associe le SHA-256 de chaque URL historique complète au SHA-256 du fichier suivi de son extension en minuscules. Le serveur vérifie les empreintes des fichiers. Les URL en base restent inchangées. Sauvegarder le volume avec son index indépendamment de PostgreSQL. Les fichiers ajoutés depuis l’administration vont dans `uploads`, hors index. Voir [l’envoi de fichiers](../backend/src/admin/README.md#envoi-de-fichiers).

L’origine `PUBLIC_API_URL` vaut par défaut `https://api.djelis.com`. Le serveur publie uniquement les images indexées via `GET /api/v1/media/covers/:file`. Le client demande une URL signée via `POST /api/v1/stream/token` après authentification. Pour un titre classé 12 ans ou plus, le client transmet `profile_id` et le serveur exige un profil adulte du compte. Les favoris et la reprise d’un profil Jeunesse écartent aussi ces titres. Le catalogue public reste complet : les applications y masquent ces titres, y compris les liens YouTube lus sans jeton. Aucun code ne protège le changement de profil. Les contrôles de lancement, de territoire et de droits s’appliquent avant la signature. La route `GET /api/v1/media/play/:file` vérifie la signature et l’expiration à chaque requête, y compris les lectures partielles. Le lien est utilisable par son détenteur pendant une heure. Ne jamais le journaliser ni le conserver dans le stockage local du navigateur.

## Niveau de séparation

Le dépôt possède un client web Next.js, une API NestJS et un client mobile Flutter. Le travail actuel modularise le code du client web dans son application existante. Il ne crée ni nouveaux services, ni packages indépendants, ni infrastructure. Le backend et le mobile conservent leur organisation fonctionnelle existante ; leurs limites restantes figurent dans AUDIT.md.

## Publication pour Hostinger

Sur un push vers `main` de `chezdemba-cmd/Djelis`, le job `hostinger-production` du workflow `.github/workflows/ci.yml` attend les contrôles de sécurité, du mobile, du web et de l’API. Il vérifie que le commit testé est encore en tête de `main`, puis avance la branche `hostinger-production` sans forcer. Seul ce job reçoit le droit d’écriture du contenu. L’image Docker de l’API est construite avec Node 24 avant la publication. L’audit npm reste informatif et porte sur les dépendances livrées.

L’image de l’API installe les versions de `backend/package-lock.json`. Après un changement de `backend/package.json`, le régénérer dans une copie isolée du dossier avec `npm install --package-lock-only --ignore-scripts`, sinon la construction échoue. L’image déclare un contrôle de santé sur `/api/v1/health/live`.

Le workflow `surveillance.yml` contrôle environ toutes les 15 minutes le site, l’API, la base, la présence de titres et les certificats. Un échec déclenche l’e-mail GitHub du compte qui a modifié la planification en dernier, selon ses réglages de notification. GitHub suspend les planifications d’un dépôt public après 60 jours sans activité.

Le contrôle des frontières est embarqué dans `web-app/scripts/check-boundaries.cjs`. Inclure les dépendances de développement pour compiler le web, notamment TypeScript. Le point d’entrée historique à la racine reste utilisable.

Dans Coolify, raccorder les applications web et API à cette branche validée. Activer le déploiement sur push pour chaque ressource avec son intégration Git ou un webhook signé. Écarter les déclencheurs directs sur `main`. Réserver les écritures sur la branche de production à la CI. Pour valider le déclenchement automatique, contrôler le même commit dans les deux journaux Coolify après un nouveau push, puis tester le site et la disponibilité de la base via `/api/v1/health`.

En cas d’incident, suspendre les déploiements, conserver les volumes et vérifier la compatibilité des migrations avant le retour à une révision stable. Préférer un commit d’annulation sur `main` suivi des contrôles habituels.

## Rubriques DjeliSon

L’API Nest définit les rubriques Sons, Clips, Récits, Podcasts et Live dans `catalog/djelison.ts`. Un titre reste de type `AUDIO` pour DjeliSon. Le champ `section` indique sa rubrique et `subcategory` son classement éditorial. Le lecteur dépend du support. Un concert lié à YouTube utilise le lecteur intégré. La disponibilité du direct dépend du diffuseur.

Le web lit `djelison.sections` dans `/catalog/home`. Flutter lit `sections` dans `/catalogue/contents?type=audio`. Les deux clients filtrent les titres reçus en fonction du profil, de la rubrique et de la catégorie. Le premier chargement porte sur les 50 derniers titres. Prévoir une pagination par rubrique pour un catalogue plus vaste.

L’administration utilise les exports de `catalog/public` pour valider les couples rubrique et catégorie puis renseigne le genre du contenu. Cette opération conserve son identifiant, ses médias et ses droits. Les anciennes fiches restent lisibles sans migration. Les liens musicaux YouTube apparaissent dans Clips et les autres titres musicaux dans Sons. Les genres inconnus apparaissent dans Autres.

## Client web

L’accueil, `/djelison`, `/djelison/[slug]` et le plan du site lisent `getPublicTracks` ou `getPublicTrack` depuis le serveur Next, sans session. La liste vient de `GET /catalog/contents?type=audio`, toutes pages comprises, et reste une minute en cache. Un titre absent de cette liste est demandé directement à l’API, ce qui couvre une publication récente. Un titre retiré ou réservé aux adultes répond 404. Une panne laisse servir la dernière liste connue, sinon la page répond 500 pour ne pas être retirée des moteurs. L’accueil reste accessible sans sélection.

Les fiches publiques contiennent la pochette, l’artiste, la présentation, les aperçus de partage et les données structurées. Elles ne contiennent aucun lien audio. La lecture demande une session avec un profil et passe par le même lecteur que DjeliSon. Avec une session, `/djelison` affiche l’écran habituel. Les fichiers de police et les icônes sont servis par Next. L’optimisation des images distantes est limitée aux pochettes de l’API et aux miniatures des clips YouTube. L’ajout à l’écran d’accueil ouvre le site en ligne.

Les pages DjeliSon, recherche et favoris partagent le lecteur et la gestion des favoris dans le module catalogue. La sélection du profil détermine les résultats visibles. Le serveur valide les droits de lecture et l’appartenance des favoris. Le test Chromium de la CI utilise une API locale et des comptes fictifs.

| Couche/module | Responsabilité | Entrées | Dépendances |
| --- | --- | --- | --- |
| app | Routes Next, layout, navigation, pages légales et accueil public ; adaptateurs HTTP auth/webhooks | URL existantes | API publiques des modules et shared |
| account | Connexion, inscription, vérification, réinitialisation, sélection de profil, compte, modale d'offres | modules/account/index.js ; data.js pour la suppression du compte | shared |
| catalog | Choix audio/vidéo, catalogue, recherche, favoris, détail, lecteurs, progression, initiation de location | modules/catalog/index.js ; data.js | account pour la sélection de profil ; shared |
| admin | Administration des contenus et indicateurs | modules/admin/index.js | shared |
| shared | Session commune, transport d'authentification et configuration de lancement | fichiers nommés par responsabilité | React/Next et bibliothèques techniques ; aucun module |

Les `page.js` migrés ne font que réexporter l'entrée publique du domaine. Le découpage par route de Next est conservé ; aucun chargement différé supplémentaire n'est introduit. Le layout conserve son état « Chargement... » pendant l'initialisation de session. Les composants de navigation appartiennent à `app/components`. Les feuilles globales et leurs références restent en place fonctionnellement ; le CSS admin réside dans son module.

Les contrats HTTP sont conservés : identifiants de contenu/profil, jeton Bearer vers Nest, jeton de renouvellement dans un cookie HttpOnly via `/api/auth`, URLs de paiement fournies par Nest, `signed_url` obtenu par `/stream/token`. Les écrans web utilisent la session partagée ; la vérification réelle du rôle reste côté API. La suppression du compte appartient désormais à account, ce qui évite le cycle account → catalog → account.

Le module catalogue conserve provisoirement favoris, historique, lecture et location, responsabilités étroitement liées au parcours média actuel. Séparer facturation et bibliothèque quand ces domaines grandiront ; ne pas multiplier les modules pour chaque écran.

## Backend et mobile

Android et iOS utilisent le même routeur Flutter. Le client indique sa plateforme et mutualise les renouvellements simultanés de session. Le catalogue choisit le lecteur selon le média demandé et le profil actif. Les clips YouTube ne rejoignent jamais la file audio. Sur iOS, les jetons restent dans le trousseau lié à l’appareil et les fichiers multimédias dans le cache purgeable.

Le workflow `mobile.yml` compile les clients sur Linux et macOS sans clé de distribution. Il reste indépendant du déploiement Hostinger. Voir [le contrôle iOS](../mobile/docs/IOS.md).

Nest conserve ses modules fonctionnels et leurs exports d’injection explicites. Les contrôleurs importent les gardes et décorateurs via `auth/access`. Ils chargent `AuthModule` pour l’injection. Les favoris utilisent `catalog/public` pour filtrer les références médias. Les services de notification sont exposés par `notifications/public`. `SocialModule` annonce les nouveaux titres sur Facebook et TikTok par Buffer et lit la visibilité par `catalog/public`. Prisma et le cache restent partagés. Aucun changement de schéma ni de politique SQL.

Dans Flutter, `main.dart` assemble les dépendances et `app/app_router.dart` compose les neuf routes. Chaque fonctionnalité expose les symboles nécessaires dans `features/<nom>/<nom>.dart`. Les téléchargements possèdent leur dépôt et un modèle de métadonnées compatible avec les anciens fichiers. Ils ne dépendent plus du catalogue. Voir [les contrats mobiles](../mobile/README.md).

## Contrôle automatique

`node scripts/check-boundaries.cjs` analyse l'AST JS/TS avec le TypeScript installé par les workspaces. Exécuter après installation des dépendances à la racine. Il résout les imports relatifs et l'alias `@/`, les réexports, `import()` et `require()` littéraux ; refuse les imports internes provenant d'un autre domaine ou d'app, shared → modules/app, modules → app, imports locaux introuvables et cycles de modules. Les imports dynamiques calculés sont refusés.

Sur le web, les entrées publiques sont `index.js` et `data.js`. Le lint et le build de web-app exécutent cette partie du contrôle. À la racine, `npm run check:boundaries` contrôle également les imports et cycles Nest et Flutter. La CI appelle cette commande et teste des violations représentatives dans des dossiers temporaires.

Le contrôle Nest couvre les imports et réexports TypeScript, les appels littéraux à `require` et `import` et les chemins relatifs ou préfixés par `src/`, hors tests. Le contrôle Dart lit les directives statiques relatives et `package:djelis_mobile/`. Il ne remplace pas l’analyseur Dart. Les cycles internes à un domaine, les accès réseau, les dépendances CSS et les permissions SQL ne sont pas analysés.

## Contrats renforcés après audit

Le module auth utilise des DTO concrets héritant des champs appareil validés. La configuration HTTP commune est exportée par bootstrap.ts et réutilisée dans les tests de validation et l'e2e existant.

Le module payments distingue désormais la vérification fournisseur (GatewayVerificationService), l'authentification de notification (webhook-signature.ts) et l'orchestration transactionnelle (PaymentsService). Seule une réponse de l'API fournisseur peut accorder l'accès. Une mise à jour conditionnelle PENDING acquiert le paiement avant toute activation, dans la même transaction. Les doublons sont acquittés. Les erreurs de vérification et les réponses intermédiaires ne consomment pas le paiement. Le contrat HTTP conserve les URL existantes ; aucun schéma de données ne change.

Le module catalog détermine le pays avec trusted-country.ts. Sur Vercel, il utilise seulement l'en-tête de pays de la plateforme ; ailleurs, le pair socket immédiat doit appartenir à GEO_TRUSTED_PROXY_IPS pour accepter cf-ipcountry. Cette liste doit désigner un proxy qui écrase cet en-tête et dont l'origine ne peut pas être contournée. Les médias ayant des restrictions sont refusés si le pays est inconnu ; les médias mondiaux restent accessibles sans géolocalisation. Voir les README backend des trois modules et l'état de validation dans AUDIT.md.
