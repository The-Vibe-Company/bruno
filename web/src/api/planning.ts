/**
 * Le Planning : les Projets de l'entreprise semaine par semaine, avec leurs Phases et leurs
 * Jalons. Un Projet du Planning est un Projet de Bruno (`affectation`, genre `projet`) : on ne
 * crée rien à part, on lui ajoute des dates. Comme partout dans Bruno, tout Membre voit tout
 * et modifie tout.
 *
 * Les jours reçus sont ramenés au lundi de leur semaine : le Planning ne connaît que des semaines.
 */
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { affectation, jalon, phase } from "@/db/schema";
import { lundiDe } from "@/planning/semaines";
import { ErreurApi, introuvable } from "./erreurs";

type Ctx = { spaceId: string };
export type TypeJalon = "livrable" | "facturation" | "comite";
export type Phase = { id: string; projetId: string; nom: string; debut: string; fin: string };
export type Jalon = { id: string; projetId: string; nom: string; type: TypeJalon; semaine: string };
export type ProjetPlanning = {
  id: string; nom: string; couleur: string; actif: boolean; auPlanning: boolean;
  phases: Phase[]; jalons: Jalon[];
  etendue: { debut: string; fin: string } | null;
};

/** De la première à la dernière semaine du Projet, Phases et Jalons confondus. */
export function etendue(p: { phases: Pick<Phase, "debut" | "fin">[]; jalons: Pick<Jalon, "semaine">[] }) {
  const debuts = [...p.phases.map((x) => x.debut), ...p.jalons.map((j) => j.semaine)];
  const fins = [...p.phases.map((x) => x.fin), ...p.jalons.map((j) => j.semaine)];
  if (!debuts.length) return null;
  // Des dates ISO : l'ordre des chaînes est celui du calendrier.
  return { debut: debuts.reduce((a, b) => (a < b ? a : b)), fin: fins.reduce((a, b) => (a > b ? a : b)) };
}

const colonnesProjet = { id: affectation.id, nom: affectation.nom, couleur: affectation.couleur, actif: affectation.actif, auPlanning: affectation.auPlanning };
const colonnesPhase = { id: phase.id, projetId: phase.projetId, nom: phase.nom, debut: phase.debut, fin: phase.fin };
const colonnesJalon = { id: jalon.id, projetId: jalon.projetId, nom: jalon.nom, type: jalon.type, semaine: jalon.semaine };

/**
 * Les Projets du Planning, du plus tôt au plus tard ; ceux qui n'ont pas encore de dates à la fin.
 * Un Projet désactivé est un Projet terminé : il n'apparaît qu'avec `termines`. Un Projet masqué
 * n'apparaît qu'avec `masques`.
 */
export async function lister(ctx: Ctx, { termines = false, masques = false }: { termines?: boolean; masques?: boolean } = {}): Promise<ProjetPlanning[]> {
  const projets = await db.select(colonnesProjet)
    .from(affectation)
    .where(and(
      eq(affectation.spaceId, ctx.spaceId), eq(affectation.genre, "projet"),
      termines ? undefined : eq(affectation.actif, true),
      masques ? undefined : eq(affectation.auPlanning, true),
    ))
    .orderBy(asc(affectation.createdAt));
  if (!projets.length) return [];
  const ids = projets.map((p) => p.id);
  const [phases, jalons] = await Promise.all([
    db.select(colonnesPhase).from(phase).where(inArray(phase.projetId, ids)).orderBy(asc(phase.debut), asc(phase.fin), asc(phase.createdAt)),
    db.select(colonnesJalon).from(jalon).where(inArray(jalon.projetId, ids)).orderBy(asc(jalon.semaine), asc(jalon.type), asc(jalon.createdAt)),
  ]);
  return projets
    .map((p) => {
      const ph = phases.filter((x) => x.projetId === p.id);
      const ja = jalons.filter((x) => x.projetId === p.id);
      return { ...p, phases: ph, jalons: ja, etendue: etendue({ phases: ph, jalons: ja }) };
    })
    .sort((a, b) => {
      if (!a.etendue || !b.etendue) return a.etendue ? -1 : b.etendue ? 1 : 0;
      return a.etendue.debut.localeCompare(b.etendue.debut);
    });
}

