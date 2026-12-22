# Redis — rate-limiting & cache partagés

> **État : câblé, inactif par défaut.** Le code lit `REDIS_URL` :
> - **absent** → `ThrottlerModule` et `CacheModule` restent en mémoire
>   (comportement historique, OK à faible trafic) ;
> - **défini** → rate-limiting via `RedisThrottlerStorage`
>   (`src/common/redis-throttler.storage.ts`, dépend d'`ioredis` seulement) et
>   cache via `@keyv/redis`.
>
> Reste à faire : créer l'instance managée (Upstash), poser `REDIS_URL` sur le
> projet Vercel, puis vérifier (voir § Vérification en bas).

## Pourquoi

Aujourd'hui `ThrottlerModule` et `CacheModule` sont **en mémoire**. Sur Vercel
(plusieurs instances serverless, cold starts fréquents) :

- le rate-limiting est réinitialisé à chaque instance → protection faible ;
- le cache `catalog_home_feed` n'est pas partagé, et son invalidation après une
  action admin ne se propage pas aux autres instances (TTL 5 min compense en
  partie).

À faible trafic (lancement / MVP) ce n'est pas bloquant. À faire dès qu'il y a
du volume réel ou des abus.

## Instance Redis

Créer un Redis managé (ex. **Upstash**, offre gratuite, compatible Vercel) et
définir sur le projet backend :

```
REDIS_URL=rediss://default:xxxxx@xxxx.upstash.io:6379
```

## Limitation des requêtes

Les quotas s'appliquent par route et par visiteur (`src/common/throttle-tracker.ts`). La clé est l'adresse du client, lue dans `X-Forwarded-For` uniquement si la requête vient d'un proxy du réseau privé (Traefik). Les appels authentifiés, ainsi que le renouvellement et la déconnexion relayés par le serveur Next, sont comptés par compte d'après un jeton vérifié. La connexion, l'inscription et les codes restent comptés par adresse. Les adresses IPv6 sont regroupées par /64. Le port de l'API ne doit être joignable que par Traefik.

`app.module.ts` utilise `RedisThrottlerStorage` avec ioredis lorsque `REDIS_URL` est définie. Le délai maximal par commande est de 1,5 seconde. Les commandes émises hors connexion ne sont pas mises en attente.

Si une commande échoue, chaque processus applique les mêmes quotas dans une table locale limitée à 10 000 clés. Les clés expirées sont purgées à la demande, au plus une fois par seconde. À saturation, une nouvelle clé reçoit HTTP 429 avec un délai de réessai d’une seconde. Les blocages actifs restent en place.

Surveiller le message « Redis indisponible, limitation locale par instance. » Il est émis au maximum une fois par minute et par processus. La requête suivante tente de nouveau Redis. Les compteurs de secours ne sont ni partagés entre instances ni transférés à Redis lors de la reprise.

## Cache (`@nestjs/cache-manager` v3 + `cache-manager` v7, API Keyv)

```bash
npm i @keyv/redis keyv
```

```ts
import { createKeyv } from "@keyv/redis";

CacheModule.registerAsync({
  isGlobal: true,
  useFactory: () => ({
    stores: process.env.REDIS_URL ? [createKeyv(process.env.REDIS_URL)] : [],
  }),
}),
```

> ⚠️ `cache-manager-redis-store` présent dans `package.json` est pour l'ancienne
> API (cache-manager v5) et **ne fonctionne pas** avec la v7 installée. À
> remplacer par `@keyv/redis` lors de cette migration.

## Vérification

- `throttler` : dépasser la limite depuis 2 requêtes quasi simultanées et
  confirmer le `429` cohérent.
- `cache` : modifier un contenu dans l'admin, vérifier que `/catalog/home`
  reflète le changement immédiatement sur toutes les instances.
