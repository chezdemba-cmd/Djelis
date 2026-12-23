# Lancement de Djeli'S

Version de lancement : **DjeliSon ouvert et gratuit, DjaaSoo « Bientôt disponible »**.
Le site et l'API sont hébergés sur Hostinger avec Coolify. Voir le
[guide de déploiement](deployment_guide.md).

## Variables du service API (`djelis-backend`)

| Variable | Valeur au lancement |
|----------|--------------------|
| `DATABASE_URL` / `DIRECT_URL` | base PostgreSQL de Coolify |
| `JWT_SECRET` / `JWT_REFRESH_SECRET` | deux valeurs aléatoires d'au moins 32 caractères |
| `APP_URL` | `https://djelis.com` |
| `PUBLIC_API_URL` | `https://api.djelis.com` |
| `LAUNCH_MODE` | `true`, à retirer à l'ouverture de DjaaSoo |
| `NODE_ENV` | `production` |
| `SMTP_USER` / `SMTP_PASSWORD` | envoi automatique des e-mails, voir ci-dessous |
| `BUFFER_API_KEY` | publication automatique sur Facebook et TikTok, voir [le module](backend/src/social/README.md) |
| `TWILIO_*`, `WAVE_*`, `CINETPAY_*`, `REDIS_URL` | vides au début |

Ne **pas** définir en production : `ENABLE_PAYMENT_SIMULATION`, `AUTH_DEBUG_CODES`.

## Variables du service web (`djelis-web`)

| Variable | Valeur au lancement |
|----------|--------------------|
| `NEXT_PUBLIC_API_URL` | `https://api.djelis.com`, sans `/` final |
| `NEXT_PUBLIC_LAUNCH_MODE` | `true`, à retirer en même temps que `LAUNCH_MODE` |

Les variables `NEXT_PUBLIC_*` sont intégrées à la compilation : redéployer le site
après toute modification.

## Activer les e-mails automatiques (une seule fois)

Sans ce réglage, « Mot de passe oublié » reste indisponible. Avec lui, chaque
personne reçoit son lien sans intervention.

1. Se connecter au compte Google `contact.djelis@gmail.com` et activer la
   validation en deux étapes.
2. Ouvrir <https://myaccount.google.com/apppasswords> et créer un mot de passe
   d'application nommé « Djelis ».
3. Dans Coolify, service API, ajouter `SMTP_USER=contact.djelis@gmail.com` et
   `SMTP_PASSWORD` avec les 16 lettres obtenues, puis redéployer.
4. Vérifier que <https://api.djelis.com/api/v1/health> affiche `"email":"up"` au
   deuxième chargement, puis essayer « Mot de passe oublié » avec son propre compte.

Changer le mot de passe du compte Google révoque le mot de passe d'application :
en créer un nouveau. La surveillance signale ce cas. Un compte Gmail personnel
envoie environ 500 e-mails par jour. Au-delà, passer à un service dédié.

## Avant l'ouverture au public

- [ ] Inscription, connexion et choix du profil avec un vrai compte.
- [ ] Lecture d'un son et d'un clip sur téléphone.
- [ ] « Mot de passe oublié » : e-mail reçu, nouveau mot de passe accepté.
- [ ] DjaaSoo affiche « Bientôt disponible » et aucun abonnement n'est proposé.
- [ ] Sauvegardes de la base et des médias présentes hors du serveur.

## Ouverture de DjaaSoo

1. Charger les vidéos depuis l'administration.
2. Tester Wave et CinetPay avec un compte marchand de test, puis activer les offres.
3. Retirer `LAUNCH_MODE` et `NEXT_PUBLIC_LAUNCH_MODE`, puis redéployer les deux services.
