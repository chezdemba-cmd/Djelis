# Catalogue et lecture

Les favoris importent stripMediaRefs par catalog/public. Les contrôleurs de lecture dépendent de AuthModule. Les tests PostgreSQL exercent la détection du pays et la validité des locations via le point d’entrée HTTP.

`catalog/public` exporte la liste `djelisonSections`, la validation `selectedGenre` et la lecture `classifyAudio`. Les genres préfixés par `djelison-` identifient le couple rubrique et catégorie. La lecture des genres historiques ne modifie aucune fiche. `GET /catalog/home` expose les choix dans `djelison.sections` et `GET /catalogue/contents?type=audio` dans `sections`. Les titres audio exposent `section` et `subcategory`. Les fiches de `/catalog/contents` exposent aussi `slug`, `artist` et `published_at` pour les pages publiques du web.

Le module Nest `CatalogModule` expose le catalogue sous `/api/v1/catalog` (alias `/catalogue`), la signature et la progression sous `/api/v1/stream` et les fichiers du volume sous `/api/v1/media`. Il utilise Prisma et l’authentification de l’API. Les anciennes adresses en base sont reconnues par leur empreinte dans l’index du volume. Une référence inconnue répond 503.

La migration `20261221030000_hide_demo_audio` désactive uniquement les deux fiches de démonstration identifiées par leur UUID et leur slug, sans média principal. Les favoris et l’historique restent en base. Pour les republier, associer et vérifier les médias réels puis remettre `isActive` à vrai. Pendant le lancement, « Depannage » reste classé audio et accessible gratuitement avec un compte connecté. Le contrôle territorial et la signature du MP4 sont conservés.

Le dossier `DJELIS_MEDIA_ROOT` doit rester hors des répertoires statiques. Déposer les fichiers puis `index.json` et redémarrer l’API. Chaque clé est le SHA-256 hexadécimal de la référence UTF-8 en base. La valeur est le SHA-256 hexadécimal du fichier suivi de `.png`, `.jpg` ou `.mp4`. Une empreinte incorrecte désactive la lecture depuis le volume. Vérifier le nombre de fichiers et de références au démarrage. Restaurer les fichiers et l’index ensemble.

Les fichiers envoyés depuis l’administration sont dans le sous-dossier `uploads` et portent leur empreinte SHA-256 comme nom. La base les désigne par `volume:<empreinte>.<extension>`, sans passer par `index.json` ni redémarrage. Ils suivent les mêmes règles : pochettes publiques, lecture par lien signé. `catalog/public` exporte `startUpload`, `writeChunk` et `isStored` pour le module d’administration.

Seules les images indexées sont publiques sur `/covers/:file`. Un MP4 indexé exige un lien signé valable une heure sur `/play/:file`. Le catalogue et l’historique renvoient `requiresPlaybackToken` pour ces médias. La signature est liée au nom du fichier et à l’expiration. Le lien doit rester confidentiel pendant sa durée de validité. Les tests HTTP figurent dans `test/volume-media.spec.ts`.

StreamController vérifie utilisateur, contenu actif, mode lancement, territoires, abonnement/location et appartenance de l'épisode avant de retourner une URL de stockage. Les sources YouTube gratuites/promotionnelles gardent leur parcours direct existant.

trusted-country.ts accepte uniquement le pays de la plateforme lorsque VERCEL=1. Hors Vercel, cf-ipcountry exige que l'adresse socket du proxy immédiat figure dans GEO_TRUSTED_PROXY_IPS (IP exactes CSV). X-Forwarded-For ne prouve jamais cette confiance. Le proxy doit remplacer l'en-tête, être correctement géolocalisé et empêcher le contournement de l'origine.

Une restriction territoriale implique le refus si le pays est absent, invalide ou non autorisé ; une absence de restriction permet l'accès mondial. Sans configuration fiable hors Vercel, les médias restreints restent fermés. stream-access.spec.ts couvre ces cas et conserve le contrôle premium.
