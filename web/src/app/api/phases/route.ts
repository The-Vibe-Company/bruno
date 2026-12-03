import * as C from "@/api/contrat";
import { ajouterPhase } from "@/api/planning";
import { route } from "@/api/route-outils";

export const POST = route(C.PoserPhase, ({ ctx, entree }) => ajouterPhase(ctx, entree));
