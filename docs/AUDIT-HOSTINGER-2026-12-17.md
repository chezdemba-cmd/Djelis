# Djeli’S sur Hostinger — audit du 17 décembre 2026

## Restauration et contrôle du 21 décembre 2026

La sauvegarde PostgreSQL du 18 décembre a été restaurée avec `pg_restore` dans une instance 17.9 temporaire, protégée par mot de passe et limitée à la boucle locale. L’archive vient de PostgreSQL 17.12. La restauration transactionnelle a recréé les 19 tables et les 12 fiches du jour de la copie. Aucune contrainte non validée n’a été relevée. Les propriétaires et autorisations d’origine étaient exclus. Cet essai ne valide donc pas les rôles de production. Les onze clés de l’index du volume restauré correspondent à des références de la base et désignent six fichiers vérifiés par empreinte. Les deux archives ne constituent pas un instantané simultané.

Le 21 décembre, les contrôles publics ont trouvé huit titres DjeliSon et aucune des deux démos. Les cinq pochettes et les sept réponses YouTube oEmbed ont renvoyé 200. Une réponse oEmbed ne vérifie pas la lecture sur téléphone. La base a répondu à la sonde de santé. Les profils et le tableau de bord ont refusé les demandes anonymes (401). Les fichiers robots et sitemap répondent 200.

### Copies Windows

Quatre archives PostgreSQL et une archive des médias datant des 17 et 18 décembre ont été copiées sous `~/Sauvegardes-DjeliS`. Le script chiffre avec DPAPI pour le profil Windows courant, relit la copie et compare les empreintes après déchiffrement. Il ne supprime pas les originaux de Téléchargements. Préserver le profil et les moyens de récupération Windows.

