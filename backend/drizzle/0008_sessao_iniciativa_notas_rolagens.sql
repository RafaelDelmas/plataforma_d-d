CREATE TABLE "session_rolls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"faces" integer NOT NULL,
	"modifier" integer DEFAULT 0 NOT NULL,
	"result" integer NOT NULL,
	"total" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "game_sessions" ADD COLUMN "initiative" jsonb;--> statement-breakpoint
ALTER TABLE "game_sessions" ADD COLUMN "table_notes" text;--> statement-breakpoint
ALTER TABLE "session_rolls" ADD CONSTRAINT "session_rolls_session_id_game_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."game_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_rolls" ADD CONSTRAINT "session_rolls_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "session_rolls_session_idx" ON "session_rolls" USING btree ("session_id","created_at");