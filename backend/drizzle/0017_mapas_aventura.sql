CREATE TABLE "adventure_map_folders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"adventure_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "adventure_maps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"adventure_id" uuid NOT NULL,
	"folder_id" uuid,
	"name" varchar(120) NOT NULL,
	"width" integer DEFAULT 12 NOT NULL,
	"height" integer DEFAULT 8 NOT NULL,
	"file_path" text NOT NULL,
	"file_size" integer NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"element_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "adventure_map_folders" ADD CONSTRAINT "adventure_map_folders_adventure_id_adventures_id_fk" FOREIGN KEY ("adventure_id") REFERENCES "public"."adventures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adventure_maps" ADD CONSTRAINT "adventure_maps_adventure_id_adventures_id_fk" FOREIGN KEY ("adventure_id") REFERENCES "public"."adventures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adventure_maps" ADD CONSTRAINT "adventure_maps_folder_id_adventure_map_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."adventure_map_folders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "adventure_map_folders_adventure_idx" ON "adventure_map_folders" USING btree ("adventure_id");--> statement-breakpoint
CREATE INDEX "adventure_maps_adventure_idx" ON "adventure_maps" USING btree ("adventure_id");--> statement-breakpoint
CREATE INDEX "adventure_maps_folder_idx" ON "adventure_maps" USING btree ("folder_id");
