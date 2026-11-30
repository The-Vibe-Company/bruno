import * as C from "@/api/contrat";
import { lister, poser } from "@/api/perso";
import { route } from "@/api/route-outils";

/** Mon Perso — jamais celui d'un autre : la route ne prend pas de Membre, elle lit qui parle. */
export const GET = route(undefined, ({ ctx }) => lister(ctx));
export const POST = route(C.PoserPerso, ({ ctx, entree }) => poser(ctx, entree));
