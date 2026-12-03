import type { TypeJalon } from "@/api/planning";

/**
 * La forme dit le type, la couleur dit le Projet : losange = livrable, rond = facturation,
 * carré = comité ou validation. Le liseré couleur de surface détache la forme de la barre.
 */
export function FormeJalon({ type, couleur, taille = 12 }: { type: TypeJalon; couleur: string; taille?: number }) {
  const commun = { fill: couleur, stroke: "var(--surface)", strokeWidth: 1.5 };
  return (
    <svg width={taille} height={taille} viewBox="0 0 14 14" aria-hidden className="shrink-0 overflow-visible">
      {type === "livrable" && <polygon points="7,0.5 13.5,7 7,13.5 0.5,7" {...commun} />}
      {type === "facturation" && <circle cx="7" cy="7" r="6" {...commun} />}
      {type === "comite" && <rect x="1.5" y="1.5" width="11" height="11" rx="2" {...commun} />}
    </svg>
  );
}

export const TYPES_JALON: { cle: TypeJalon; nom: string }[] = [
  { cle: "livrable", nom: "Livrable" },
  { cle: "facturation", nom: "Facturation" },
  { cle: "comite", nom: "Comité ou validation" },
];

export const nomTypeJalon = (t: TypeJalon) => TYPES_JALON.find((x) => x.cle === t)?.nom ?? t;

export function Legende() {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-texte-sourd">
      {TYPES_JALON.map((t) => (
        <span key={t.cle} className="inline-flex items-center gap-1.5">
          <FormeJalon type={t.cle} couleur="var(--texte-sourd)" />
          {t.nom}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden className="h-3.5 w-3.5 rounded-sm border border-accent bg-accent-voile" />
        Semaine en cours
      </span>
    </div>
  );
}
