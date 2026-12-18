-- Defesas passam a ser valores manuais (CA, Fortitude, Reflexos e Vontade), sem cálculo automático.
-- Converte as fichas antigas (que guardavam base + extras) para o total que já era exibido.
CREATE FUNCTION pg_temp.ficha_defesas_diretas(conteudo jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  atributos jsonb := COALESCE(conteudo->'attributes', '{}'::jsonb);
  defesas jsonb := COALESCE(conteudo->'defenseExtras', '{}'::jsonb);
  nivel integer := COALESCE((conteudo->>'level')::integer, 1);
  base integer := COALESCE((defesas->>'base')::integer, 0);
  forca integer := COALESCE((atributos->>'strength')::integer, 10);
  destreza integer := COALESCE((atributos->>'dexterity')::integer, 10);
  constituicao integer := COALESCE((atributos->>'constitution')::integer, 10);
  inteligencia integer := COALESCE((atributos->>'intelligence')::integer, 10);
  sabedoria integer := COALESCE((atributos->>'wisdom')::integer, 10);
  carisma integer := COALESCE((atributos->>'charisma')::integer, 10);
  metade_nivel integer := floor(nivel::numeric / 2)::integer;
  mod_forca integer := floor((forca - 10)::numeric / 2)::integer;
  mod_destreza integer := floor((destreza - 10)::numeric / 2)::integer;
  mod_constituicao integer := floor((constituicao - 10)::numeric / 2)::integer;
  mod_inteligencia integer := floor((inteligencia - 10)::numeric / 2)::integer;
  mod_sabedoria integer := floor((sabedoria - 10)::numeric / 2)::integer;
  mod_carisma integer := floor((carisma - 10)::numeric / 2)::integer;
BEGIN
  IF NOT (defesas ? 'base') THEN
    RETURN conteudo;
  END IF;
  RETURN jsonb_set(conteudo, '{defenseExtras}', jsonb_build_object(
    'ac', base + GREATEST(mod_destreza, mod_inteligencia) + metade_nivel + COALESCE((defesas->>'ac')::integer, 0),
    'fortitude', base + GREATEST(mod_forca, mod_constituicao) + metade_nivel + COALESCE((defesas->>'fortitude')::integer, 0),
    'reflex', base + GREATEST(mod_destreza, mod_inteligencia) + metade_nivel + COALESCE((defesas->>'reflex')::integer, 0),
    'will', base + GREATEST(mod_sabedoria, mod_carisma) + metade_nivel + COALESCE((defesas->>'will')::integer, 0)
  ));
END;
$$;
--> statement-breakpoint
UPDATE "character_sheets"
SET "content" = pg_temp.ficha_defesas_diretas("content")
WHERE "content"->'defenseExtras' ? 'base';
--> statement-breakpoint
UPDATE "character_sheets"
SET "pending_content" = pg_temp.ficha_defesas_diretas("pending_content")
WHERE "pending_content" IS NOT NULL AND "pending_content"->'defenseExtras' ? 'base';
--> statement-breakpoint
UPDATE "npc_sheets"
SET "content" = pg_temp.ficha_defesas_diretas("content")
WHERE "content"->'defenseExtras' ? 'base';
--> statement-breakpoint
DROP FUNCTION pg_temp.ficha_defesas_diretas(jsonb);
