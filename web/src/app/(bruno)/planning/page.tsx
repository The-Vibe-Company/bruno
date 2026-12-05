import Link from "next/link";
import { redirect } from "next/navigation";
import { compterMasques, lister, type ProjetPlanning } from "@/api/planning";
import { sessionCourante } from "@/auth/serveur";
import { BasculeMasque } from "@/planning/Bulle";
import { FormeJalon, Legende } from "@/planning/FormeJalon";
import { Grille, type LigneGrille } from "@/planning/Grille";
import { cadrageTout, ChoixVue, Navigation, type Vue } from "@/planning/Navigation";
import { NouveauProjet } from "@/planning/NouveauProjet";
import { ajouterSemaines, estDateIso, jourMois, lundiDe, numeroSemaine, type Lundi } from "@/planning/semaines";
import { instant } from "@/relances/temps";

export const dynamic = "force-dynamic";

const sem = (l: string) => `S${String(numeroSemaine(l)).padStart(2, "0")}`;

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
 * Un Projet se déplie sur place (5 décembre 2026, demandé par Antoine) : un clic sur son nom, sa
 * barre ou ses Jalons montre ses Phases juste dessous, sans quitter le Planning ; la flèche ouvre
 * sa fiche. Les Projets dépliés se lisent dans l'adresse (`ouverts`), qu'on peut donc partager.
 *
 * Un Projet qui n'a rien à faire ici (interne, essai) se masque ; on le retrouve en bas.
 * Les Projets terminés n'y paraissent pas : on les réactive depuis les Réglages.
 */
export default async function Planning({ searchParams }: { searchParams: Promise<{ du?: string; vue?: string; masques?: string; ouverts?: string }> }) {
  const session = await sessionCourante();
  if (!session) redirect("/api/auth/google"); // le layout l'a déjà fait ; TypeScript veut la garantie
  const { du, vue: vueDemandee, masques, ouverts: ouvertsDemandes } = await searchParams;
  const ouverts = new Set((ouvertsDemandes ?? "").split(",").filter((x) => /^[0-9a-f-]{36}$/i.test(x)));
  const courant = lundiDe(instant().jour);
  const parDefaut = ajouterSemaines(courant, -2);
  const avecMasques = masques === "1";
  const [projets, nbMasques] = await Promise.all([lister(session, { masques: avecMasques }), compterMasques(session)]);

  const tout = vueDemandee === "tout" ? cadrageTout(projets.map((p) => p.etendue)) : null;
  const vue: Vue = tout ? "tout" : "semaines";
  const debut = tout ? tout.debut : du && estDateIso(du) ? lundiDe(du) : parDefaut;
  const nb = tout ? tout.nb : NB_SEMAINES;

  const lien = (p: { du?: Lundi | null; vue?: Vue; masques?: boolean; ouverts?: Set<string> }) => {
    const q = new URLSearchParams();
    const v = p.vue ?? vue;
    if (v === "tout") q.set("vue", "tout");
    else {
      const d = p.du === undefined ? (debut === parDefaut || vue === "tout" ? null : debut) : p.du;
      if (d) q.set("du", d);
    }
    if (p.masques ?? avecMasques) q.set("masques", "1");
    const o = [...(p.ouverts ?? ouverts)];
    if (o.length) q.set("ouverts", o.join(","));
    const s = q.toString();
    return s ? `/planning?${s}` : "/planning";
  };

  const basculer = (id: string) => {
    const o = new Set(ouverts);
    if (o.has(id)) o.delete(id); else o.add(id);
    return lien({ ouverts: o });
  };
  const deplies = projets.filter((p) => p.phases.length > 0);
  const toutDeplie = deplies.length > 0 && deplies.every((p) => ouverts.has(p.id));

  const lignes: LigneGrille[] = projets.flatMap((p) => {
    const prochain = p.jalons.find((j) => j.semaine >= courant);
    const ouvert = ouverts.has(p.id) && p.phases.length > 0;
    const pliable = p.phases.length > 0;
    const projet: LigneGrille = {
      cle: p.id,
      style: "projet",
      couleur: p.couleur,
      barre: p.etendue,
      jalons: p.jalons,
      lien: pliable ? basculer(p.id) : `/planning/${p.id}`,
      fiche: `/planning/${p.id}`,
      libelle: p.nom,
      // Déplié, chaque Phase a sa ligne : la barre n'a plus besoin de dire laquelle est en cours.
      etiquette: ouvert ? undefined : phaseDuMoment(p, courant),
      reperes: [...new Set(p.phases.map((ph) => ph.debut))],
      attenue: !p.auPlanning,
      entete: (
        <span className="flex min-w-0 flex-1 items-center gap-1">
          <Link href={pliable ? basculer(p.id) : `/planning/${p.id}`} scroll={false} aria-expanded={pliable ? ouvert : undefined}
            className="group -ml-2 flex min-w-0 flex-1 items-center gap-1.5">
            <span aria-hidden className={`flex h-5 w-4 flex-none items-center justify-center text-texte-faible transition-transform group-hover:text-texte ${ouvert ? "rotate-90" : ""} ${pliable ? "" : "invisible"}`}>
              <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 2l4 4-4 4" /></svg>
            </span>
            <span aria-hidden className="mr-1 h-5 w-1 flex-none" style={{ background: p.couleur }} />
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
          <Link href={`/planning/${p.id}`} aria-label={`Ouvrir la fiche de ${p.nom}`} title="Ouvrir la fiche"
            className="flex h-7 w-7 flex-none items-center justify-center rounded-md text-texte-faible opacity-0 hover:bg-surface-2 hover:text-texte focus-visible:opacity-100 group-hover/ligne:opacity-100">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 3h7v7M13 3 4 12" /></svg>
          </Link>
        </span>
      ),
    };
    if (!ouvert) return [projet];
    // Les Phases, dessous, modifiables d'un clic comme sur la fiche.
    const phases = p.phases.map<LigneGrille>((ph) => ({
      cle: `${p.id}-${ph.id}`,
      style: "phase",
      enfant: true,
      couleur: p.couleur,
      barre: { debut: ph.debut, fin: ph.fin },
      jalons: [],
      phase: ph,
      libelle: ph.nom,
      etiquette: ph.nom,
      attenue: !p.auPlanning,
      entete: (
        <span className="min-w-0 pl-[1.6rem]">
          <span className="block truncate text-[13px]">{ph.nom}</span>
          <span className="block truncate text-[12px] text-texte-faible">{sem(ph.debut)} → {sem(ph.fin)}</span>
        </span>
      ),
    }));
    return [projet, ...phases];
  });

  return (
    <>
      <header className="flex h-12 flex-none items-center gap-3 border-b border-bord-2 px-5">
        <h1 className="text-[17px] font-medium tracking-tight">Planning</h1>
        <ChoixVue vue={vue} lien={(v) => lien({ vue: v, du: null })} libelleTout="Tout" />
        {vue === "semaines" && <Navigation debut={debut} nb={nb} parDefaut={parDefaut} lien={(d) => lien({ du: d })} />}
        {deplies.length > 0 && (
          <Link href={lien({ ouverts: toutDeplie ? new Set() : new Set(deplies.map((p) => p.id)) })} scroll={false}
            className="text-[13px] text-texte-sourd hover:text-texte">
            {toutDeplie ? "Tout replier" : "Tout déplier"}
          </Link>
        )}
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
