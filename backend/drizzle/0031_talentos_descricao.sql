-- Arquétipos, estilos de luta e vantagens passam a guardar nome + descrição.
-- Converte as listas antigas de textos em objetos sem perder os nomes.
CREATE FUNCTION pg_temp.ficha_talentos_objetos(conteudo jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  campo text;
  lista jsonb;
  convertida jsonb;
  resultado jsonb := conteudo;
BEGIN
  FOREACH campo IN ARRAY ARRAY['archetypes', 'fightingStyles', 'advantages'] LOOP
    lista := resultado->campo;
    IF lista IS NULL OR jsonb_typeof(lista) <> 'array' THEN
      CONTINUE;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(lista) AS item
      WHERE jsonb_typeof(item) = 'string'
    ) THEN
      CONTINUE;
    END IF;
    SELECT COALESCE(jsonb_agg(
      CASE
        WHEN jsonb_typeof(item) = 'string' THEN
          jsonb_build_object('name', btrim(item #>> '{}'), 'description', '')
        ELSE item
      END
      ORDER BY ordinalidade
    ), '[]'::jsonb)
    INTO convertida
    FROM jsonb_array_elements(lista) WITH ORDINALITY AS t(item, ordinalidade);
    resultado := jsonb_set(resultado, ARRAY[campo], convertida);
  END LOOP;
  RETURN resultado;
END;
$$;
--> statement-breakpoint
UPDATE "character_sheets"
SET "content" = pg_temp.ficha_talentos_objetos("content")
WHERE "content" ? 'archetypes' OR "content" ? 'fightingStyles' OR "content" ? 'advantages';
--> statement-breakpoint
UPDATE "character_sheets"
SET "pending_content" = pg_temp.ficha_talentos_objetos("pending_content")
WHERE "pending_content" IS NOT NULL
  AND ("pending_content" ? 'archetypes' OR "pending_content" ? 'fightingStyles' OR "pending_content" ? 'advantages');
--> statement-breakpoint
UPDATE "npc_sheets"
SET "content" = pg_temp.ficha_talentos_objetos("content")
WHERE "content" ? 'archetypes' OR "content" ? 'fightingStyles' OR "content" ? 'advantages';
--> statement-breakpoint
DROP FUNCTION pg_temp.ficha_talentos_objetos(jsonb);
