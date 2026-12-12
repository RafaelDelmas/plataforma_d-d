ALTER TABLE "map_elements" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "session_maps" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "map_elements" CASCADE;--> statement-breakpoint
DROP TABLE "session_maps" CASCADE;--> statement-breakpoint
ALTER TABLE "personal_maps" ALTER COLUMN "file_path" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "personal_maps" ALTER COLUMN "file_size" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "game_sessions" ADD COLUMN "adventure_id" uuid;--> statement-breakpoint
ALTER TABLE "game_sessions" ADD COLUMN "combat_map" jsonb;--> statement-breakpoint
ALTER TABLE "game_sessions" ADD CONSTRAINT "game_sessions_adventure_id_adventures_id_fk" FOREIGN KEY ("adventure_id") REFERENCES "public"."adventures"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "game_sessions_adventure_idx" ON "game_sessions" USING btree ("adventure_id");