CREATE TABLE "adventure_catalog_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"adventure_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"category" varchar(40) NOT NULL,
	"description" varchar(2000) DEFAULT '' NOT NULL,
	"damage" varchar(120) DEFAULT '' NOT NULL,
	"defense" integer DEFAULT 0 NOT NULL,
	"value" varchar(80) DEFAULT '' NOT NULL,
	"icon" varchar(12) DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "adventure_catalog_items" ADD CONSTRAINT "adventure_catalog_items_adventure_id_adventures_id_fk" FOREIGN KEY ("adventure_id") REFERENCES "public"."adventures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "adventure_catalog_items_adventure_idx" ON "adventure_catalog_items" USING btree ("adventure_id");