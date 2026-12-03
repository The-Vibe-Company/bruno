import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { TypeJalon } from "@/api/planning";
import { FormeJalon, nomTypeJalon } from "./FormeJalon";
import { dateLisible, ecartSemaines, jourMois, libelleSemaine, numeroSemaine, semaines, type Lundi } from "./semaines";

export type JalonAffiche = { id: string; nom: string; type: TypeJalon; semaine: string };

export type LigneGrille = {
  cle: string;
  entete: ReactNode;
  couleur: string;
  barre: { debut: string; fin: string } | null;
  jalons: JalonAffiche[];
  /** « projet » : barre épaisse (vue agence) ; « titre » : fine, jalons dessus ; « phase » : moyenne. */
  style: "projet" | "titre" | "phase";
  lien?: string;
  /** Texte de la barre quand on l'ouvre au survol (le nom du projet ou de la phase). */
  libelle: string;
};

const LARGEUR_GAUCHE = "17rem";
const gabarit = (nb: number): CSSProperties => ({
  gridTemplateColumns: `${LARGEUR_GAUCHE} repeat(${nb}, minmax(2.5rem, 1fr))`,
});

const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/** Les mois au-dessus des semaines : on regroupe les lundis consécutifs du même mois. */
function groupesMois(lundis: Lundi[]) {
  const groupes: { libelle: string; debut: number; nb: number }[] = [];
  lundis.forEach((l, i) => {
    const [a, m] = l.split("-").map(Number);
    const cle = `${MOIS_COURTS[m - 1]} ${a}`;
    const dernier = groupes.at(-1);
    if (dernier && dernier.libelle === cle) dernier.nb++;
    else groupes.push({ libelle: cle, debut: i, nb: 1 });
  });
  return groupes;
}

