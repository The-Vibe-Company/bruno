CREATE TYPE "public"."type_jalon" AS ENUM('livrable', 'facturation', 'comite');--> statement-breakpoint
CREATE TABLE "jalon" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"space_id" uuid NOT NULL,
	"projet_id" uuid NOT NULL,
	"nom" text NOT NULL,
	"type" "type_jalon" NOT NULL,
	"semaine" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "phase" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"space_id" uuid NOT NULL,
	"projet_id" uuid NOT NULL,
	"nom" text NOT NULL,
	"debut" date NOT NULL,
	"fin" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "phase_periode" CHECK ("phase"."fin" >= "phase"."debut")
);
--> statement-breakpoint
ALTER TABLE "jalon" ADD CONSTRAINT "jalon_space_id_space_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."space"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jalon" ADD CONSTRAINT "jalon_projet_id_affectation_id_fk" FOREIGN KEY ("projet_id") REFERENCES "public"."affectation"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "phase" ADD CONSTRAINT "phase_space_id_space_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."space"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "phase" ADD CONSTRAINT "phase_projet_id_affectation_id_fk" FOREIGN KEY ("projet_id") REFERENCES "public"."affectation"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "jalon_projet" ON "jalon" USING btree ("projet_id");--> statement-breakpoint
CREATE INDEX "phase_projet" ON "phase" USING btree ("projet_id");