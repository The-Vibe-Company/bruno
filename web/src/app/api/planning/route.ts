import * as C from "@/api/contrat";
import { lister } from "@/api/planning";
import { route } from "@/api/route-outils";

/** Les Projets du Planning ; `termines=1` ajoute les Projets désactivés. */
export const GET = route(C.FiltrePlanning, ({ ctx, entree }) => lister(ctx, { termines: entree.termines === "1" }));
