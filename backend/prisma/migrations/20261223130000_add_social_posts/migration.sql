-- Publications automatiques sur Facebook et TikTok : une ligne par titre et par réseau.
CREATE TYPE "SocialNetwork" AS ENUM ('FACEBOOK', 'TIKTOK');
CREATE TYPE "SocialPostStatus" AS ENUM ('PENDING', 'SENT', 'RETRY', 'FAILED', 'SKIPPED');

CREATE TABLE "social_posts" (
    "id" UUID NOT NULL,
    "contentId" UUID NOT NULL,
    "network" "SocialNetwork" NOT NULL,
    "status" "SocialPostStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "externalId" TEXT,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "social_posts_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "social_posts_contentId_network_key" ON "social_posts"("contentId", "network");
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_contentId_fkey"
    FOREIGN KEY ("contentId") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Les titres déjà présents ne sont pas publiés rétroactivement.
INSERT INTO "social_posts" ("id", "contentId", "network", "status")
SELECT gen_random_uuid(), c."id", n."network", 'SKIPPED'
FROM "contents" c CROSS JOIN (SELECT unnest(enum_range(NULL::"SocialNetwork")) AS "network") n;
