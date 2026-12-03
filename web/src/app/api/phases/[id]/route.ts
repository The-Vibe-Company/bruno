import * as C from "@/api/contrat";
import { modifierPhase, supprimerPhase } from "@/api/planning";
import { route } from "@/api/route-outils";

export const PUT = route(C.ModifierPhase, ({ ctx, params, entree }) => modifierPhase(ctx, params.id, entree));
export const DELETE = route(undefined, ({ ctx, params }) => supprimerPhase(ctx, params.id));
