# Audit technique — Djeli’S

Les quatre P1 et les quatre P2 de l’audit du 12 novembre sont traités dans le code au 21 décembre 2026. La validation des prestataires et les contrôles d’exploitation ci-dessous restent nécessaires avant une ouverture commerciale.

## Corrections avant lancement du 23 décembre 2026

| Constat | Correction |
| --- | --- |
| Récupération par e-mail indisponible en production (503) | Envoi automatique par SMTP dès que `SMTP_USER` et `SMTP_PASSWORD` sont définis. État visible dans `/health` et surveillé. |
| Traces de l’ancien hébergeur de base | Client, dépendance, variables et scripts retirés. Les médias viennent uniquement du volume. |
| Comptes par téléphone impossibles à récupérer | Inscription par e-mail uniquement, refus côté serveur sans SMS |
| Mot de passe par défaut dans les scripts d’administration | Retiré. Les données de démonstration sont limitées à une base locale. |
| Cinq failles élevées dans les dépendances livrées | Aucune faille élevée ou critique. Il reste des alertes modérées. |
| Versions de l’API non figées dans l’image | `package-lock.json` propre au backend et `npm ci` |
| Aucune alerte en cas de panne | Workflow `surveillance.yml` et contrôle de santé de l’image |
| `unsafe-eval` autorisé sur le site | Limité au développement |
| Rangée DjaaSoo superposée au bandeau sur mobile | Marge corrigée, vérifiée de 320 à 1280 px |

Vérifications locales : 140 tests backend, 17 tests sur PostgreSQL 17, parcours Chromium, image Docker démarrée avec migrations, récupération complète d’un compte fictif par un e-mail reçu sur un serveur SMTP chiffré de test, et refus d’un lien déjà utilisé.

Restent à la charge du propriétaire : mot de passe d’application Google dans Coolify, sauvegarde automatique hors du serveur, essai de retour arrière dans Coolify, appareils physiques, comptes marchands Wave et CinetPay, droits et liens des clips.

## Vérifications du 22 décembre 2026

Les contrôles DjeliSon couvrent les cinq rubriques du web et de Flutter, la remise à zéro du filtre en changeant de rubrique, les titres interdits au profil Jeunesse et la distinction entre Concerts et Émissions dans Live. Les directs des tests utilisent des données fictives. Les huit fiches musicales existantes restent à classer par genre dans l’administration.

Les 129 tests du backend et les 12 tests sur PostgreSQL couvrent notamment les anciennes fiches, la publication d’un lien YouTube Live et le reclassement. Un couple rubrique et catégorie invalide est refusé. Un visiteur ou un compte ordinaire ne peut pas modifier le classement.

La page publique de suppression renvoie vers la commande du profil. Le test Chromium utilise un serveur local et vérifie l’annulation sans requête, le refus 403, puis la fermeture de session et le retrait du profil local après succès. Aucun compte de production n’a été supprimé.

Les pages d’information décrivent la disponibilité réelle au lancement, le lecteur YouTube intégré et les effets de la suppression dans la base active. Les dates d’expiration des codes et liens ne fixent aucune durée d’archivage. Avant ouverture commerciale, confirmer les durées applicables aux paiements, journaux et sauvegardes, la rotation des copies, les coordonnées du responsable et le traitement des demandes par courriel sous 48 heures.

Le 22 décembre, le PC a produit un APK universel et un AAB de version 1.0.0 (code 1) avec la clé d’envoi existante. Le certificat correspond à celui de l’archive locale précédente. Les contrôles apksigner et bundletool ont réussi. Vérifier la clé et le dernier code utilisé dans la console du propriétaire avant tout envoi.

Les polices locales corrigent les icônes illisibles sans Google Fonts. La navigation privée disparaît des pages publiques. Le manifeste déclare des icônes carrées indépendantes pour iOS et Android. La recherche et les favoris ouvrent le lecteur du bon titre. Les échecs de modification des favoris restent visibles.

