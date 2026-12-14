ALTER TABLE "character_sheets" ADD COLUMN "first_saved_at" timestamp with time zone;
-- Fichas já existentes contam como salvas (o prazo inicial de 5 minutos já passou para elas).
UPDATE "character_sheets" SET "first_saved_at" = "created_at" WHERE "first_saved_at" IS NULL;
