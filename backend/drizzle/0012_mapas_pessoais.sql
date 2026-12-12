CREATE TABLE "personal_maps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"folder_id" uuid,
	"name" varchar(120) NOT NULL,
	"width" integer DEFAULT 12 NOT NULL,
	"height" integer DEFAULT 8 NOT NULL,
	"elements" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "personal_map_folders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "adventure_items" ADD COLUMN "image_local_path" text;--> statement-breakpoint
ALTER TABLE "personal_maps" ADD CONSTRAINT "personal_maps_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_maps" ADD CONSTRAINT "personal_maps_folder_id_personal_map_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."personal_map_folders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_map_folders" ADD CONSTRAINT "personal_map_folders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "personal_maps_user_idx" ON "personal_maps" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "personal_maps_folder_idx" ON "personal_maps" USING btree ("folder_id");--> statement-breakpoint
CREATE INDEX "personal_map_folders_user_idx" ON "personal_map_folders" USING btree ("user_id");