import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { lire } from "@/api/planning";
import { ErreurApi } from "@/api/erreurs";
import { sessionCourante } from "@/auth/serveur";
import { BasculeTermine, Editeur } from "@/planning/Editeur";
import { Legende } from "@/planning/FormeJalon";
import { Grille, type LigneGrille } from "@/planning/Grille";
import { Navigation } from "@/planning/Navigation";
import { ajouterSemaines, estDateIso, libelleSemaine, lundiDe, numeroSemaine, type Lundi } from "@/planning/semaines";
import { instant } from "@/relances/temps";

export const dynamic = "force-dynamic";

const NB_SEMAINES = 26;
const sem = (l: string) => `S${String(numeroSemaine(l)).padStart(2, "0")}`;

/** Un Projet en détail : sa ligne d'ensemble avec ses Jalons, puis une ligne par Phase. */
export default async function ProjetDuPlanning({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ du?: string }> }) {
  const session = await sessionCourante();
  if (!session) redirect("/api/auth/google");
  const [{ id }, { du }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const p = await lire(session, id).catch((e) => { if (e instanceof ErreurApi && e.statut === 404) return null; throw e; });
  if (!p) notFound();

  const courant = lundiDe(instant().jour);
  // La grille s'ouvre une semaine avant le début du Projet.
  const parDefaut = p.etendue ? ajouterSemaines(p.etendue.debut, -1) : ajouterSemaines(courant, -2);
  const debut = du && estDateIso(du) ? lundiDe(du) : parDefaut;
  const lien = (d: Lundi | null) => (d && d !== parDefaut ? `/planning/${p.id}?du=${d}` : `/planning/${p.id}`);

  const lignes: LigneGrille[] = [
    {
      cle: "ensemble",
      style: "titre",
      couleur: p.couleur,
      barre: p.etendue,
      jalons: p.jalons,
      libelle: p.nom,
      entete: (
        <span className="min-w-0">
          <span className="block truncate text-[13.5px] font-medium">Projet entier</span>
          <span className="block truncate text-[12.5px] text-texte-faible">
            {p.etendue ? `${sem(p.etendue.debut)} → ${sem(p.etendue.fin)} · ${p.jalons.length} jalon${p.jalons.length > 1 ? "s" : ""}` : "Pas encore de dates"}
          </span>
        </span>
      ),
    },
    ...p.phases.map<LigneGrille>((ph) => ({
      cle: ph.id,
      style: "phase",
      couleur: p.couleur,
      barre: { debut: ph.debut, fin: ph.fin },
      jalons: [],
      libelle: ph.nom,
      entete: (
        <span className="min-w-0 pl-3">
          <span className="block truncate text-[13.5px]">{ph.nom}</span>
          <span className="block truncate text-[12px] text-texte-faible">{sem(ph.debut)} → {sem(ph.fin)}</span>
        </span>
      ),
    })),
  ];

  return (
    <>
      <header className="flex h-12 flex-none items-center gap-3 border-b border-bord-2 px-5">
        <Link href="/planning" className="text-[17px] font-medium tracking-tight text-texte-faible hover:text-texte">Planning</Link>
        <span className="text-texte-faible">/</span>
        <span aria-hidden className="h-4 w-1 flex-none" style={{ background: p.couleur }} />
        <h1 className="truncate text-[17px] font-medium tracking-tight">{p.nom}</h1>
        {!p.actif && <span className="text-[13px] text-texte-faible">terminé</span>}
        <Navigation debut={debut} nb={NB_SEMAINES} parDefaut={parDefaut} lien={lien} />
        <div className="flex-1" />
        <BasculeTermine projetId={p.id} actif={p.actif} />
      </header>
      <main className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
        {p.etendue && (
          <p className="text-[13.5px] text-texte-sourd">Du {libelleSemaine(p.etendue.debut)} au {libelleSemaine(p.etendue.fin)}.</p>
        )}
        <Grille debut={debut} nb={NB_SEMAINES} courant={courant} lignes={lignes} enteteColonne="Phases" />
        <Legende />
        <div className="mt-4 max-w-5xl">
          <Editeur projetId={p.id} phases={p.phases} jalons={p.jalons} couleur={p.couleur} />
        </div>
      </main>
    </>
  );
}
