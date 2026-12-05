import Link from "next/link";
import { redirect } from "next/navigation";
import { compterMasques, lister, type ProjetPlanning } from "@/api/planning";
import { sessionCourante } from "@/auth/serveur";
import { BasculeMasque } from "@/planning/Bulle";
import { FormeJalon, Legende } from "@/planning/FormeJalon";
import { Grille, type LigneGrille } from "@/planning/Grille";
import { cadrageTout, ChoixVue, Navigation, type Vue } from "@/planning/Navigation";
import { NouveauProjet } from "@/planning/NouveauProjet";
import { ajouterSemaines, estDateIso, jourMois, lundiDe, type Lundi } from "@/planning/semaines";
import { instant } from "@/relances/temps";

export const dynamic = "force-dynamic";

const NB_SEMAINES = 26; // six mois

/** Où en est le Projet : la ou les Phases de cette semaine ; avant son début, celle qui ouvre. */
function phaseDuMoment(p: ProjetPlanning, courant: Lundi): string | undefined {
  const enCours = p.phases.filter((ph) => ph.debut <= courant && ph.fin >= courant);
  if (enCours.length) return enCours.map((ph) => ph.nom).join(" · ");
  if (p.etendue && p.etendue.debut > courant) return p.phases[0]?.nom;
  return undefined;
}

/**
 * Le Planning : tous les Projets de The Vibe Company, semaine par semaine. Une ligne par Projet,
 * de sa première à sa dernière semaine, ses Jalons posés dessus. On voit la charge de la boîte
 * au nombre de barres qui se chevauchent ; le détail d'un Projet s'ouvre d'un clic.
 *
 * Un Projet qui n'a rien à faire ici (interne, essai) se masque ; on le retrouve en bas.
 * Les Projets terminés n'y paraissent pas : on les réactive depuis les Réglages.
 */
export default async function Planning({ searchParams }: { searchParams: Promise<{ du?: string; vue?: string; masques?: string }> }) {
  const session = await sessionCourante();
  if (!session) redirect("/api/auth/google"); // le layout l'a déjà fait ; TypeScript veut la garantie
  const { du, vue: vueDemandee, masques } = await searchParams;
  const courant = lundiDe(instant().jour);
  const parDefaut = ajouterSemaines(courant, -2);
  const avecMasques = masques === "1";
  const [projets, nbMasques] = await Promise.all([lister(session, { masques: avecMasques }), compterMasques(session)]);

  const tout = vueDemandee === "tout" ? cadrageTout(projets.map((p) => p.etendue)) : null;
  const vue: Vue = tout ? "tout" : "semaines";
  const debut = tout ? tout.debut : du && estDateIso(du) ? lundiDe(du) : parDefaut;
  const nb = tout ? tout.nb : NB_SEMAINES;

  const lien = (p: { du?: Lundi | null; vue?: Vue; masques?: boolean }) => {
    const q = new URLSearchParams();
    const v = p.vue ?? vue;
    if (v === "tout") q.set("vue", "tout");
    else {
      const d = p.du === undefined ? (debut === parDefaut || vue === "tout" ? null : debut) : p.du;
      if (d) q.set("du", d);
    }
    if (p.masques ?? avecMasques) q.set("masques", "1");
    const s = q.toString();
    return s ? `/planning?${s}` : "/planning";
  };

  const lignes: LigneGrille[] = projets.map((p) => {
    const prochain = p.jalons.find((j) => j.semaine >= courant);
    return {
      cle: p.id,
      style: "projet",
      couleur: p.couleur,
      barre: p.etendue,
      jalons: p.jalons,
      lien: `/planning/${p.id}`,
      libelle: p.nom,
      etiquette: phaseDuMoment(p, courant),
      reperes: [...new Set(p.phases.map((ph) => ph.debut))],
      attenue: !p.auPlanning,
      entete: (
        <span className="flex min-w-0 flex-1 items-center gap-1">
          <Link href={`/planning/${p.id}`} className="group flex min-w-0 flex-1 items-center gap-2.5">
            <span aria-hidden className="h-5 w-1 flex-none" style={{ background: p.couleur }} />
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-medium group-hover:underline">{p.nom}</span>
              <span className="flex min-w-0 items-center gap-1.5 text-[12.5px] text-texte-faible">
                {!p.auPlanning ? "masqué du Planning"
                  : prochain ? (
                    // Ce qui vient : le prochain Jalon, plutôt qu'un compte de phases.
                    <>
                      <FormeJalon type={prochain.type} couleur={p.couleur} taille={10} />
                      <span className="truncate">{prochain.nom} · {jourMois(prochain.semaine)}</span>
                    </>
                  )
                  : p.etendue ? `${p.phases.length} phase${p.phases.length > 1 ? "s" : ""} · plus de jalon à venir`
                  : "ni phase ni jalon"}
              </span>
            </span>
          </Link>
          <BasculeMasque projetId={p.id} auPlanning={p.auPlanning} variante="icone" />
        </span>
      ),
    };
  });

  return (
    <>
      <header className="flex h-12 flex-none items-center gap-3 border-b border-bord-2 px-5">
        <h1 className="text-[17px] font-medium tracking-tight">Planning</h1>
        <ChoixVue vue={vue} lien={(v) => lien({ vue: v, du: null })} libelleTout="Tout" />
        {vue === "semaines" && <Navigation debut={debut} nb={nb} parDefaut={parDefaut} lien={(d) => lien({ du: d })} />}
        <div className="flex-1" />
        <NouveauProjet />
      </header>
      <main className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
        <Grille
          key={`${vue}-${debut}`}
          infini={vue === "semaines"}
          debut={debut}
          nb={nb}
          courant={courant}
          lignes={lignes}
          enteteColonne="Projets"
          vide={<p className="text-[14px] text-texte-sourd">Aucun Projet en cours. Créez-en un avec « + Nouveau projet ».</p>}
        />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Legende />
          <div className="flex-1" />
          {nbMasques > 0 && (
            <Link href={lien({ masques: !avecMasques })} className="text-[13px] text-texte-sourd hover:text-texte">
              {nbMasques} Projet{nbMasques > 1 ? "s" : ""} masqué{nbMasques > 1 ? "s" : ""} · {avecMasques ? "les cacher" : "les afficher"}
            </Link>
          )}
        </div>
      </main>
    </>
  );
}
