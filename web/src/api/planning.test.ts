import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { affectation, space } from "@/db/schema";
import { ErreurApi } from "./erreurs";
import { ajouterJalon, ajouterPhase, compterMasques, lire, lister, modifierJalon, montrer, modifierPhase, supprimerJalon, supprimerPhase } from "./planning";
import * as P from "./projets";

const spaceId = randomUUID(); const autreSpace = randomUUID();
const tours = randomUUID(); const ush = randomUUID(); const vide = randomUUID(); const client = randomUUID(); const fini = randomUUID();
const ctx = { spaceId };

beforeAll(async () => {
  await db.insert(space).values([{ id: spaceId, nom: "t" }, { id: autreSpace, nom: "autre" }]);
  await db.insert(affectation).values([
    { id: tours, spaceId, genre: "projet", nom: "BVH · Lot 2", couleur: "#BB87FC" },
    { id: ush, spaceId, genre: "projet", nom: "USH", couleur: "#F27313" },
    { id: vide, spaceId, genre: "projet", nom: "Sans dates", couleur: "#4EA7FC" },
    { id: fini, spaceId, genre: "projet", nom: "Fini", couleur: "#8A857B", actif: false },
    // Un Client n'est pas un Projet : il n'a rien à faire au Planning.
    { id: client, spaceId, genre: "affectation", nom: "MONKA", couleur: "#F27313" },
  ]);
});
afterAll(async () => { await db.delete(space).where(eq(space.id, spaceId)); await db.delete(space).where(eq(space.id, autreSpace)); });

describe("les Phases", () => {
  it("ramènent n'importe quel jour au lundi de sa semaine", async () => {
    const p = await ajouterPhase(ctx, { projetId: tours, nom: "J2 · Maquettes", debut: "2027-01-06", fin: "2027-04-30" });
    expect(p.phases.map((x) => [x.nom, x.debut, x.fin])).toEqual([["J2 · Maquettes", "2027-01-04", "2027-04-26"]]);
    expect(p.etendue).toEqual({ debut: "2027-01-04", fin: "2027-04-26" });
  });

  it("refusent une fin avant le début, même dans la même semaine retournée", async () => {
    await expect(ajouterPhase(ctx, { projetId: tours, nom: "à l'envers", debut: "2027-05-10", fin: "2027-04-01" })).rejects.toThrow(ErreurApi);
  });

  it("se modifient et se suppriment, et le Projet revient à jour", async () => {
    const { phases: [ph] } = await lire(ctx, tours);
    const modifie = await modifierPhase(ctx, ph.id, { nom: "J2 · Maquettes et charte", debut: "2027-01-04", fin: "2027-05-03" });
    expect(modifie.phases[0]).toMatchObject({ nom: "J2 · Maquettes et charte", fin: "2027-05-03" });
    const ajoute = await ajouterPhase(ctx, { projetId: tours, nom: "J1 · Cadrage", debut: "2027-01-04", fin: "2027-01-25" });
    expect(ajoute.phases.map((x) => x.nom)).toEqual(["J1 · Cadrage", "J2 · Maquettes et charte"]); // par début, puis par fin
    const apres = await supprimerPhase(ctx, ajoute.phases[0].id);
    expect(apres.phases.map((x) => x.nom)).toEqual(["J2 · Maquettes et charte"]);
  });

  it("ne se posent que sur un Projet de son Espace — pas sur un Client, pas chez les autres", async () => {
    await expect(ajouterPhase(ctx, { projetId: client, nom: "x", debut: "2027-01-04", fin: "2027-01-04" })).rejects.toThrow("Projet introuvable");
    await expect(ajouterPhase({ spaceId: autreSpace }, { projetId: tours, nom: "x", debut: "2027-01-04", fin: "2027-01-04" })).rejects.toThrow("Projet introuvable");
    const { phases: [ph] } = await lire(ctx, tours);
    await expect(supprimerPhase({ spaceId: autreSpace }, ph.id)).rejects.toThrow("Phase introuvable");
  });
});

describe("les Jalons", () => {
  it("s'ajoutent, se modifient et se suppriment, rangés par semaine", async () => {
    await ajouterJalon(ctx, { projetId: ush, nom: "Facturation 15 %", type: "facturation", semaine: "2027-01-29" });
    const p = await ajouterJalon(ctx, { projetId: ush, nom: "Lancement", type: "comite", semaine: "2027-01-04" });
    expect(p.jalons.map((j) => [j.nom, j.semaine])).toEqual([["Lancement", "2027-01-04"], ["Facturation 15 %", "2027-01-25"]]);
    // Un Projet sans Phase a quand même une étendue : celle de ses Jalons.
    expect(p.etendue).toEqual({ debut: "2027-01-04", fin: "2027-01-25" });
    const m = await modifierJalon(ctx, p.jalons[1].id, { nom: "Mise en ligne", type: "livrable", semaine: "2027-07-08" });
    expect(m.jalons[1]).toMatchObject({ nom: "Mise en ligne", type: "livrable", semaine: "2027-07-05" });
    expect((await supprimerJalon(ctx, m.jalons[0].id)).jalons.map((j) => j.nom)).toEqual(["Mise en ligne"]);
  });
});

describe("le Planning", () => {
  it("montre les Projets du plus tôt au plus tard, ceux sans dates à la fin, sans les Clients", async () => {
    const r = await lister(ctx);
    expect(r.map((p) => p.nom)).toEqual(["BVH · Lot 2", "USH", "Sans dates"]);
    expect(r.at(-1)!.etendue).toBeNull();
  });

  it("cache les Projets désactivés, sauf si on les demande", async () => {
    expect((await lister(ctx, { termines: true })).map((p) => p.nom)).toContain("Fini");
    await P.activer(ctx, ush, false);
    expect((await lister(ctx)).map((p) => p.nom)).not.toContain("USH");
  });

  it("masque un Projet sans rien lui retirer, et l'y remet", async () => {
    const m = await montrer(ctx, vide, false);
    expect(m.auPlanning).toBe(false);
    expect((await lister(ctx)).map((p) => p.nom)).not.toContain("Sans dates");
    expect(await compterMasques(ctx)).toBe(1);
    expect((await lister(ctx, { masques: true })).find((p) => p.nom === "Sans dates")?.auPlanning).toBe(false);
    // Masqué n'est pas terminé : le Projet reste actif, donc dans le bandeau.
    expect((await lire(ctx, vide)).actif).toBe(true);
    await montrer(ctx, vide, true);
    expect((await lister(ctx)).map((p) => p.nom)).toContain("Sans dates");
    expect(await compterMasques(ctx)).toBe(0);
  });

  it("ne masque qu'un Projet de son Espace", async () => {
    await expect(montrer({ spaceId: autreSpace }, vide, false)).rejects.toThrow("Projet introuvable");
    await expect(montrer(ctx, client, false)).rejects.toThrow("Projet introuvable");
  });

  it("perd les Phases et les Jalons d'un Projet supprimé", async () => {
    await P.supprimer(ctx, tours);
    await expect(lire(ctx, tours)).rejects.toThrow("Projet introuvable");
  });
});
