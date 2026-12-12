CREATE TABLE "custom_sprites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"image_s3_key" text,
	"image_local_path" text,
	"image_mime" varchar(60) NOT NULL,
	"image_size" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "custom_sprites" ADD CONSTRAINT "custom_sprites_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "custom_sprites_user_idx" ON "custom_sprites" USING btree ("user_id");