/** Un Projet du Planning, actif ou non. */
export async function lire(ctx: Ctx, projetId: string): Promise<ProjetPlanning> {
  const [p] = await db.select(colonnesProjet)
    .from(affectation)
    .where(and(eq(affectation.id, projetId), eq(affectation.spaceId, ctx.spaceId), eq(affectation.genre, "projet")));
  if (!p) throw introuvable("Projet");
  const [phases, jalons] = await Promise.all([
    db.select(colonnesPhase).from(phase).where(eq(phase.projetId, p.id)).orderBy(asc(phase.debut), asc(phase.fin), asc(phase.createdAt)),
    db.select(colonnesJalon).from(jalon).where(eq(jalon.projetId, p.id)).orderBy(asc(jalon.semaine), asc(jalon.type), asc(jalon.createdAt)),
  ]);
  return { ...p, phases, jalons, etendue: etendue({ phases, jalons }) };
}

/** Combien de Projets sont masqués du Planning — l'écran le dit, pour qu'on sache où les retrouver. */
export async function compterMasques(ctx: Ctx, { termines = false }: { termines?: boolean } = {}): Promise<number> {
  const lignes = await db.select({ id: affectation.id }).from(affectation).where(and(
    eq(affectation.spaceId, ctx.spaceId), eq(affectation.genre, "projet"), eq(affectation.auPlanning, false),
    termines ? undefined : eq(affectation.actif, true),
  ));
  return lignes.length;
}

/** Masquer un Projet du Planning, ou l'y remettre. Rien d'autre ne change : ni le bandeau, ni ses dates. */
export async function montrer(ctx: Ctx, projetId: string, auPlanning: boolean): Promise<ProjetPlanning> {
  await lire(ctx, projetId);
  await db.update(affectation).set({ auPlanning }).where(eq(affectation.id, projetId));
  return lire(ctx, projetId);
}

/** La période ramenée à des lundis ; refusée si elle finit avant de commencer. */
function semaines(debut: string, fin: string) {
  const d = lundiDe(debut);
  const f = lundiDe(fin);
  if (f < d) throw new ErreurApi("requete_invalide", 422, "La fin est avant le début.");
  return { debut: d, fin: f };
}

/* ------------------------------------------------------------------ Phases */

export async function ajouterPhase(ctx: Ctx, e: { projetId: string; nom: string; debut: string; fin: string }) {
  await lire(ctx, e.projetId); // le Projet existe, dans cet Espace
  await db.insert(phase).values({ spaceId: ctx.spaceId, projetId: e.projetId, nom: e.nom, ...semaines(e.debut, e.fin) });
  return lire(ctx, e.projetId);
}

async function phaseDuMembre(ctx: Ctx, id: string) {
  const [ph] = await db.select({ projetId: phase.projetId }).from(phase).where(and(eq(phase.id, id), eq(phase.spaceId, ctx.spaceId)));
  if (!ph) throw introuvable("Phase");
  return ph;
}

export async function modifierPhase(ctx: Ctx, id: string, e: { nom: string; debut: string; fin: string }) {
  const { projetId } = await phaseDuMembre(ctx, id);
  await db.update(phase).set({ nom: e.nom, ...semaines(e.debut, e.fin) }).where(eq(phase.id, id));
  return lire(ctx, projetId);
}

export async function supprimerPhase(ctx: Ctx, id: string) {
  const { projetId } = await phaseDuMembre(ctx, id);
  await db.delete(phase).where(eq(phase.id, id));
  return lire(ctx, projetId);
}

/* ------------------------------------------------------------------ Jalons */

export async function ajouterJalon(ctx: Ctx, e: { projetId: string; nom: string; type: TypeJalon; semaine: string }) {
  await lire(ctx, e.projetId);
  await db.insert(jalon).values({ spaceId: ctx.spaceId, projetId: e.projetId, nom: e.nom, type: e.type, semaine: lundiDe(e.semaine) });
  return lire(ctx, e.projetId);
}

async function jalonDuMembre(ctx: Ctx, id: string) {
  const [j] = await db.select({ projetId: jalon.projetId }).from(jalon).where(and(eq(jalon.id, id), eq(jalon.spaceId, ctx.spaceId)));
  if (!j) throw introuvable("Jalon");
  return j;
}

export async function modifierJalon(ctx: Ctx, id: string, e: { nom: string; type: TypeJalon; semaine: string }) {
  const { projetId } = await jalonDuMembre(ctx, id);
  await db.update(jalon).set({ nom: e.nom, type: e.type, semaine: lundiDe(e.semaine) }).where(eq(jalon.id, id));
  return lire(ctx, projetId);
}

export async function supprimerJalon(ctx: Ctx, id: string) {
  const { projetId } = await jalonDuMembre(ctx, id);
  await db.delete(jalon).where(eq(jalon.id, id));
  return lire(ctx, projetId);
}
