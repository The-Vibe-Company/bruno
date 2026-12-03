import Link from "next/link";
import { ajouterSemaines, dateLisible, type Lundi } from "./semaines";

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
