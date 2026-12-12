-- Favoritos: marca mapas e aventuras para fixá-los no topo da biblioteca.
ALTER TABLE "personal_maps" ADD COLUMN "favorite" boolean DEFAULT false NOT NULL;
ALTER TABLE "adventures" ADD COLUMN "favorite" boolean DEFAULT false NOT NULL;
