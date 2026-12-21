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

## Archives de la configuration précédente

Les étapes Supabase, Render et Vercel ci-dessous sont historiques.
Pour la production actuelle, suivre la procédure Hostinger ci-dessus.

Ce document vous guide pas à pas pour déployer de manière sécurisée les différentes briques de votre infrastructure (Base de données, API Backend, et Interface Web).

## Étape 1 : Base de données (Supabase)
Avant de lancer les serveurs, la base de données doit être prête et sécurisée.

1. Allez sur votre tableau de bord [Supabase](https://supabase.com).
2. Rendez-vous dans le menu **SQL Editor** (l'icône d'éditeur de code à gauche).
3. Ouvrez le fichier `backend/prisma/rls_policies.sql` que nous avons créé précédemment.
4. Copiez tout le contenu de ce fichier et collez-le dans l'éditeur SQL de Supabase.
5. Cliquez sur **Run** (Exécuter).
   *👉 Les policies existent désormais en base, mais elles n'ont d'effet que
   si l'application se connecte avec un rôle qui ne bypasse pas RLS. Voir
   l'avertissement ci-dessous : **ce n'est pas le cas aujourd'hui**.*
6. Allez dans **Project Settings > Database** et copiez la **Connection String (URI)**. Remplacez le mot de passe par le vôtre. Gardez ce lien de côté.

> ⚠️ **RLS actuellement décorative** : l'étape 6 ci-dessus récupère la
> connection string du rôle **`postgres`** (propriétaire des tables), qui
> **bypasse RLS par défaut** sous Postgres — vérifié empiriquement (audit du
> 28/09/2026). Tant que `DATABASE_URL`/`DIRECT_URL` utilisent ce rôle, les
> policies de `rls_policies.sql` ne bloquent rien pour l'application : toute
> l'autorisation réelle repose sur le code applicatif (guards NestJS,
> `where: { userId }` dans les services), qui a été audité et fonctionne
> correctement. Pour que RLS apporte une vraie défense en profondeur, il
> faudrait (a) exécuter `ALTER TABLE ... FORCE ROW LEVEL SECURITY` sur chaque
> table concernée, et (b) connecter l'application via un rôle Postgres dédié,
> non-owner, sans l'attribut `BYPASSRLS`. Aucune des deux conditions n'est
> réunie actuellement.

## Étape 2 : L'API Backend (Render)
Maintenant que la base est prête, nous allons déployer le serveur NestJS. Grâce au fichier `render.yaml` que nous avons créé, c'est presque magique.

1. Créez un compte sur [Render.com](https://render.com).
2. Dans le tableau de bord, cliquez sur le bouton **New +** puis sélectionnez **Blueprint**.
3. Connectez votre compte GitHub et sélectionnez le dépôt `Djelis`.
4. Render va détecter automatiquement le fichier `render.yaml`.
5. Remplissez les informations demandées si nécessaire (il va créer un service Web). 
6. Allez dans l'onglet **Environment** du service Web sur Render et ajoutez les variables suivantes :
   - `DATABASE_URL` : Collez l'URL Supabase récupérée à l'Étape 1.
   - `DIRECT_URL` : Même URL que `DATABASE_URL` (utile pour Prisma).
   - `JWT_SECRET` : Générez un mot de passe très long et complexe (ex: `DjeliSecr3t2026!LongEtComplexe`).
7. Cliquez sur **Deploy**.
8. Une fois terminé, copiez l'URL de votre API fournie par Render (ex: `https://djelis-backend.onrender.com`).

## Étape 3 : L'Application Web (Vercel)
Enfin, nous connectons l'interface Web au nouveau serveur sécurisé.

1. Allez sur votre tableau de bord [Vercel](https://vercel.com) et sélectionnez le projet `Djelis`.
2. Allez dans l'onglet **Settings > Environment Variables**.
3. Ajoutez ou modifiez la variable suivante :
   - **Nom** : `NEXT_PUBLIC_API_URL`
   - **Valeur** : Collez l'URL de l'API Render (récupérée à l'Étape 2). Ne mettez pas de `/` à la fin.
4. Ajoutez la variable pour les webhooks Wave (si applicable) :
   - **Nom** : `WAVE_WEBHOOK_SECRET`
   - **Valeur** : Le secret fourni par votre compte marchand Wave.
5. Allez dans l'onglet **Deployments**, cliquez sur les trois petits points du dernier déploiement, et sélectionnez **Redeploy**.
   *👉 C'est obligatoire pour que Next.js intègre la nouvelle URL de l'API.*

---
🎉 **Félicitations !**
Votre plateforme est désormais en ligne, avec une base de données impénétrable, une API robuste, une interface web rapide, et des pipelines CI/CD qui surveilleront chaque future ligne de code.
