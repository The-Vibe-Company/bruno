/**
 * Les semaines du planning. Une semaine = la date de son lundi, `YYYY-MM-DD`.
 * Tout le calcul se fait en UTC à midi : aucun changement d'heure ne peut faire glisser un jour.
 */

const JOUR_MS = 24 * 3600 * 1000;

export type Lundi = string;

function versDate(iso: string): Date {
  const [a, m, j] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, j, 12));
}

function versIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function estDateIso(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return versIso(versDate(s)) === s;
}

/** Le lundi de la semaine qui contient cette date. */
export function lundiDe(iso: string): Lundi {
  const d = versDate(iso);
  const decalage = (d.getUTCDay() + 6) % 7; // lundi = 0 … dimanche = 6
  return versIso(new Date(d.getTime() - decalage * JOUR_MS));
}

export function ajouterSemaines(lundi: Lundi, n: number): Lundi {
  return versIso(new Date(versDate(lundi).getTime() + n * 7 * JOUR_MS));
}

/** Nombre de semaines de `de` à `a` (négatif si `a` est avant). */
export function ecartSemaines(de: Lundi, a: Lundi): number {
  return Math.round((versDate(a).getTime() - versDate(de).getTime()) / (7 * JOUR_MS));
}

/** Le numéro de semaine ISO 8601 (celui des calendriers français). */
export function numeroSemaine(iso: string): number {
  const d = versDate(iso);
  const jeudi = new Date(d.getTime() + (3 - ((d.getUTCDay() + 6) % 7)) * JOUR_MS);
  const premierJanvier = Date.UTC(jeudi.getUTCFullYear(), 0, 1, 12);
  return 1 + Math.floor((jeudi.getTime() - premierJanvier) / (7 * JOUR_MS));
}

/** Aujourd'hui à Paris, quel que soit le fuseau du serveur. */
export function aujourdhui(maintenant: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(maintenant);
}

export function lundiCourant(maintenant: Date = new Date()): Lundi {
  return lundiDe(aujourdhui(maintenant));
}

const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const MOIS_LONGS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/** « 4 janv. » */
export function jourMois(iso: string): string {
  const d = versDate(iso);
  return `${d.getUTCDate()} ${MOIS[d.getUTCMonth()]}`;
}

/** « 4 janv. 2027 » */
export function dateLisible(iso: string): string {
  return `${jourMois(iso)} ${versDate(iso).getUTCFullYear()}`;
}

/** « janvier 2027 » */
export function moisAnnee(iso: string): string {
  const d = versDate(iso);
  return `${MOIS_LONGS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** « S02 · 4 janv. 2027 » */
export function libelleSemaine(lundi: Lundi): string {
  return `S${String(numeroSemaine(lundi)).padStart(2, "0")} · ${dateLisible(lundi)}`;
}

/** Les `n` lundis à partir de `debut`. */
export function semaines(debut: Lundi, n: number): Lundi[] {
  return Array.from({ length: n }, (_, i) => ajouterSemaines(debut, i));
}
