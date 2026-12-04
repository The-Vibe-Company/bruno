import * as C from "@/api/contrat";
import { montrer } from "@/api/planning";
import { route } from "@/api/route-outils";

/** Masquer un Projet du Planning (`auPlanning: false`), ou l'y remettre. */
export const PATCH = route(C.MontrerProjet, ({ ctx, params, entree }) => montrer(ctx, params.id, entree.auPlanning));
