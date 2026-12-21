-- Unpublish only the two existing demo records. Keep files, episodes and history.
UPDATE "contents"
SET "isActive" = FALSE, "updatedAt" = CURRENT_TIMESTAMP
WHERE "isActive" = TRUE
  AND "type" = 'AUDIO'
  AND COALESCE("trailerCfId", '') = '' AND COALESCE("youtubeId", '') = ''
  AND (
    ("id" = '1fabf313-1c3b-4d14-b779-49b8b6590a1a' AND "slug" = 'diarabi-sidiki')
    OR ("id" = 'f617db52-cb85-4612-b699-892f100de4b9' AND "slug" = 'paroles-de-sages')
  );
