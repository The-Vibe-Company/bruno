import { viderLesCochees } from "@/api/perso";
import { route } from "@/api/route-outils";

/** Le ménage : tout ce que j'ai coché s'en va. */
export const DELETE = route(undefined, ({ ctx }) => viderLesCochees(ctx));