export function Grille({
  debut,
  nb,
  courant,
  lignes,
  enteteColonne,
  vide,
}: {
  debut: Lundi;
  nb: number;
  courant: Lundi;
  lignes: LigneGrille[];
  enteteColonne: string;
  vide?: ReactNode;
}) {
  const lundis = semaines(debut, nb);
  const fin = lundis[nb - 1];
  const colonne = (lundi: string) => ecartSemaines(debut, lundi) + 2; // la colonne 1 est celle des noms
  const iCourant = lundis.indexOf(courant);

  return (
    <div className="shrink-0 overflow-x-auto rounded-xl border border-bord-2 bg-surface">
      <div className="relative min-w-[64rem]">
        {/* Le fond : un trait par semaine, et la semaine en cours surlignée. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 grid" style={gabarit(nb)}>
          <div />
          {lundis.map((l, i) => (
            <div key={l} className={`border-l border-bord-faible ${i === iCourant ? "bg-accent-voile" : ""}`} />
          ))}
        </div>

        {/* Les mois */}
        <div className="relative grid h-8 border-b border-bord-faible text-[12px] font-medium text-texte-sourd" style={gabarit(nb)}>
          <div className="sticky left-0 z-20 bg-surface" />
          {groupesMois(lundis).map((g) => (
            <div key={g.libelle} className="flex items-end truncate px-2 pb-1" style={{ gridColumn: `${g.debut + 2} / span ${g.nb}` }}>
              {g.nb >= 2 ? g.libelle : ""}
            </div>
          ))}
        </div>

        {/* Les semaines */}
        <div className="relative grid h-11 border-b border-bord-2 text-center" style={gabarit(nb)}>
          <div className="sticky left-0 z-20 flex items-end bg-surface px-4 pb-2 text-[12px] font-medium uppercase tracking-wide text-texte-faible">
            {enteteColonne}
          </div>
          {lundis.map((l, i) => (
            <div
              key={l}
              title={libelleSemaine(l)}
              className={`flex flex-col items-center justify-center leading-tight ${i === iCourant ? "text-accent" : ""}`}
            >
              <span className={`text-[11px] ${i === iCourant ? "font-semibold" : "text-texte-faible"}`}>
                S{String(numeroSemaine(l)).padStart(2, "0")}
              </span>
              <span className={`text-[12.5px] ${i === iCourant ? "font-semibold" : "text-texte-sourd"}`}>{jourMois(l).split(" ")[0]}</span>
            </div>
          ))}
        </div>

        {lignes.length === 0 && vide ? <div className="relative px-4 py-14 text-center">{vide}</div> : null}

        {lignes.map((ligne) => {
          const b = ligne.barre;
          const visible = b && b.fin >= debut && b.debut <= fin;
          const jalonsVisibles = ligne.jalons.filter((j) => j.semaine >= debut && j.semaine <= fin);
          const parSemaine = new Map<string, JalonAffiche[]>();
          for (const j of jalonsVisibles) parSemaine.set(j.semaine, [...(parSemaine.get(j.semaine) ?? []), j]);

          const hauteur = ligne.style === "projet" ? "h-14" : ligne.style === "titre" ? "h-12" : "h-10";
          const epaisseur = ligne.style === "projet" ? "h-7" : ligne.style === "titre" ? "h-2" : "h-5";

          let barre: ReactNode = null;
          if (b && visible) {
            const coupeAvant = b.debut < debut;
            const coupeApres = b.fin > fin;
            const de = coupeAvant ? 2 : colonne(b.debut);
            const a = (coupeApres ? nb + 1 : colonne(b.fin)) + 1;
            const style: CSSProperties = {
              gridColumn: `${de} / ${a}`,
              gridRow: 1,
              background: `color-mix(in oklch, ${ligne.couleur} ${ligne.style === "titre" ? 55 : 26}%, transparent)`,
              borderColor: ligne.couleur,
              borderTopLeftRadius: coupeAvant ? 0 : undefined,
              borderBottomLeftRadius: coupeAvant ? 0 : undefined,
              borderTopRightRadius: coupeApres ? 0 : undefined,
              borderBottomRightRadius: coupeApres ? 0 : undefined,
            };
            const classes = `relative mx-px self-center rounded-md ${ligne.style === "titre" ? "" : "border"} ${epaisseur}`;
            const titre = `${ligne.libelle} · ${libelleSemaine(b.debut)} → ${libelleSemaine(b.fin)}`;
            barre = ligne.lien ? (
              <Link href={ligne.lien} className={`${classes} hover:brightness-95`} style={style} title={titre} aria-label={titre} />
            ) : (
              <div className={classes} style={style} title={titre} />
            );
          } else if (b) {
            barre = (
              <div className={`self-center px-3 text-[12.5px] text-texte-faible ${b.fin < debut ? "text-left" : "text-right"}`} style={{ gridColumn: "2 / -1", gridRow: 1 }}>
                {b.fin < debut ? `← terminé le ${dateLisible(b.fin)}` : `commence le ${dateLisible(b.debut)} →`}
              </div>
            );
          } else if (ligne.style !== "titre") {
            barre = (
              <div className="self-center px-3 text-[12.5px] text-texte-faible" style={{ gridColumn: "2 / -1", gridRow: 1 }}>
                Pas encore de dates.
              </div>
            );
          }

          return (
            <div key={ligne.cle} className={`relative grid border-b border-bord-faible last:border-b-0 ${hauteur}`} style={gabarit(nb)}>
              <div className="sticky left-0 z-20 flex min-w-0 items-center bg-surface px-4" style={{ gridColumn: 1, gridRow: 1 }}>
                {ligne.entete}
              </div>
              {barre}
              {[...parSemaine].map(([semaine, js]) => {
                const titre = js.map((j) => `${nomTypeJalon(j.type)} : ${j.nom}`).join("\n") + `\n${libelleSemaine(semaine)}`;
                const props = {
                  className: "relative z-10 flex items-center justify-center gap-0.5 self-center py-1",
                  style: { gridColumn: `${colonne(semaine)} / span 1`, gridRow: 1 },
                  title: titre,
                  "aria-label": titre,
                  children: js.map((j) => (
                    <FormeJalon key={j.id} type={j.type} couleur={ligne.couleur} taille={ligne.style === "phase" ? 10 : 12} />
                  )),
                };
                // Sur la vue agence, un clic sur un jalon ouvre le projet, comme un clic sur sa barre.
                return ligne.lien ? <Link key={semaine} href={ligne.lien} {...props} /> : <div key={semaine} {...props} />;
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