Dans Chromium, un serveur local de test permet de vérifier inscription, connexion, profils, récupération du compte, déconnexion entre onglets, accès administrateur, refus d’accès, filtres jeunesse, favoris et ouverture du lecteur. Les vidéos YouTube et les réponses de l’API sont simulées dans ce test. Les titres éditoriaux du catalogue peuvent différer des titres YouTube. Vérifier en particulier « Kisto Dem - tchetchekoule » et « Djeli » avant une campagne de promotion.

L’analyse Flutter et les 25 tests passent sous Windows. Ils couvrent le renouvellement des jetons, la sélection du titre autorisé dans DjeliSon et le formulaire de connexion et d’inscription en 320 et 1024 pixels. Un compte fictif permet de vérifier la connexion, la sélection du profil Jeunesse, le filtrage des titres et la déconnexion avec la police Outfit livrée. L’écran de connexion a été observé sur Android 15, iPhone et iPad en environnement virtuel. Voir [le guide mobile](../mobile/README.md). Les essais sur appareils physiques restent à faire.

## Vérifications du 21 décembre 2026

- 126 tests backend et 11 tests d’intégration réussis. Une base PostgreSQL 17 vide a reçu les quatre migrations. Les refus 401/403, les changements de rôle, la suspension, le lien de récupération à usage unique et la révocation des sessions ont été vérifiés. Le courrier était simulé.
- Pour chaque passerelle, deux notifications concurrentes puis une répétition ont produit un seul abonnement. Un échec vérifié n’a accordé aucun droit. Les transactions sont réelles sur la base de test, les réponses Wave et CinetPay sont simulées.
- Le serveur a refusé la lecture pour une origine non autorisée, un pays absent ou interdit, un compte sans droit et une location expirée. Un pays permis ne suffit pas à lui seul hors lancement.
- Les compilations web et API, le lint, les six tests Node, l’analyse Flutter et les 15 tests mobiles passent. Flutter a utilisé une copie temporaire des sources et la configuration d’exemple pour éviter l’apostrophe dans le chemin Windows.
- Voir [les sauvegardes et contrôles publics](AUDIT-HOSTINGER-2026-12-17.md). Il reste à vérifier la réception dans une vraie boîte, les prestataires de paiement en environnement marchand de test, la configuration distante des rôles SQL et du proxy, la lecture sur téléphone et la distribution mobile.

Complément du 18 décembre 2026. La lecture protégée du volume Hostinger utilise un lien signé valable une heure, délivré après les contrôles du serveur. Le mode de lancement donne accès aux titres classés audio aux comptes connectés, même si le support est un MP4 premium. Le lecteur évite le repli de démonstration pour ces médias. Voir [le suivi de migration et les contrôles](AUDIT-HOSTINGER-2026-12-17.md).

## Livraison continue du 19 décembre 2026

