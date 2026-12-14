CREATE TABLE "adventure_text_folders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"adventure_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "adventure_items" ADD COLUMN "folder_id" uuid;--> statement-breakpoint
ALTER TABLE "adventure_text_folders" ADD CONSTRAINT "adventure_text_folders_adventure_id_adventures_id_fk" FOREIGN KEY ("adventure_id") REFERENCES "public"."adventures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "adventure_text_folders_adventure_idx" ON "adventure_text_folders" USING btree ("adventure_id");--> statement-breakpoint
ALTER TABLE "adventure_items" ADD CONSTRAINT "adventure_items_folder_id_adventure_text_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."adventure_text_folders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "adventure_items_folder_idx" ON "adventure_items" USING btree ("folder_id");