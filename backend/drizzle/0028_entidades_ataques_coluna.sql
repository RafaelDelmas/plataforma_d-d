ALTER TABLE "adventure_entities" ADD COLUMN "attacks" jsonb;
-- Converte o antigo campo único "attack" em uma lista com um ataque.
UPDATE "adventure_entities"
SET "attacks" = CASE
  WHEN "attack" IS NOT NULL AND btrim("attack") <> '' THEN jsonb_build_array("attack")
  ELSE '[]'::jsonb
END
WHERE "attacks" IS NULL;
ALTER TABLE "adventure_entities" ALTER COLUMN "attacks" SET NOT NULL;
