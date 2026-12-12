-- Perícias personalizadas criadas pelo administrador, visíveis a todos os jogadores.
CREATE TABLE "character_skills" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "skill_key" varchar(60) NOT NULL,
  "name" varchar(120) NOT NULL,
  "ability" varchar(12) NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "character_skills_skill_key_unique" UNIQUE("skill_key")
);
