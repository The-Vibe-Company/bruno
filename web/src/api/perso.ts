/**
 * Le Perso : la liste de ce qu'un Membre veut se rappeler, et que lui seul voit. C'est la seule
 * chose de Bruno qui échappe au « tout le monde voit tout » — d'où une règle unique, tenue ici
 * sans exception : **chaque requête filtre sur le Membre qui parle**. Une ligne d'un autre n'est
 * pas « interdite », elle est introuvable : on ne dit même pas qu'elle existe.
 */
import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
import type { z } from "zod";
import * as C from "./contrat";
import { db } from "@/db/client";
import { perso } from "@/db/schema";
import { introuvable, traduire } from "./erreurs";

type Ctx = { spaceId: string; membreId: string };
export type PersoLu = z.infer<typeof C.Perso>;

const colonnes = { id: perso.id, texte: perso.texte, faitLe: perso.faitLe, createdAt: perso.createdAt };

const lu = (l: { id: string; texte: string; faitLe: Date | null; createdAt: Date }): PersoLu =>
  ({ ...l, faitLe: l.faitLe?.toISOString() ?? null, createdAt: l.createdAt.toISOString() });

/** Le mien, et seulement le mien. */
const aMoi = (ctx: Ctx) => and(eq(perso.spaceId, ctx.spaceId), eq(perso.membreId, ctx.membreId));

/** Ce qui reste à faire, dans l'ordre où on l'a noté ; puis le coché, le plus récent d'abord. */
export async function lister(ctx: Ctx): Promise<PersoLu[]> {
  const lignes = await db.select(colonnes).from(perso).where(aMoi(ctx))
    .orderBy(sql`${perso.faitLe} is not null`, sql`${perso.faitLe} desc`, asc(perso.createdAt));
  return lignes.map(lu);
}

export async function poser(ctx: Ctx, entree: z.infer<typeof C.PoserPerso>): Promise<PersoLu> {
  return traduire(async () => {
    const [cree] = await db.insert(perso)
      .values({ spaceId: ctx.spaceId, membreId: ctx.membreId, texte: entree.texte })
      .returning(colonnes);
    return lu(cree);
  });
}

export async function modifier(ctx: Ctx, id: string, patch: z.infer<typeof C.ModifierPerso>): Promise<PersoLu> {
  return traduire(async () => {
    const valeurs: Partial<typeof perso.$inferInsert> = {};
    if (patch.texte !== undefined) valeurs.texte = patch.texte;
    if (patch.fait !== undefined) valeurs.faitLe = patch.fait ? new Date() : null;
    const [ligne] = Object.keys(valeurs).length > 0
      ? await db.update(perso).set(valeurs).where(and(eq(perso.id, id), aMoi(ctx))).returning(colonnes)
      : await db.select(colonnes).from(perso).where(and(eq(perso.id, id), aMoi(ctx)));
    if (!ligne) throw introuvable("Ligne");
    return lu(ligne);
  });
}

export async function supprimer(ctx: Ctx, id: string): Promise<void> {
  const supprimes = await db.delete(perso).where(and(eq(perso.id, id), aMoi(ctx))).returning({ id: perso.id });
  if (supprimes.length === 0) throw introuvable("Ligne");
}

/** Faire le ménage : tout ce qui est coché s'en va d'un coup. */
export async function viderLesCochees(ctx: Ctx): Promise<void> {
  await db.delete(perso).where(and(aMoi(ctx), isNotNull(perso.faitLe)));
}
