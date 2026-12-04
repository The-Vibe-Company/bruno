import Link from "next/link";
import { ajouterSemaines, dateLisible, ecartSemaines, type Lundi } from "./semaines";

/** Reculer ou avancer de quatre semaines, ou revenir au cadrage par défaut — encadré, comme au Weekly. */
export function Navigation({ debut, nb, lien, parDefaut }: { debut: Lundi; nb: number; lien: (du: Lundi | null) => string; parDefaut: Lundi }) {
  const fin = ajouterSemaines(debut, nb - 1);
  return (
    <span className="flex h-8 items-center gap-0.5 rounded-lg border border-bord-2 bg-surface pl-0.5 pr-2.5">
      <Fleche vers={lien(ajouterSemaines(debut, -4))} libelle="Reculer de quatre semaines" sens="gauche" />
      <span className="px-1 text-[13.5px] font-medium tracking-tight">
        {dateLisible(debut)} – {dateLisible(fin)}
      </span>
      <Fleche vers={lien(ajouterSemaines(debut, 4))} libelle="Avancer de quatre semaines" sens="droite" />
      {debut !== parDefaut && (
        <Link href={lien(null)} className="ml-1 text-[12px] text-texte-faible hover:text-texte">
          Aujourd’hui
        </Link>
      )}
    </span>
  );
}

function Fleche({ vers, libelle, sens }: { vers: string; libelle: string; sens: "gauche" | "droite" }) {
  return (
    <Link href={vers} aria-label={libelle} title={libelle} className="flex h-7 w-7 flex-none items-center justify-center rounded-md text-texte-sourd hover:bg-surface-2 hover:text-texte">
      <svg width="13" height="13" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={sens === "gauche" ? "rotate-180" : ""}>
        <path d="M4 2l4 4-4 4" />
      </svg>
    </Link>
  );
}

export type Vue = "tout" | "semaines";

/** Deux cadrages : tout ce qu'il y a à voir d'un coup, ou six mois qu'on fait défiler. */
export function ChoixVue({ vue, lien, libelleTout }: { vue: Vue; lien: (v: Vue) => string; libelleTout: string }) {
  const option = (v: Vue, texte: string) => (
    <Link href={lien(v)} aria-current={vue === v ? "true" : undefined}
      className={`flex h-7 items-center rounded-md px-2.5 text-[13px] ${vue === v ? "bg-surface-2 font-medium text-texte shadow-sm" : "text-texte-sourd hover:text-texte"}`}>
      {texte}
    </Link>
  );
  return (
    <span role="group" aria-label="Cadrage" className="flex h-8 items-center gap-0.5 rounded-lg border border-bord-2 bg-surface p-0.5">
      {option("tout", libelleTout)}
      {option("semaines", "6 mois")}
    </span>
  );
}

/**
 * Le cadrage qui montre tout : une semaine de marge de chaque côté, et au moins un trimestre
 * pour qu'un Projet court ne s'étale pas en colonnes géantes. `null` s'il n'y a aucune date.
 */
export function cadrageTout(etendues: ({ debut: string; fin: string } | null)[]): { debut: Lundi; nb: number } | null {
  const e = etendues.filter((x): x is { debut: string; fin: string } => x !== null);
  if (!e.length) return null;
  const debut = ajouterSemaines(e.reduce((a, x) => (x.debut < a ? x.debut : a), e[0].debut), -1);
  const fin = ajouterSemaines(e.reduce((a, x) => (x.fin > a ? x.fin : a), e[0].fin), 1);
  return { debut, nb: Math.max(ecartSemaines(debut, fin) + 1, 13) };
}