Depuis la racine du dépôt, effectuer une nouvelle copie des archives Coolify déjà téléchargées, puis si nécessaire restaurer dans un nouveau dossier privé avec le même compte Windows.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\backup-djelis.ps1
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\backup-djelis.ps1 -RestoreTo "$HOME\Restauration-DjeliS"
```

Le script ne télécharge rien sur le VPS. Aucun transfert automatique vers le PC ou vers un service tiers n’est confirmé. Contrôler les nouvelles archives et le premier point hebdomadaire Hostinger annoncé pour le 23 décembre.

## Protection hors VPS vérifiée le 18 décembre 2026

Le [panneau Hostinger du VPS](https://hpanel.hostinger.com/vps/2282635/backups) indique une fréquence **hebdomadaire** active. Aucune sauvegarde complète du serveur n’était encore disponible. La première est annoncée pour le **23 décembre 2026**. Vérifier après ce premier cycle qu’un point de restauration daté apparaît dans « Instantanés et sauvegardes ». Aucun achat, changement de forfait ni lancement de restauration.

Selon [Hostinger](https://www.hostinger.com/support/1583232-how-to-back-up-or-restore-a-vps-at-hostinger/), les sauvegardes automatiques sont stockées séparément du VPS. Les deux dernières versions hebdomadaires sont conservées. Elles restent chez le même hébergeur et ne sont pas chiffrées au repos. Une restauration complète remplace les données de tout le serveur, y compris les autres applications hébergées. Pour récupérer uniquement Djeli’S, privilégier les archives applicatives et les vérifier dans un environnement isolé avant toute remise en production.

Le stockage distant S3 de Coolify reste non configuré. Les copies téléchargées sur le PC sont ponctuelles. Conserver les archives de la base et des médias dans un emplacement privé. Elles contiennent des données de compte et un média premium. Ne pas les publier dans Git.

### Base et médias disponibles hors du VPS

La tâche quotidienne de `djelis-db` a réussi le 18 décembre de 00 h 00 min 06 s à 00 h 00 min 07 s UTC. L’archive PostgreSQL téléchargée dans Téléchargements porte le nom `pg-dump-djelis-1797552006-wmcf9bbih5pc7k3lrvp5djcn.dmp` (52 104 octets, SHA-256 `AF8E54F1ACF60A19DA02D39AF314F9D6F881BEC92F5B03F8B8047EA6CB8D5E72`). Les données des 19 tables correspondent à la sauvegarde post-import du 17 décembre à 15 h 40 UTC. Le contrôle a porté sur les données décompressées. La restauration complète sur PostgreSQL 17 reste à tester. L’archive du volume ci-dessous date de 11 h 28 UTC le 18 décembre. Les deux copies sont prises à des heures différentes.

**Test croisé des copies hors VPS.** Les trois migrations du projet ont été appliquées dans une base PGlite en mémoire. Les lignes du fichier du 18 décembre ont été rechargées dans cette base isolée, avec vérification des effectifs des 18 tables applicatives. Les dix titres audio actifs retrouvent chacun une pochette dans le volume restauré. Les onze références distinctes correspondent à six fichiers dont les empreintes sont conformes. La fiche du MP4 et son épisode renvoient au même fichier. Cette simulation ne modifie aucun service et ne teste pas la restauration native avec `pg_restore`.

## Sauvegarde des médias activée le 18 décembre 2026

Dans Coolify, ouvrir `djelis-backend` puis `Backups`. La planification du volume `djelis-media` est active tous les jours à **03 h 15 UTC** (`15 3 * * *`). Le serveur conserve les sept dernières sauvegardes locales. L’API reste en ligne pendant la création de l’archive. Éviter les transferts de médias ou les mises à jour de l’index pendant cette opération. La planification PostgreSQL est inchangée.

La première exécution, déclenchée manuellement depuis cette planification, a réussi de 11 h 28 min 23 s à 11 h 28 min 25 s UTC. Le tableau Coolify affichait ensuite une planification activée et une exécution réussie. La première exécution nocturne reste à observer. L’archive de 38 015 219 octets est sur le VPS et une copie est dans Téléchargements sur le PC. Son SHA-256 est `EF23570680853364B0398452A363F9E226F777498163AE8B17D2ACACABC2A378`.

**Limite de la sauvegarde automatique.** Aucune destination S3 validée n’était disponible dans Coolify. Les archives automatiques restent sur le même VPS que les médias. Conserver une copie privée hors du VPS et prévoir une destination indépendante pour les futures archives. Les fichiers contiennent le MP4 premium en clair. Voir la [documentation des sauvegardes de volumes Coolify](https://coolify.io/docs/core/persistent-storage/storage-mounts/backups).

### Test de restauration isolé

Depuis la racine du dépôt, avec Node et tar installés, cette commande vérifie la première archive dans un nouveau dossier privé sous `.tools/djelis-migration/restore-*`. Le deuxième argument compare l’index à celui du jour de la migration. Pour une archive ultérieure, adapter cette référence ou omettre cet argument si le catalogue a changé.

```powershell
$archive = Join-Path $HOME 'Downloads\volume-wsswb2zevabixd1kpamx05f4-djelis-media-1797593303.tar.gz'
node scripts/verify-media-backup.cjs "$archive" .tools/djelis-migration/volume/index.json
```

Le test sur l’archive téléchargée a vérifié les huit fichiers multimédias et l’index. Les onze références utilisent six médias distincts. Deux images de démonstration sont présentes hors index. L’API lancée en local avec un compte simulé a servi les cinq images attendues, refusé l’accès public au MP4, à l’index et aux deux images hors index, puis servi le MP4 signé complet et les 1 024 derniers octets. L’empreinte du MP4 est conforme. Aucun fichier de production n’a été remplacé.

## Transfert du 18 décembre 2026

**Mise en production vérifiée le 18 décembre à 10 h 17 UTC.** Coolify a déployé le backend `7c4c84c` manuellement. L’API a confirmé au démarrage six fichiers vérifiés pour onze références distinctes. Les deux réponses catalogue, web et mobile, donnent dix pochettes sur dix sur `api.djelis.com`. Le catalogue d’accueil ne contient plus de lien vers l’ancien hébergeur. Les cinq images distinctes répondent en HTTP 200 et leurs empreintes SHA-256 sont identiques aux copies de la sauvegarde. Le site et la santé de l’API répondent en HTTP 200.

Dans Chrome, avec la session connectée, le titre « Depannage » a démarré dans le lecteur audio. Chrome a signalé la lecture audio avant la mise en pause. Le test peut avoir enregistré quelques secondes dans l’historique. La fiche premium n’expose aucun lien direct. En production, la demande de jeton sans session renvoie 401, la lecture non signée renvoie 403 et la route publique des pochettes renvoie 404 pour le MP4 et pour l’index.

Les anciennes pochettes de démonstration `images.djelis.com/diarabi.jpg` et `images.djelis.com/sages.jpg` renvoient 404. « Diarabi » et « Paroles de Sages » utilisent maintenant le logo Djeli’S déjà employé dans le catalogue. Les deux essais d’illustrations portant d’autres titres restent hors de l’index et leur accès par l’API renvoie 404. Les sept liens YouTube restent externes.

La copie locale de restauration `.tools/djelis-migration/djelis-media-2026-12-18.zip`, exclue de Git, regroupe les six médias utilisés et l’index définitif. Les sept entrées ont été relues et vérifiées. Pour restaurer le volume, placer ces fichiers à la racine de `/data/djelis-media` puis redémarrer le backend. Les sauvegardes de la base de données ne couvrent pas ce volume. La planification propre aux médias est décrite en tête du document.

Le test local avec le vrai MP4 et un compte simulé a vérifié le SHA-256 du flux complet et la lecture partielle des 1 024 derniers octets. L’[exécution GitHub](https://github.com/chezdemba-cmd/Djelis/actions/runs/50196864799) a validé la compilation et les contrôles de sécurité. L’analyse statique mobile échoue encore.

Coolify a monté le volume persistant du backend dans `/data/djelis-media`. Le transfert initial comprenait cinq images distinctes pour huit pochettes, le MP4 de 27 998 272 octets et l’index privé. Aux neuf URL importées de l’ancien hébergeur s’ajoutent les deux images de démonstration. Le serveur résout les références à la lecture sans réécriture SQL.

Le [correctif ciblé](https://github.com/chezdemba-cmd/Djelis/commit/7c4c84cf240ffe5cdc6426b57d2ff7a50d3ea0a0) ne contient aucun média ni export. Les tests HTTP locaux ont validé les refus de lecture anonyme, de signature fausse ou expirée, d’épisode étranger et de lecture premium sans droits hors lancement. Ils ont aussi validé une lecture partielle autorisée. Les contrôles de frontières, lint, compilation web et API et les 102 tests du backend local ont réussi.

La fiche du MP4 est de type AUDIO. Le mode de lancement permet son écoute à un utilisateur connecté sans abonnement. La signature est transmissible pendant sa validité d’une heure. Conserver les archives originales. Le retour à la version précédente rétablirait les anciennes références dans les réponses publiques.

## Import en production vérifié le 17 décembre à 15 h 41 UTC

**Le catalogue est importé sur Hostinger. Les données du compte, du profil et des deux sessions sont identiques avant et après l’import. Aucun ancien administrateur n’a été réactivé.** La comparaison porte sur les 19 tables applicatives et de suivi Prisma extraites des deux copies PostgreSQL de Coolify.

| Contrôle | Résultat |
|---|---|
| Sauvegardes de `djelis-db` | Avant à 15 h 30 min 48 s UTC, 49 437 octets. Après à 15 h 40 min 43 s UTC, 52 104 octets. Copies sur le VPS et dans Téléchargements. |
| Tables du catalogue | Les huit tables correspondent au fichier préparé, avec 12 contenus, 5 épisodes, 2 catégories, 4 genres, 2 créateurs, 1 fiche partenaire sans coordonnées privées, 4 règles territoriales et 3 offres. |
| Onze autres tables | Toutes les lignes sont inchangées. Un utilisateur actif, un profil, deux sessions, aucun compte privilégié. |
| API publique | [Le compteur audio](https://api.djelis.com/api/v1/catalog/contents?type=AUDIO&limit=1) et [l’accueil](https://api.djelis.com/api/v1/catalog/home) renvoient chacun 10 titres audio. Les deux vidéos restent masquées par le mode de lancement. La base répond au test de santé. |
| Médias | Sept titres ont une référence YouTube. Les deux MP3 de démonstration utilisés en repli répondent en HTTP 200. Huit vignettes et un MP4 pointent toujours sur le projet de l’ancien hébergeur en pause lors du dernier contrôle. Les fichiers correspondants sont vérifiés en local et restent à transférer. |

L’import SQL ne déplace pas les fichiers multimédias. Ne pas rejouer le fichier sur la base remplie. Les notes suivantes retracent les étapes antérieures.

## Sauvegarde et simulation du transfert, 17 décembre 2026

Avant l’import, Coolify a créé une sauvegarde de la base `djelis` du service `djelis-db` à 14 h 46 UTC. La copie de 49 436 octets est dans Téléchargements et sur le VPS. La planification quotidienne créée pour lancer cette sauvegarde est restée active, sans limite de conservation configurée. Vérifier la rétention et l’espace disque du VPS.

- Les 19 blocs de données du fichier PostgreSQL ont été identifiés et décompressés. La cible contenait un compte actif, un profil, deux sessions, trois migrations et zéro contenu. Une base locale éphémère a été construite avec le schéma des migrations et les lignes du compte, du profil et des sessions. Ce contrôle ne remplace pas un test de restauration intégrale du fichier `.dmp` sur PostgreSQL 17.
- L’archive source comporte deux superadministrateurs et un partenaire. Les trois adresses figurent dans les scripts d’initialisation. Une adresse superadministrateur correspond au compte utilisateur actif de destination, avec un autre identifiant. Ne pas déduire une identité ni transférer les droits à partir de cette seule correspondance. Les deux profils associés à cet ancien compte portent les quatre éléments d’historique.
- La simulation d’import du catalogue seul a inséré 12 contenus dont 10 audios actifs, 2 catégories, 4 genres, 1 partenaire sans coordonnées privées, 2 créateurs, 5 épisodes, 4 règles territoriales et 3 offres. La vérification a confirmé que les données du compte, du profil et des sessions de la cible étaient inchangées. Un deuxième import a été refusé.
- Huit images décodées et un MP4 contenant des pistes audio et vidéo couvrent les dix références de l’ancien hébergeur des fiches et épisodes. Le dixième objet de stockage, un fichier de quatre octets sans référence, reste dans le ZIP original. Les quatre fiches de démonstration utilisent d’autres adresses d’images. La lecture en ligne reste à tester.
- Les fichiers de travail privés se trouvent sous `.tools/djelis-migration/`, hors de Git. Le fichier `catalogue-seul.sql` conserve les URL source. Les médias sont dans `media/`. Le remplacement des objets existants est resté désactivé dans [Coolify](https://coolify.io/docs/databases/restore).

## Mise à jour après intervention du 17 décembre

Le site et l’API ont été redéployés avec succès dans Coolify. À ce moment-là, avant l’import du catalogue, le flux public ne renvoyait aucun audio actif.

| Correction en production | Résultat après déploiement |
|---|---|
| `djelis-web` · `NEXT_PUBLIC_API_URL=https://api.djelis.com` | Les scripts publics de connexion et du catalogue appellent la bonne origine HTTPS. |
| Redirection de `www` vers `djelis.com` | Certificat accepté. Réponse 307 puis 200 sur `/login` et `/djelison?test=1`. Le serveur conserve le chemin et la requête. La redirection reste temporaire. |
| `djelis-backend` · `APP_URL=https://djelis.com` | L’ancienne adresse temporaire HTTP a été remplacée. Coolify a redéployé la même révision `1fcc113`. La nouvelle instance répond 200, indique `database: up` et accepte le prévol de connexion depuis le site (204). |

