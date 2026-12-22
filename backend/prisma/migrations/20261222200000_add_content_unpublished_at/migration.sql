-- Fin de diffusion facultative. Les fiches existantes restent sans date de fin.
ALTER TABLE "contents" ADD COLUMN IF NOT EXISTS "unpublishedAt" TIMESTAMP(3);
