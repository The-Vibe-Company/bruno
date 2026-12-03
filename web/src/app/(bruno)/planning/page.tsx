import Link from "next/link";
import { redirect } from "next/navigation";
import { lister } from "@/api/planning";
import { sessionCourante } from "@/auth/serveur";
import { Legende } from "@/planning/FormeJalon";
import { Grille, type LigneGrille } from "@/planning/Grille";
import { Navigation } from "@/planning/Navigation";
import { NouveauProjet } from "@/planning/NouveauProjet";
import { ajouterSemaines, estDateIso, lundiDe, type Lundi } from "@/planning/semaines";
import { instant } from "@/relances/temps";

export const dynamic = "force-dynamic";

const NB_SEMAINES = 26; // six mois

/**
 * Le Planning : tous les Projets de The Vibe Company, semaine par semaine. Une ligne par Projet,
 * de sa première à sa dernière semaine, ses Jalons posés dessus. On voit la charge de la boîte
 * au nombre de barres qui se chevauchent ; le détail d'un Projet s'ouvre d'un clic.
 */
export default async function Planning({ searchParams }: { searchParams: Promise<{ du?: string; termines?: string }> }) {
  const session = await sessionCourante();
  if (!session) redirect("/api/auth/google"); // le layout l'a déjà fait ; TypeScript veut la garantie
  const { du, termines } = await searchParams;
  const courant = lundiDe(instant().jour);
  const parDefaut = ajouterSemaines(courant, -2);
  const debut = du && estDateIso(du) ? lundiDe(du) : parDefaut;
  const avecTermines = termines === "1";
  const projets = await lister(session, { termines: avecTermines });

  const lien = (p: { du?: Lundi | null; termines?: boolean }) => {
    const q = new URLSearchParams();
    const d = p.du === undefined ? (debut === parDefaut ? null : debut) : p.du;
    if (d) q.set("du", d);
    if (p.termines ?? avecTermines) q.set("termines", "1");
    const s = q.toString();
    return s ? `/planning?${s}` : "/planning";
  };

  const lignes: LigneGrille[] = projets.map((p) => ({
    cle: p.id,
    style: "projet",
    couleur: p.couleur,
    barre: p.etendue,
    jalons: p.jalons,
    lien: `/planning/${p.id}`,
    libelle: p.nom,
    entete: (
      <Link href={`/planning/${p.id}`} className="group flex min-w-0 items-center gap-2.5">
        <span aria-hidden className="h-5 w-1 flex-none" style={{ background: p.couleur }} />
        <span className="min-w-0">
          <span className={`block truncate text-[14px] font-medium group-hover:underline ${p.actif ? "" : "text-texte-faible"}`}>{p.nom}</span>
          <span className="block truncate text-[12.5px] text-texte-faible">
            {p.actif ? `${p.phases.length} phase${p.phases.length > 1 ? "s" : ""} · ${p.jalons.length} jalon${p.jalons.length > 1 ? "s" : ""}` : "terminé"}
          </span>
        </span>
      </Link>
    ),
  }));

  return (
    <>
      <header className="flex h-12 flex-none items-center gap-3 border-b border-bord-2 px-5">
        <h1 className="text-[17px] font-medium tracking-tight">Planning</h1>
        <Navigation debut={debut} nb={NB_SEMAINES} parDefaut={parDefaut} lien={(d) => lien({ du: d })} />
        <Link href={lien({ termines: !avecTermines })} role="checkbox" aria-checked={avecTermines}
          className="ml-1 inline-flex items-center gap-2 text-[13px] text-texte-sourd hover:text-texte">
          <span aria-hidden className={`flex h-4 w-4 items-center justify-center rounded border ${avecTermines ? "border-accent bg-accent text-sur-accent" : "border-bord-fort bg-fond"}`}>
            {avecTermines && <svg viewBox="0 0 12 12" className="h-3 w-3"><path d="M2.5 6.2 5 8.5l4.5-5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>}
          </span>
          Afficher les terminés
        </Link>
        <div className="flex-1" />
        <NouveauProjet />
      </header>
      <main className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
        <Grille
          debut={debut}
          nb={NB_SEMAINES}
          courant={courant}
          lignes={lignes}
          enteteColonne="Projets"
          vide={<p className="text-[14px] text-texte-sourd">Aucun Projet en cours. Créez-en un avec « + Nouveau projet ».</p>}
        />
        <Legende />
      </main>
    </>
  );
}
