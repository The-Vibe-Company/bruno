import * as C from "@/api/contrat";
import { modifier, supprimer } from "@/api/perso";
import { route } from "@/api/route-outils";

/** La reformuler, la cocher, la décocher. */
export const PATCH = route(C.ModifierPerso, ({ ctx, params, entree }) => modifier(ctx, params.id, entree));
export const DELETE = route(undefined, ({ ctx, params }) => supprimer(ctx, params.id));
