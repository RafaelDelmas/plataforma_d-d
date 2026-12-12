CREATE TABLE "npc_relations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"npc_id" uuid NOT NULL,
	"related_npc_id" uuid NOT NULL,
	"kind" varchar(12) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "npc_relations_pair_unique" UNIQUE("npc_id","related_npc_id")
);
--> statement-breakpoint
ALTER TABLE "npc_relations" ADD CONSTRAINT "npc_relations_npc_id_npc_sheets_id_fk" FOREIGN KEY ("npc_id") REFERENCES "public"."npc_sheets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "npc_relations" ADD CONSTRAINT "npc_relations_related_npc_id_npc_sheets_id_fk" FOREIGN KEY ("related_npc_id") REFERENCES "public"."npc_sheets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "npc_relations_npc_idx" ON "npc_relations" USING btree ("npc_id");--> statement-breakpoint
CREATE INDEX "npc_relations_related_idx" ON "npc_relations" USING btree ("related_npc_id");