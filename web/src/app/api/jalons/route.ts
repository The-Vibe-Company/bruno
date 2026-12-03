import * as C from "@/api/contrat";
import { ajouterJalon } from "@/api/planning";
import { route } from "@/api/route-outils";

export const POST = route(C.PoserJalon, ({ ctx, entree }) => ajouterJalon(ctx, entree));
