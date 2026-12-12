CREATE TABLE "npc_sheets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"kind" varchar(12) DEFAULT 'npc' NOT NULL,
	"content" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "adventure_npcs" (
	"adventure_id" uuid NOT NULL,
	"npc_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "adventure_npcs_adventure_id_npc_id_pk" PRIMARY KEY("adventure_id","npc_id")
);
--> statement-breakpoint
ALTER TABLE "npc_sheets" ADD CONSTRAINT "npc_sheets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adventure_npcs" ADD CONSTRAINT "adventure_npcs_adventure_id_adventures_id_fk" FOREIGN KEY ("adventure_id") REFERENCES "public"."adventures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adventure_npcs" ADD CONSTRAINT "adventure_npcs_npc_id_npc_sheets_id_fk" FOREIGN KEY ("npc_id") REFERENCES "public"."npc_sheets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "npc_sheets_user_idx" ON "npc_sheets" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "adventure_npcs_adventure_idx" ON "adventure_npcs" USING btree ("adventure_id");--> statement-breakpoint
CREATE INDEX "adventure_npcs_npc_idx" ON "adventure_npcs" USING btree ("npc_id");