import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { membre, perso, space } from "@/db/schema";
import { lister, modifier, poser, supprimer, viderLesCochees } from "./perso";

/**
 * Le Perso. Une règle porte tout : ce que j'y note, personne d'autre ne le voit, ne le coche,
 * ne le retire — et personne ne sait même que ça existe.
 */
const spaceId = randomUUID();
let antoine = "";
let stan = "";
const moi = () => ({ spaceId, membreId: antoine });
const lui = () => ({ spaceId, membreId: stan });

beforeAll(async () => {
  await db.insert(space).values({ id: spaceId, nom: "Test Perso" });
  const [a] = await db.insert(membre).values({ spaceId, nom: "Antoine", email: `a-${spaceId}@test.co` }).returning({ id: membre.id });
  const [s] = await db.insert(membre).values({ spaceId, nom: "Stan", email: `s-${spaceId}@test.co` }).returning({ id: membre.id });
  antoine = a.id; stan = s.id;
});
afterAll(async () => { await db.delete(space).where(eq(space.id, spaceId)); });

describe("le Perso", () => {
  it("ne se lit que par son propriétaire", async () => {
    await poser(moi(), { texte: "Rappeler le garagiste" });
    await poser(lui(), { texte: "Acheter un cadeau à Antoine" });
    expect((await lister(moi())).map((l) => l.texte)).toEqual(["Rappeler le garagiste"]);
    expect((await lister(lui())).map((l) => l.texte)).toEqual(["Acheter un cadeau à Antoine"]);
  });

  it("ne se coche, ne se reformule ni ne se retire par un autre — elle lui est introuvable", async () => {
    const mienne = await poser(moi(), { texte: "Relire le bail" });
    await expect(modifier(lui(), mienne.id, { fait: true })).rejects.toThrow(/introuvable/);
    await expect(modifier(lui(), mienne.id, { texte: "Piraté" })).rejects.toThrow(/introuvable/);
    await expect(modifier(lui(), mienne.id, {})).rejects.toThrow(/introuvable/);
    await expect(supprimer(lui(), mienne.id)).rejects.toThrow(/introuvable/);
    const apres = (await lister(moi())).find((l) => l.id === mienne.id);
    expect(apres).toMatchObject({ texte: "Relire le bail", faitLe: null });
  });

  it("se coche et se décoche", async () => {
    const l = await poser(moi(), { texte: "Note de frais" });
    expect((await modifier(moi(), l.id, { fait: true })).faitLe).not.toBeNull();
    expect((await modifier(moi(), l.id, { fait: false })).faitLe).toBeNull();
  });

  it("range le coché après ce qui reste à faire", async () => {
    const a = await poser(moi(), { texte: "Premier" });
    await poser(moi(), { texte: "Second" });
    await modifier(moi(), a.id, { fait: true });
    const textes = (await lister(moi())).map((l) => l.texte);
    expect(textes.indexOf("Second")).toBeLessThan(textes.indexOf("Premier"));
  });

  it("fait le ménage du coché, sans toucher au reste ni aux autres", async () => {
    const sienne = await poser(lui(), { texte: "La sienne, cochée" });
    await modifier(lui(), sienne.id, { fait: true });
    await viderLesCochees(moi());
    const miennes = await lister(moi());
    expect(miennes.every((l) => l.faitLe === null)).toBe(true);
    expect(miennes.map((l) => l.texte)).toContain("Rappeler le garagiste");
    expect((await lister(lui())).map((l) => l.id)).toContain(sienne.id);
  });

  it("refuse un texte vide — la base le refuse aussi", async () => {
    await expect(db.insert(perso).values({ spaceId, membreId: antoine, texte: "   " })).rejects.toThrow();
  });
});
