CREATE TABLE "perso" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"space_id" uuid NOT NULL,
	"membre_id" uuid NOT NULL,
	"texte" text NOT NULL,
	"fait_le" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "perso_texte_non_vide" CHECK (length(btrim("perso"."texte")) > 0)
);
--> statement-breakpoint
ALTER TABLE "perso" ADD CONSTRAINT "perso_space_id_space_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."space"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "perso" ADD CONSTRAINT "perso_membre_id_membre_id_fk" FOREIGN KEY ("membre_id") REFERENCES "public"."membre"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "perso_membre" ON "perso" USING btree ("membre_id","created_at");