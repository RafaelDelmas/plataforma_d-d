-- Substitui o JSONB "elements" por armazenamento em arquivo JSON em disco.
-- O banco passa a guardar apenas metadados (caminho, tamanho, versão, contagem).
ALTER TABLE "personal_maps" DROP COLUMN "elements";
ALTER TABLE "personal_maps" ADD COLUMN "file_path" text NOT NULL DEFAULT '';
ALTER TABLE "personal_maps" ADD COLUMN "file_size" integer NOT NULL DEFAULT 0;
ALTER TABLE "personal_maps" ADD COLUMN "version" integer NOT NULL DEFAULT 1;
ALTER TABLE "personal_maps" ADD COLUMN "element_count" integer NOT NULL DEFAULT 0;
