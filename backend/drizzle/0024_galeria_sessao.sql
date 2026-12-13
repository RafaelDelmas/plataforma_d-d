CREATE TABLE "session_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"caption" varchar(200) DEFAULT '' NOT NULL,
	"image_s3_key" text,
	"image_local_path" text,
	"image_mime" varchar(60) NOT NULL,
	"image_size" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "game_sessions" ADD COLUMN "projection" jsonb;--> statement-breakpoint
ALTER TABLE "session_images" ADD CONSTRAINT "session_images_session_id_game_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."game_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "session_images_session_idx" ON "session_images" USING btree ("session_id","created_at");