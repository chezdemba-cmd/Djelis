import { Logger } from "@nestjs/common";
import type Redis from "ioredis";
import type { ThrottlerStorage } from "@nestjs/throttler";

// `ThrottlerStorageRecord` n'est pas ré-exporté par l'index du package (v6).
interface ThrottlerStorageRecord {
  totalHits: number;
  timeToExpire: number;
  isBlocked: boolean;
  timeToBlockExpire: number;
}

const msToSec = (ms: number) => Math.max(0, Math.ceil(ms / 1000));

interface LocalCounter {
  hits: number;
  expiresAt: number;
  blockedUntil: number;
}

/**
 * Stockage Redis pour `@nestjs/throttler` v6 — partagé entre toutes les
 * instances serverless (Vercel). Utilisé uniquement si `REDIS_URL` est défini ;
 * sinon le throttler garde son stockage mémoire par défaut.
 *
 * Implémentation volontairement dépendante d'`ioredis` seulement (pas de
 * package tiers) pour éviter les conflits de peer-deps.
 */
export class RedisThrottlerStorage implements ThrottlerStorage {
  private readonly logger = new Logger(RedisThrottlerStorage.name);

  private readonly counters = new Map<string, LocalCounter>();
  private nextCleanup = 0;
  private nextWarning = 0;

  constructor(
    private readonly redis: Redis,
    private readonly maxCounters = 10_000
  ) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string
  ): Promise<ThrottlerStorageRecord> {
    try {
      return await this.incrementInRedis(
        key,
        ttl,
        limit,
        blockDuration,
        throttlerName
      );
    } catch {
      const now = Date.now();
      if (now >= this.nextWarning) {
        this.nextWarning = now + 60_000;
        this.logger.warn("Redis indisponible, limitation locale par instance.");
      }
      return this.incrementLocally(
        `${throttlerName}:${key}`,
        ttl,
        limit,
        blockDuration,
        now
      );
    }
  }

  private incrementLocally(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    now: number
  ): ThrottlerStorageRecord {
    if (now >= this.nextCleanup) {
      this.nextCleanup = now + 1000;
      for (const [id, entry] of this.counters) {
        if (entry.expiresAt <= now && entry.blockedUntil <= now) {
          this.counters.delete(id);
        }
      }
    }

    let counter = this.counters.get(key);
    if (!counter) {
      // Ne pas évincer un blocage actif sous pression mémoire.
      if (this.counters.size >= this.maxCounters) {
        return {
          totalHits: limit + 1,
          timeToExpire: 1,
          isBlocked: true,
          timeToBlockExpire: 1,
        };
      }
      counter = { hits: 0, expiresAt: now + ttl, blockedUntil: 0 };
      this.counters.set(key, counter);
    }
    if (counter.blockedUntil <= now) {
      if (counter.expiresAt <= now) {
        counter.hits = 0;
        counter.expiresAt = now + ttl;
      }
      if (++counter.hits > limit) {
        counter.blockedUntil =
          blockDuration > 0 ? now + blockDuration : counter.expiresAt;
      }
    }
    return {
      totalHits: counter.hits,
      timeToExpire: msToSec(counter.expiresAt - now),
      isBlocked: counter.blockedUntil > now,
      timeToBlockExpire: msToSec(counter.blockedUntil - now),
    };
  }

  private async incrementInRedis(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string
  ): Promise<ThrottlerStorageRecord> {
    const hitKey = `throttle:${throttlerName}:${key}`;
    const blockKey = `${hitKey}:blocked`;

    // Déjà bloqué : on ne compte pas ce hit.
    const blockedPttl = await this.redis.pttl(blockKey);
    if (blockedPttl > 0) {
      const hitPttl = await this.redis.pttl(hitKey);
      return {
        totalHits: limit + 1,
        timeToExpire: msToSec(hitPttl > 0 ? hitPttl : ttl),
        isBlocked: true,
        timeToBlockExpire: msToSec(blockedPttl),
      };
    }

    const totalHits = await this.redis.incr(hitKey);
    // Réparer aussi une expiration manquée lors d'une coupure après INCR.
    let hitPttl = await this.redis.pttl(hitKey);
    if (hitPttl === -1) {
      await this.redis.pexpire(hitKey, ttl);
      hitPttl = ttl;
    }
    const timeToExpire = msToSec(hitPttl > 0 ? hitPttl : ttl);

    const isBlocked = totalHits > limit;
    let timeToBlockExpire = 0;
    if (isBlocked) {
      if (blockDuration > 0) {
        await this.redis.set(blockKey, "1", "PX", blockDuration, "NX");
        timeToBlockExpire = msToSec(blockDuration);
      } else {
        timeToBlockExpire = timeToExpire;
      }
    }

    return { totalHits, timeToExpire, isBlocked, timeToBlockExpire };
  }
}
