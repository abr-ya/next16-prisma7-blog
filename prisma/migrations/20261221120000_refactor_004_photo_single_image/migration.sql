-- refactor-004: collapse Photo to one image per row.
-- Order matters: add nullable column, refuse to lose data on an unexpected
-- shape, backfill from the single PhotoImage, tighten the constraint, then
-- drop the join table.

-- 1. nullable column
ALTER TABLE "Photo" ADD COLUMN "fileAssetId" TEXT;

-- 2. guard: multi-image photos need the research-006 split procedure first;
--    photos without an image cannot be given a file asset id automatically.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "PhotoImage" GROUP BY "photoId" HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Photo rows with more than one PhotoImage exist; apply the research-006 split procedure before this migration';
  END IF;

  IF EXISTS (
    SELECT 1 FROM "Photo" p
    WHERE NOT EXISTS (SELECT 1 FROM "PhotoImage" pi WHERE pi."photoId" = p."id")
  ) THEN
    RAISE EXCEPTION 'Photo rows without an image exist; resolve them before this migration';
  END IF;
END $$;

-- 3. backfill the one image per photo
UPDATE "Photo" p
SET "fileAssetId" = (
  SELECT pi."fileAssetId"
  FROM "PhotoImage" pi
  WHERE pi."photoId" = p."id"
  ORDER BY pi."sortOrder" ASC
  LIMIT 1
);

-- 4. enforce one image per photo
ALTER TABLE "Photo" ALTER COLUMN "fileAssetId" SET NOT NULL;

CREATE UNIQUE INDEX "Photo_fileAssetId_key" ON "Photo"("fileAssetId");

ALTER TABLE "Photo"
  ADD CONSTRAINT "Photo_fileAssetId_fkey"
  FOREIGN KEY ("fileAssetId") REFERENCES "FileAsset"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- 5. retire the join table
DROP TABLE "PhotoImage";
