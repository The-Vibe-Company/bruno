import * as C from "@/api/contrat";
import { modifierJalon, supprimerJalon } from "@/api/planning";
import { route } from "@/api/route-outils";

export const PUT = route(C.ModifierJalon, ({ ctx, params, entree }) => modifierJalon(ctx, params.id, entree));
export const DELETE = route(undefined, ({ ctx, params }) => supprimerJalon(ctx, params.id));