Une protection complémentaire dans la copie locale de `web-app/next.config.mjs` normalise les variantes du domaine de production. Elle est restée locale. Les changements de production reposent sur les réglages Coolify. Compilation testée avec la valeur incomplète `api.djelis.com`, sans occurrence incorrecte dans les scripts compilés côté navigateur ou serveur. Les contrôles des frontières et du lint ont réussi.

### Avant la reprise des données

- Le projet de l’ancien hébergeur **Djeli’S Streaming** correspond à l’identifiant du ZIP. Il est en pause. Le tableau de bord indique que les données et le stockage sont conservés et que la reprise est possible jusqu’au 23 novembre 2027. Le projet est resté en pause.
- Coolify indique zéro planification et zéro exécution de sauvegarde sur `djelis-db`. Cela ne renseigne pas sur les sauvegardes éventuelles du VPS. Aucune restauration ni modification manuelle des données n’a été effectuée.
- Confirmer que l’API utilise bien la base attendue avant d’importer. Créer une sauvegarde vérifiable de la cible. Comparer les sources en environnement isolé et conserver les relations entre catégories, genres, créateurs, partenaires, contenus, épisodes et territoires. Ne pas importer les sessions de l’ancienne base.
- Les noms `RESEND_API_KEY`, `EMAIL_FROM`, celles de l’ancien stockage ne figurent pas dans les variables de production visibles de l’API Coolify. Vérifier les autres sources de configuration et la destination du stockage avant d’activer l’envoi ou les médias. Aucun secret n’a été copié.
- Une connexion avec un compte réel, la réception d’un e-mail et la lecture d’un média restent à tester.