Le workflow du commit `953ee78` a signalé 15 imports Material obsolètes avec Flutter 3.50.3. La CI utilise désormais la version locale 3.47.2. L’analyse et les 11 tests mobiles passent avec cette version. Prévoir la migration Material avant de relever la version du SDK. Vérifier séparément la publication de la branche dans GitHub Actions et le déploiement des deux services dans Coolify. Voir [la procédure de publication](ARCHITECTURE.md#publication-pour-hostinger).

## Corrections des quatre P1

| Point initial | Correction livrée | Vérification |
| --- | --- | --- |
| Statut de paiement non signé | Vérification serveur CinetPay v2 et Wave ; contrôle identifiant, référence, montant, devise, passerelle et site ; erreurs fournisseur sans consommation du paiement | Faux statut, mauvaise devise/montant/site/passerelle/référence, panne et réponse intermédiaire testés |
| DTO effacé au runtime | Classes RegisterDto/LoginDto concrètes héritant de DeviceDto décoré ; même configuration globale dans les tests HTTP et l'e2e | Rejets HTTP 400 sur les quatre handlers ; champs appareil et en-têtes existants préservés |
| Webhooks concurrents | Mise à jour conditionnelle PENDING dans la même transaction que l'abonnement/location ; doublons acquittés sans nouvelle activation | Deux callbacks concurrents, répétition, location et rollback testés avec une simulation transactionnelle |
| Pays absent/non fiable | Recherche des restrictions même sans pays ; refus si pays inconnu/interdit ; en-tête Vercel seulement sur Vercel, sinon cf-ipcountry d'un pair explicitement autorisé | Pays permis/interdit/absent/invalide, en-têtes forgés, proxy immédiat et média mondial testés |

La compatibilité Wave a aussi été corrigée : HMAC de timestamp + corps brut sans point séparateur, événement imbriqué dans data, client_reference à la création et persistance du checkout ID. Les réponses non terminales restent PENDING, les erreurs de vérification renvoient une erreur réessayable, les montants/devises incompatibles n'activent rien.

Validation après correction : **8 suites, 99 tests réussis**, lint backend sur les fichiers concernés et build backend réussis. La métadonnée compilée contient désormais RegisterDto/LoginDto plutôt que Object. Le contrôle des frontières web passe. Les vérifications web de la première livraison sont détaillées plus bas.

Limites : les appels fournisseurs sont simulés dans les tests, sans transaction réelle. La concurrence et le rollback sont validés avec un double transactionnel ; ils n'ont pas été exercés sur PostgreSQL réel. Docker ne dispose pas d'un moteur joignable ici. La nouvelle configuration GEO_TRUSTED_PROXY_IPS est documentée dans backend/.env.example ; aucun réglage de production n'a été modifié. Aucun changement de schéma ni migration SQL n'est nécessaire.

Sources techniques consultées : [webhooks Wave](https://docs.wave.com/webhook), [Checkout Wave](https://docs.wave.com/checkout), [en-têtes Vercel](https://vercel.com/docs/headers/request-headers). L'URL historique de [vérification CinetPay v2](https://docs.cinetpay.com/api/1.0-fr/checkout/verification) renvoyait une erreur 502 pendant cette intervention : l'adaptateur conserve le contrat v2 déjà utilisé par ce dépôt et reste à confronter à une réponse sandbox du compte marchand.

## Constats initiaux (historique)

### P1 — Décision de paiement fondée sur un champ non signé

Références : `backend/src/payments/payments.service.ts:359`, `backend/src/payments/webhook-signature.ts:84`.

Le service CinetPay décide du succès à partir de `body.status`. Ce champ ne figure pas dans `CINETPAY_HMAC_FIELDS`. Un contrôle local a confirmé que remplacer FAILED par ACCEPTED laisse la charge HMAC strictement identique. Une notification valide interceptée ou rejouée pourrait donc porter un état modifié sans invalider cette vérification ; l'exploitation dépend de l'accès à une notification valide et de son état en base.

Action : confirmer le paiement par une interrogation serveur de la passerelle et comparer état, identifiant, montant et devise avant activation. Les formats réels Wave/CinetPay nécessitent également un test sandbox : les tests existants construisent eux-mêmes les signatures selon le code et ne prouvent pas la compatibilité fournisseur. Aucun protocole externe n'a été vérifié pendant cet audit.

### P1 — Validation DTO contournée par les types intersections

Références : `backend/src/auth/auth.controller.ts:23`, `:44`, `:65`, `:86` ; `backend/src/bootstrap.ts`.

Les paramètres sont typés `RegisterDto & {...}` ou `LoginDto & {...}`. La compilation émet `design:paramtypes: [Object, ...]` pour ces quatre handlers, constat vérifié dans `backend/dist/src/auth/auth.controller.js`. Le ValidationPipe ne dispose donc pas de la classe DTO et ne peut pas y appliquer ses décorateurs comme attendu. Le whitelist et les contraintes de format/mot de passe ne sont pas garantis par ce pipe sur ces routes. Le service conserve ses propres contrôles, qui ne remplacent pas toutes les contraintes du DTO.

Action : utiliser des classes DTO concrètes avec champs appareil déclarés et décorés ; ajouter des requêtes HTTP de rejet pour mauvais email, mot de passe court et champs inattendus. L'e2e existant initialise l'application sans reprendre la configuration globale du bootstrap et ne couvre donc pas correctement cette protection.

### P1 — Webhooks concurrents sans prise atomique du paiement

Références : `backend/src/payments/payments.service.ts:373`, `:417`, `:447`, `:458`.

Le paiement PENDING est lu avant la transaction. Deux notifications concurrentes peuvent lire le même état, puis créer deux abonnements : la mise à jour finale ne conditionne pas l'écriture sur le statut PENDING. La transaction protège les écritures d'une exécution, pas la concurrence entre deux exécutions. Une notification répétée après traitement reçoit en outre une erreur « introuvable ou déjà traitée » au lieu d'un acquittement idempotent.

Action : consommer atomiquement le paiement avec condition sur son statut et vérifier le nombre de lignes affectées, ou verrouillage transactionnel approprié ; garantir l'unicité de l'activation et acquitter les doublons. Tester deux callbacks simultanés. Comparer aussi la passerelle et la devise enregistrées : la recherche actuelle filtre l'identifiant/statut mais pas la passerelle, et la validation financière compare le montant seul.

### P1 — Restriction territoriale ouverte quand le pays manque

Référence : `backend/src/catalog/stream.controller.ts:194`.

Le contrôle territorial n'est exécuté que si le pays est présent et différent de XX/T1. Un contenu territorialement restreint peut donc recevoir une URL de lecture si la plateforme ne transmet pas le pays. Les en-têtes Vercel/Cloudflare sont utilisés directement ; leur authenticité dépend du proxy et de l'impossibilité de joindre une origine acceptant des en-têtes arbitraires. Cette configuration déployée n'a pas été inspectée.

Action : refuser la lecture d'un contenu restreint lorsque le pays est inconnu et expliciter la frontière de confiance du proxy. Tester pays autorisé, interdit, absent et en-tête forgé en environnement représentatif. Les URLs signées ont actuellement une validité de quatre heures, à intégrer à la politique de révocation.

### P2 corrigé le 21 décembre 2026 — Catalogue de démonstration

Le web distingue un catalogue vide d’une panne et permet de réessayer. Le lecteur ne substitue plus d’extrait local au titre demandé. La migration `20261221030000_hide_demo_audio` masque « Diarabi » et « Paroles de Sages » sans suppression. Vérifier les vrais fichiers avant republication.

« Depannage » reste gratuit pour les comptes connectés durant le lancement. Le test `stream-access.spec.ts` vérifie la règle d’abonnement hors lancement et le maintien des restrictions territoriales.

### Récupération du compte et référencement du 21 décembre 2026

Les deux clients proposent la récupération par e-mail. Les tests simulent le prestataire. La réception dans une vraie boîte et la diffusion de la nouvelle version mobile restent à vérifier. Le web génère `robots.txt` et `sitemap.xml` pour le domaine principal.

### P2 corrigé le 21 décembre 2026 — Limites pendant une panne Redis

En cas d’erreur Redis, `backend/src/common/redis-throttler.storage.ts` applique les quotas par clé dans chaque processus, avec un maximum de 10 000 compteurs. Si cette capacité est atteinte, les nouvelles clés reçoivent HTTP 429 jusqu’à libération de place. Les compteurs locaux et partagés sont indépendants. Pendant une panne, le quota effectif peut donc augmenter sur plusieurs instances ou à la transition entre les deux modes.

Les 120 tests backend passent. Avec Redis simulé en panne et le garde Nest actif, la 11ᵉ connexion en une minute et la 4ᵉ demande de code en cinq minutes reçoivent HTTP 429 avant l’appel du service. Les tests couvrent aussi les blocages, la saturation, l’expiration et le retour de Redis. Aucune panne n’a été provoquée sur le serveur distant.

### P2 corrigé le 21 décembre 2026 — Persistance du jeton web

Le client web retire les anciennes clés `accessToken` et `jwt_token` de localStorage au démarrage. Il garde le jeton Bearer en mémoire dans l’onglet pour les appels directs à Nest. Les cookies HttpOnly assurent la persistance. Le rôle renvoyé par `/api/auth/me` après validation du jeton sert uniquement à l’interface. Une injection de script active pourrait encore utiliser la session ouverte.

Les quatre tests de `node --test web-app/test/auth-client.test.mjs` passent. Un contrôle Chromium du site compilé avec une API simulée a vérifié la migration du stockage, la connexion unique, les cookies HttpOnly, le retour sur la page admin après rechargement, la redirection d’un utilisateur ordinaire et la déconnexion dans deux onglets. Ce contrôle ne teste pas le serveur de production.

### P2 corrigé le 21 décembre 2026 — Modules backend et mobile

Les modules Nest importent les gardes par `auth/access` et les dépendances injectées par leurs modules. Le routeur Flutter est dans `app`. Le dépôt et les métadonnées des téléchargements appartiennent à `downloads`. Les imports entre fonctionnalités passent par leurs contrats publics. La CI vérifie les imports, les cycles entre modules, les neuf routes et la compatibilité des anciennes métadonnées.

## Points favorables observés

- API admin protégée par JwtAuthGuard + RolesGuard et rôles ADMIN/SUPERADMIN.
- Stratégie JWT relisant l'utilisateur actif et son rôle en base.
- Vérifications de propriété explicites sur profils et historique.
- Corps brut prévu pour la vérification des webhooks ; comparaison HMAC à temps constant.
- Vérification abonnement/location avant signature des médias premium.
- Configuration commune des bootstrap standard et serverless.
- Script RLS et contexte Prisma utilisateur présents ; leur déploiement et le rôle SQL effectif restent à vérifier. Une connexion propriétaire/BYPASSRLS peut ignorer les politiques : la présence du script n'est pas une preuve d'isolation distante.

## Travaux et validation de la migration initiale (avant corrections P1)

Migration web vers account, catalog, admin, shared et composition app. Entrées publiques limitées, extraction de la suppression du compte, règles AGENTS, documentation par module et contrôle automatique relié au lint/build. Les travaux locaux non suivis `NULD` et `djelis_ticket/` ont été préservés.

| Vérification | Résultat |
| --- | --- |
| Contrôle des frontières web | OK |
| Sondes import relatif, réexport shared, import dynamique, require internes | Quatre refus attendus ; sondes retirées |
| Lint web | OK |
| Build web production | OK, toutes les routes générées |
| Build backend | OK |
| Tests unitaires backend | 4 suites, 25 tests réussis |
| Routes HTTP du serveur web de production local | 15 URL, toutes HTTP 200 |
| Session anonyme /api/auth/me | HTTP 401 |
| Comparaison des 11 pages déplacées avec HEAD | Logique, conditions et redirections identiques hors imports |
| git diff --check | OK |

Les HTTP 200 des pages protégées sont ceux des coquilles Next : les refus/redirections des écrans sont côté client. La comparaison du code confirme leur conservation mais ne constitue pas un test navigateur connecté. Les parcours authentifié/admin, l'e2e avec base, les politiques RLS distantes, les callbacks sandbox, la concurrence des paiements, Flutter analyze/tests, l'audit des dépendances et les performances réelles n'ont pas été exécutés. Aucun accès à une base distante ni transaction réelle n'a été déclenché. L'audit ne vaut pas certification de sécurité.
