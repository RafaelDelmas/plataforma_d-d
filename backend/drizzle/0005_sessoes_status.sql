CREATE TYPE "public"."session_status" AS ENUM('scheduled', 'active', 'finished');--> statement-breakpoint
ALTER TABLE "game_sessions" ADD COLUMN "status" "session_status" DEFAULT 'scheduled' NOT NULL;--> statement-breakpoint
ALTER TABLE "game_sessions" ADD COLUMN "starts_at" timestamp with time zone;