## Constat initial avant intervention

**Le site et l’API répondent chez Hostinger. Deux problèmes distincts bloquent la reprise du service.** Le navigateur appelle la mauvaise adresse et l’API publique ne renvoie aucun audio actif. La sauvegarde examinée en contient dix. Corriger l’adresse permettra au site d’interroger l’API, sans pour autant repeupler le catalogue.

Audit en lecture seule de la production, du dépôt GitHub et des sauvegardes. Une compilation a été effectuée localement. Aucun déploiement, changement DNS, envoi d’identifiants, paiement ou import de base.

## 1. Rétablir la liaison entre le site et l’API

**Priorité immédiate.** Les scripts publics de [connexion](https://djelis.com/login), d’inscription, des profils et du catalogue utilisent `api.djelis.com` sans protocole. Le navigateur interprète cette chaîne comme un chemin du site.

| Vérification | Résultat observé |
|---|---|
| Adresse obtenue depuis la page web, `https://djelis.com/api.djelis.com/api/v1/catalog/home` | 404, page HTML |
| [Adresse attendue du catalogue](https://api.djelis.com/api/v1/catalog/home) | 200, JSON |
| [API en ligne](https://api.djelis.com/api/v1/health/live) | 200 |
| [Accès de l’API à PostgreSQL](https://api.djelis.com/api/v1/health) | 200, `database: up` sur deux contrôles |
| Prévol de connexion depuis `https://djelis.com` | 204, origine et en-tête de contenu autorisés |

Dans le service qui **compile le site Next.js**, définir la variable ci-dessous avant la compilation.

```dotenv
NEXT_PUBLIC_API_URL=https://api.djelis.com
```

Le code ajoute déjà `/api/v1`. Éviter la barre finale. Conserver `NEXT_PUBLIC_LAUNCH_MODE=true` si le lancement reste limité à DjeliSon. Le site et l’API étaient alignés sur ce mode au moment du contrôle.

Reconstruire et redéployer le service web. Un redémarrage seul conserve l’ancienne adresse dans les scripts, comme l’explique la [documentation Next.js](https://nextjs.org/docs/app/guides/environment-variables#bundling-environment-variables-for-the-browser). Si la construction se fait dans Docker, la variable doit être disponible à l’étape qui exécute `next build`. Pour Flutter, la valeur attendue est différente, `API_BASE_URL=https://api.djelis.com/api/v1`. La configuration de l’application déjà distribuée reste à vérifier.

**Contrôle après correction.** Dans une fenêtre privée, vérifier que le catalogue est demandé directement sur `api.djelis.com` et renvoie du JSON. Avec un compte de test, vérifier ensuite la connexion, la sélection d’un profil, le maintien de la session après actualisation et la déconnexion.

## 2. Identifier la base qui contient les vrais titres

Le [compteur public des audios](https://api.djelis.com/api/v1/catalog/contents?type=AUDIO&limit=1) indique `meta.total = 0`. Le flux d’accueil contient aussi zéro audio. Le mode de lancement masque les vidéos et laisse passer les audios actifs. Le test de santé exécute `SELECT 1`, ce qui ne permet pas de reconnaître la base utilisée. Le [client web](https://github.com/chezdemba-cmd/Djelis/blob/1fcc113b32f6199a38bd00e6c0885ac9301fd455/web-app/src/data/catalog.js) peut afficher des exemples lorsque l’API échoue ou renvoie une liste vide.

Le dossier local `Téléchargements` contient deux archives. Le nom du fichier SQL compressé indique **le 19 octobre 2026**, même si le téléchargement date du 16 décembre. Il faut vérifier si des données plus récentes existent.

| Élément examiné sans restauration | Résultat |
|---|---|
| Export PostgreSQL | 10 audios actifs, 2 vidéos actives, 3 comptes et 4 profils |
| Médias | 10 objets dont les chemins et tailles correspondent au ZIP, 8 PNG, 1 JPG et 1 MP4 |
| Sources des audios | 7 références YouTube, 1 référence média directe, 2 fiches sans l’une ni l’autre |
| Images | 8 des 10 vignettes audio pointent vers le projet de l’ancien hébergeur de l’archive |
| Historique Prisma | Les trois migrations enregistrées correspondent aux trois migrations locales |

Le projet de l’ancien hébergeur nommé dans `LAUNCH.md` diffère de celui de l’archive. Les noms et les tailles concordent entre l’export et le ZIP, mais la lecture des médias reste à tester. Rien ne permet de conclure à une perte définitive de données.

**Ordre de reprise recommandé**

1. Sauvegarder la base actuellement utilisée et le stockage avant toute opération d’écriture. Conserver aussi les archives originales en lieu privé. L’export contient des comptes et des sessions.
2. Dans le service API, comparer les projets, bases et schémas ciblés par `DATABASE_URL` et `DIRECT_URL`. Les hôtes de connexion directe et mutualisée peuvent différer. Vérifier également l’ancien stockage, sans partager les secrets.
3. Comparer les compteurs sur la source et la cible avec cette requête en lecture seule.

   ```sql
   SELECT type, "isActive", count(*) AS nombre
   FROM public.contents
   GROUP BY type, "isActive"
   ORDER BY type, "isActive"
   ```

4. Si la bonne base existe déjà, valider sa configuration sur un environnement de test. Si les données manquent, chercher l’export le plus récent, le restaurer dans une base isolée et comparer les écarts avant toute reprise en production. Le démarrage Docker applique les migrations Prisma et ne réimporte pas le catalogue.
5. Vérifier les liens des images, les droits sur les médias et la lecture réelle. Si le stockage change de projet, prévoir la mise à jour des URL. Contrôler les deux fiches sans source directe ni YouTube.

## 3. Fiabiliser le domaine et les prochaines mises en ligne

| Point | Constat et suite recommandée |
|---|---|
| Hébergement | `djelis.com`, `www.djelis.com` et `api.djelis.com` renvoient à la même adresse du [réseau Hostinger](https://rdap.db.ripe.net/ip/191.45.4.166). L’accueil redirige HTTP vers HTTPS. Les pages de connexion, DjeliSon, confidentialité et conditions répondent en HTTPS. |
| HTTPS avec www | Le serveur présente `TRAEFIK DEFAULT CERT` et le contrôle de confiance échoue. Déclarer `www.djelis.com` dans le routeur HTTPS, obtenir un certificat valide pour ce nom, puis rediriger en 301 ou 308 vers `https://djelis.com` en conservant le chemin. |
| DNS | Les serveurs de noms restent chez Vercel. Cette configuration fonctionne avec le serveur Hostinger. Garder la zone active. Avant une éventuelle bascule, inventorier et recopier les enregistrements, puis vérifier leur résolution. |
| Messagerie | Aucun enregistrement MX publié à la racine lors des contrôles. Vérifier la réception des adresses de contact, confidentialité et support affichées sur le site. Tester séparément l’envoi des liens de vérification et de réinitialisation. |
| Versions | Le [Dockerfile sur GitHub](https://github.com/chezdemba-cmd/Djelis/blob/1fcc113b32f6199a38bd00e6c0885ac9301fd455/backend/Dockerfile) copie correctement `prisma` avant l’installation. La copie locale part du commit `d0eec70`, sans les deux derniers commits Docker. Préserver les changements locaux et fichiers non suivis avant de synchroniser. La révision exacte en production reste inconnue. |
| Maintenance | Le Dockerfile GitHub utilise Node 18, [en fin de support](https://nodejs.org/en/about/previous-releases). Tester une version LTS prise en charge avec Prisma et les tests d’intégration avant mise en production. Le guide de déploiement local décrit encore Vercel et Render. |
| Intégration continue | [Exécution GitHub n° 70](https://github.com/chezdemba-cmd/Djelis/actions/runs/50058739789) sur `1fcc113`. Les tâches de compilation et de sécurité ont réussi. L’analyse Flutter a signalé 15 problèmes, dont des imports dépréciés. La tâche mobile a échoué avant les tests. |

## Vérifications locales et limites

Les contrôles `npm run check:boundaries`, `npm run lint --prefix web-app` et `npm run build --prefix web-app` ont réussi. En fournissant la bonne adresse uniquement au processus local, les scripts compilés ciblent bien `https://api.djelis.com/api/v1/auth/login` et `https://api.djelis.com/api/v1/catalog/home`.

Les réglages privés Hostinger, les journaux du serveur, la destination réelle des connexions PostgreSQL, les sauvegardes automatiques et les services de paiement ne sont pas vérifiés. Aucun parcours authentifié ni test de restauration n’a été réalisé. Conserver les anciens services et les sauvegardes jusqu’à validation des comptes, du catalogue, des médias et du retour arrière.
