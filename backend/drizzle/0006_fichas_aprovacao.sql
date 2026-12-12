ALTER TABLE "character_sheets" ADD COLUMN "pending_content" jsonb;--> statement-breakpoint
ALTER TABLE "character_sheets" ADD COLUMN "pending_at" timestamp with time zone;