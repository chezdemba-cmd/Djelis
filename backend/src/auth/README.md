# Authentification

Les autres modules importent AuthModule et les symboles exposés par auth/access pour appliquer JwtAuthGuard, RolesGuard et Roles. Le serveur vérifie le compte en base. Les tests d’intégration couvrent le changement de rôle et la suspension avec un jeton déjà émis.

Entrée Nest : AuthModule ; contrôleur : /api/v1/auth. Dépendances : Prisma, JwtService, notifications e-mail/SMS et throttler.

Si Redis devient indisponible, le garde applique les quotas par instance. La connexion accepte dix tentatives par minute et la demande de code trois par tranche de cinq minutes. Le dépassement renvoie HTTP 429. Voir [les limites du mode local](../../REDIS.md#limitation-des-requêtes).

Les demandes de récupération passent par `POST /api/v1/auth/forgot-password` avec `email`. Le serveur répond 400 aux corps invalides, 429 en cas de dépassement et 503 si la configuration d’envoi manque. Pour une requête valide, la réponse reste identique quel que soit le compte. Seule une correspondance active et unique déclenche l’envoi à l’adresse enregistrée. Un refus du prestataire invalide le lien concerné.

Configurer `SMTP_USER`, `SMTP_PASSWORD` et `APP_URL=https://djelis.com` dans le service API ([procédure](../../../LAUNCH.md#activer-les-e-mails-automatiques-une-seule-fois)). Un compte reçoit au plus un lien toutes les deux minutes. Le lien expire après une heure. `POST /api/v1/auth/reset-password` reçoit `token` et `new_password` (8 à 128 caractères). La transaction consomme le lien une seule fois et supprime les sessions en base.

En production, une inscription par téléphone seul répond 503 tant que Twilio n’est pas configuré : ce compte ne pourrait être ni vérifié ni récupéré.

En dépannage, pour un compte sans e-mail, il est possible de créer un lien valable une heure depuis le terminal du service API : `node dist/scripts/recovery-link.js adresse@exemple.org`. Transmettre le lien uniquement à l’adresse ou au numéro enregistré sur le compte, jamais à une autre adresse. `node dist/scripts/set-superadmin.js adresse@exemple.org` promeut un compte existant et ne crée aucun mot de passe.

RegisterDto et LoginDto sont des classes concrètes héritant de DeviceDto. Ne pas les remplacer par des types intersections dans les paramètres décorés : la métadonnée doit rester la classe afin que ValidationPipe applique les décorateurs. Les noms JSON existants deviceUuid/deviceName/os et les en-têtes x-device-* sont conservés.

La configuration commune configure() de bootstrap.ts installe le même ValidationPipe dans le runtime standard/serverless et les tests HTTP. auth-validation.spec.ts teste sans base les refus avant appel du service. Le test e2e avec base réutilise cette configuration mais n'est pas exécuté lors des tests unitaires.
