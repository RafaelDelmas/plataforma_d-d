CREATE TABLE "map_elements" (
	"id" uuid PRIMARY KEY NOT NULL,
	"map_id" uuid NOT NULL,
	"name" varchar(80) NOT NULL,
	"icon" varchar(20) NOT NULL,
	"pos_x" integer NOT NULL,
	"pos_y" integer NOT NULL,
	"hp_current" integer,
	"hp_maximum" integer,
	"loot" text,
	"attacks" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session_maps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"width" integer DEFAULT 12 NOT NULL,
	"height" integer DEFAULT 8 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_maps_session_id_unique" UNIQUE("session_id")
);
--> statement-breakpoint
ALTER TABLE "map_elements" ADD CONSTRAINT "map_elements_map_id_session_maps_id_fk" FOREIGN KEY ("map_id") REFERENCES "public"."session_maps"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_maps" ADD CONSTRAINT "session_maps_session_id_game_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."game_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "map_elements_map_idx" ON "map_elements" USING btree ("map_id");