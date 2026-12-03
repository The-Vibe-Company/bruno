import { describe, expect, it } from "vitest";
import { ajouterSemaines, ecartSemaines, estDateIso, lundiCourant, lundiDe, numeroSemaine, libelleSemaine } from "./semaines";

describe("semaines", () => {
  it("ramène une date à son lundi", () => {
    expect(lundiDe("2027-01-04")).toBe("2027-01-04"); // lundi
    expect(lundiDe("2027-01-10")).toBe("2027-01-04"); // dimanche
    expect(lundiDe("2026-12-03")).toBe("2026-11-30"); // jeudi
  });

  it("compte les semaines à travers un changement d'heure", () => {
    expect(ajouterSemaines("2027-03-22", 1)).toBe("2027-03-29");
    expect(ecartSemaines("2027-01-04", "2027-07-05")).toBe(26);
    expect(ecartSemaines("2027-07-05", "2027-01-04")).toBe(-26);
  });

  it("donne le numéro ISO", () => {
    expect(numeroSemaine("2027-01-04")).toBe(1);
    expect(numeroSemaine("2026-12-28")).toBe(53); // 2026 a 53 semaines
    expect(numeroSemaine("2025-12-29")).toBe(1); // semaine 1 de 2026
    expect(libelleSemaine("2027-01-04")).toBe("S01 · 4 janv. 2027");
  });

  it("prend le lundi à l'heure de Paris", () => {
    // Dimanche 23h30 UTC = lundi 0h30 à Paris
    expect(lundiCourant(new Date("2027-01-03T23:30:00Z"))).toBe("2027-01-04");
  });

  it("refuse une date impossible", () => {
    expect(estDateIso("2027-02-30")).toBe(false);
    expect(estDateIso("2027-02-28")).toBe(true);
    expect(estDateIso("hier")).toBe(false);
  });
});
