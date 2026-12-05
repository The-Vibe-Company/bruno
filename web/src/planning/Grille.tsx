"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Jalon, Phase } from "@/api/planning";
import { BulleJalon, BullePhase } from "./Bulle";
import { FormeJalon, nomTypeJalon } from "./FormeJalon";
import { dateLisible, ecartSemaines, jourMois, libelleSemaine, numeroSemaine, semaines, type Lundi } from "./semaines";

export type LigneGrille = {
  cle: string;
  entete: ReactNode;
  couleur: string;
  barre: { debut: string; fin: string } | null;
  jalons: Jalon[];
  /** « projet » : barre épaisse (vue agence) ; « titre » : fine, jalons dessus ; « phase » : moyenne. */
  style: "projet" | "titre" | "phase";
  /** Où mène un clic sur la barre ou un Jalon : sur le Planning, il déplie le Projet. */
  lien?: string;
  /** La fiche du Projet, pour lui ajouter ses premières dates. */
  fiche?: string;
  /** Le nom de ce que la barre représente : son infobulle, et le texte des liens. */
  libelle: string;
  /** Ce qui s'écrit dans la barre, quand elle est assez large pour le dire. */
  etiquette?: string;
  /** Des semaines où un trait fin découpe la barre : le début de chaque Phase, sur la vue agence. */
  reperes?: string[];
  /** La barre est cette Phase : un clic l'ouvre pour la modifier. */
  phase?: Phase;
  /** Un clic sur un Jalon l'ouvre pour le modifier (sinon, il suit `lien`). */
  jalonsModifiables?: boolean;
  /** Une ligne en retrait : un Projet masqué qu'on a demandé à voir. */
  attenue?: boolean;
  /** Une Phase dépliée sous son Projet, sur le Planning : un fond à peine plus sombre la rattache à lui. */
  enfant?: boolean;
};

/** Au-delà, les semaines ne tiennent plus en colonnes lisibles : la grille passe aux mois. */
const SEUIL_DENSE = 30;
const LARGEUR_GAUCHE = "17rem";
/**
 * Sans fin, une semaine garde la largeur qu'elle aurait si `nb` semaines remplissaient l'écran
 * (`cqw` : la largeur de la grille elle-même) ; on en ajoute sans que les autres se resserrent.
 */
const piste = (nb: number, infini: boolean) =>
  infini ? `max(2.5rem, calc((100cqw - ${LARGEUR_GAUCHE}) / ${nb}))` : `minmax(${nb > SEUIL_DENSE ? "0" : "2.5rem"}, 1fr)`;
const gabarit = (nb: number, colonne: string): CSSProperties => ({
  gridTemplateColumns: `${LARGEUR_GAUCHE} repeat(${nb}, ${colonne})`,
});

const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const INITIALES = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

/** Les lundis consécutifs regroupés par une clé (le mois, l'année). */
function grouper<T extends string>(lundis: Lundi[], cle: (l: Lundi) => T) {
  const groupes: { cle: T; lundi: Lundi; debut: number; nb: number }[] = [];
  lundis.forEach((l, i) => {
    const c = cle(l);
    const dernier = groupes.at(-1);
    if (dernier && dernier.cle === c) dernier.nb++;
    else groupes.push({ cle: c, lundi: l, debut: i, nb: 1 });
  });
  return groupes;
}
const mois = (l: Lundi) => l.slice(0, 7);
const annee = (l: Lundi) => l.slice(0, 4);
const nMois = (l: Lundi) => Number(l.slice(5, 7)) - 1;

/** L'en-tête en semaines : les mois, puis le numéro et le jour de chaque lundi. */
function EnteteSemaines({ lundis, iCourant, enteteColonne, colonne }: { lundis: Lundi[]; iCourant: number; enteteColonne: string; colonne: string }) {
  return (
    <>
      <div className="relative grid h-8 border-b border-bord-faible text-[12px] font-medium text-texte-sourd" style={gabarit(lundis.length, colonne)}>
        <div className="sticky left-0 z-20 bg-surface" />
        {grouper(lundis, mois).map((g) => (
          <div key={g.cle} className="flex items-end truncate px-2 pb-1" style={{ gridColumn: `${g.debut + 2} / span ${g.nb}` }}>
            {g.nb >= 2 ? `${MOIS_COURTS[nMois(g.lundi)]} ${annee(g.lundi)}` : ""}
          </div>
        ))}
      </div>
      <div className="relative grid h-11 border-b border-bord-2 text-center" style={gabarit(lundis.length, colonne)}>
        <div className="sticky left-0 z-20 flex items-end bg-surface px-4 pb-2 text-[12px] font-medium uppercase tracking-wide text-texte-faible">
          {enteteColonne}
        </div>
        {lundis.map((l, i) => (
          <div key={l} title={libelleSemaine(l)} className={`flex flex-col items-center justify-center leading-tight ${i === iCourant ? "text-accent" : ""}`}>
            <span className={`text-[11px] ${i === iCourant ? "font-semibold" : "text-texte-faible"}`}>S{String(numeroSemaine(l)).padStart(2, "0")}</span>
            <span className={`text-[12.5px] ${i === iCourant ? "font-semibold" : "text-texte-sourd"}`}>{jourMois(l).split(" ")[0]}</span>
          </div>
        ))}
      </div>
    </>
  );
}

/** L'en-tête en mois, quand la grille couvre trop de semaines : les années, puis les mois. */
function EnteteMois({ lundis, enteteColonne, colonne }: { lundis: Lundi[]; enteteColonne: string; colonne: string }) {
  return (
    <>
      <div className="relative grid h-8 border-b border-bord-faible text-[12px] font-medium text-texte-sourd" style={gabarit(lundis.length, colonne)}>
        <div className="sticky left-0 z-20 bg-surface" />
        {grouper(lundis, annee).map((g) => (
          <div key={g.cle} className="flex items-end truncate border-l border-bord-2 px-2 pb-1 first:border-l-0" style={{ gridColumn: `${g.debut + 2} / span ${g.nb}` }}>
            {g.nb >= 8 ? g.cle : ""}
          </div>
        ))}
      </div>
      <div className="relative grid h-11 border-b border-bord-2" style={gabarit(lundis.length, colonne)}>
        <div className="sticky left-0 z-20 flex items-end bg-surface px-4 pb-2 text-[12px] font-medium uppercase tracking-wide text-texte-faible">
          {enteteColonne}
        </div>
        {grouper(lundis, mois).map((g) => (
          // Le mois en entier s'il tient, son initiale sinon.
          <div key={g.cle} title={`${MOIS_COURTS[nMois(g.lundi)]} ${annee(g.lundi)}`} className="@container flex min-w-0 items-center justify-center text-[12px] text-texte-sourd" style={{ gridColumn: `${g.debut + 2} / span ${g.nb}` }}>
            <span className="hidden @min-[2.1rem]:inline">{MOIS_COURTS[nMois(g.lundi)]}</span>
            <span className="@min-[2.1rem]:hidden">{INITIALES[nMois(g.lundi)]}</span>
          </div>
        ))}
      </div>
    </>
  );
}

/** Le nom d'un Jalon, tout de suite au survol — l'infobulle du navigateur se fait attendre. */
function Infobulle({ jalon, aDroite }: { jalon: Jalon; aDroite: boolean }) {
  return (
    <span aria-hidden className={`pointer-events-none absolute bottom-full z-40 mb-1.5 whitespace-nowrap rounded-md border border-bord-fort bg-surface px-2 py-1 text-left text-[12.5px] leading-snug text-texte opacity-0 shadow-lg transition-opacity duration-75 group-hover/jalon:opacity-100 ${aDroite ? "right-0" : "left-1/2 -translate-x-1/2"}`}>
      <span className="block font-medium">{jalon.nom}</span>
      <span className="block text-texte-sourd">{nomTypeJalon(jalon.type)} · {libelleSemaine(jalon.semaine)}</span>
    </span>
  );
}

/** Ce qu'on ajoute de semaines à droite, chaque fois qu'on s'approche du bord. */
const PAS = 26;

/**
 * Sans fin, la grille montre d'abord `nb` semaines sur la largeur de l'écran, puis s'allonge vers
 * la droite à mesure qu'on y défile : on ne bute jamais sur sa dernière semaine.
 * Pour remonter le temps, c'est la flèche de gauche.
 */
export function Grille({
  debut,
  nb: nbVisible,
  courant,
  lignes,
  enteteColonne,
  vide,
  infini = false,
}: {
  debut: Lundi;
  nb: number;
  courant: Lundi;
  lignes: LigneGrille[];
  enteteColonne: string;
  vide?: ReactNode;
  infini?: boolean;
}) {
  const [nbEtendu, setNbEtendu] = useState(nbVisible + PAS);
  const nb = infini ? nbEtendu : nbVisible;
  const defile = useRef<HTMLDivElement>(null);
  // Moins d'un écran avant le bord droit : on ajoute des semaines. Une seule fois par rendu,
  // même si le navigateur envoie dix événements de défilement avant qu'il arrive.
  const allonger = useCallback(() => {
    const el = defile.current;
    if (!infini || !el) return;
    if (el.scrollWidth - el.scrollLeft - el.clientWidth < el.clientWidth) setNbEtendu((n) => (n === nbEtendu ? n + PAS : n));
  }, [infini, nbEtendu]);
  useEffect(allonger, [allonger]);

  const colonneSemaine = piste(nbVisible, infini);
  const lundis = semaines(debut, nb);
  const fin = lundis[nb - 1];
  const dense = !infini && nb > SEUIL_DENSE;
  const colonne = (lundi: string) => ecartSemaines(debut, lundi) + 2; // la colonne 1 est celle des noms
  const iCourant = lundis.indexOf(courant);

  return (
    <div ref={defile} onScroll={infini ? allonger : undefined} className={`shrink-0 overflow-x-auto rounded-xl border border-bord-2 bg-surface ${infini ? "@container" : ""}`}>
      <div className={`relative ${infini ? "w-max min-w-full" : "min-w-[64rem]"}`}>
        {/* Le fond : un trait par semaine (par mois quand la grille est dense), et la semaine en cours surlignée. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 grid" style={gabarit(nb, colonneSemaine)}>
          <div />
          {lundis.map((l, i) => {
            const trait = !dense || i === 0 || mois(l) !== mois(lundis[i - 1]);
            return <div key={l} className={`${trait ? "border-l border-bord-faible" : ""} ${i === iCourant ? (dense ? "bg-accent/45" : "bg-accent-voile") : ""}`} />;
          })}
        </div>

        {dense ? <EnteteMois lundis={lundis} enteteColonne={enteteColonne} colonne={colonneSemaine} /> : <EnteteSemaines lundis={lundis} iCourant={iCourant} enteteColonne={enteteColonne} colonne={colonneSemaine} />}

        {lignes.length === 0 && vide ? <div className="relative px-4 py-14 text-center">{vide}</div> : null}

        {lignes.map((ligne) => {
          const b = ligne.barre;
          const visible = b && b.fin >= debut && b.debut <= fin;
          const parSemaine = new Map<string, Jalon[]>();
          for (const j of ligne.jalons) if (j.semaine >= debut && j.semaine <= fin) parSemaine.set(j.semaine, [...(parSemaine.get(j.semaine) ?? []), j]);

          const hauteur = ligne.style === "projet" ? "h-14" : ligne.style === "titre" ? "h-12" : "h-10";
          const epaisseur = ligne.style === "projet" ? "h-7" : ligne.style === "titre" ? "h-2" : "h-6";

          let barre: ReactNode = null;
          let reperes: ReactNode = null;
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
            const classes = `@container relative mx-px flex min-w-0 items-center self-center overflow-hidden rounded-md text-left ${ligne.style === "titre" ? "" : "border"} ${epaisseur}`;
            const titre = `${ligne.libelle} · ${libelleSemaine(b.debut)} → ${libelleSemaine(b.fin)}`;
            // En mois, les Jalons d'un Projet se serrent sur sa barre : un texte dessous ne se lirait pas.
            const texte = ligne.etiquette && ligne.style !== "titre" && !(dense && ligne.jalons.length) ? (
              // Écrit seulement si la barre a la place de dire quelque chose d'utile.
              // Un Jalon posé sur la première semaine recouvrirait le début du texte : on le laisse passer.
              <span className={`hidden truncate pr-2 text-[12.5px] ${!coupeAvant && ligne.jalons.some((j) => j.semaine === b.debut) ? (dense ? "pl-4" : "pl-8") : "pl-2"} font-medium leading-none text-texte @min-[4.5rem]:block`}>{ligne.etiquette}</span>
            ) : null;
            if (ligne.lien) {
              barre = <Link href={ligne.lien} scroll={false} className={`${classes} hover:brightness-110`} style={style} title={titre} aria-label={titre}>{texte}</Link>;
            } else if (ligne.phase) {
              barre = (
                <BullePhase phase={ligne.phase}>
                  <button type="button" className={`${classes} cursor-pointer hover:brightness-125 focus-visible:outline-2 focus-visible:outline-accent`} style={style} title={`Modifier · ${titre}`} aria-label={`Modifier la phase ${titre}`}>{texte}</button>
                </BullePhase>
              );
            } else {
              barre = <div className={classes} style={style} title={titre}>{texte}</div>;
            }
            reperes = (ligne.reperes ?? [])
              .filter((l) => l > b.debut && l <= b.fin && l >= debut && l <= fin)
              .map((l) => (
                <div key={`r-${l}`} aria-hidden className={`pointer-events-none relative z-[5] w-px self-center justify-self-start ${epaisseur}`}
                  style={{ gridColumn: `${colonne(l)} / span 1`, gridRow: 1, background: `color-mix(in oklch, ${ligne.couleur} 70%, transparent)` }} />
              ));
          } else if (b) {
            barre = (
              <div className={`self-center px-3 text-[12.5px] text-texte-faible ${b.fin < debut || infini ? "text-left" : "text-right"}`} style={{ gridColumn: "2 / -1", gridRow: 1 }}>
                {b.fin < debut ? `← terminé le ${dateLisible(b.fin)}` : `commence le ${dateLisible(b.debut)} →`}
              </div>
            );
          } else if (ligne.style !== "titre") {
            barre = (
              <div className="self-center px-3 text-[12.5px] text-texte-faible" style={{ gridColumn: "2 / -1", gridRow: 1 }}>
                Pas encore de dates.{" "}
                {ligne.fiche && <Link href={ligne.fiche} className="text-texte-sourd underline-offset-2 hover:text-texte hover:underline">Ajouter des phases →</Link>}
              </div>
            );
          }

          return (
            <div key={ligne.cle} className={`group/ligne relative grid border-b border-bord-faible last:border-b-0 ${hauteur} ${ligne.attenue ? "opacity-55 hover:opacity-100" : ""} ${ligne.enfant ? "bg-surface-2/60" : ""}`} style={gabarit(nb, colonneSemaine)}>
              <div className={`sticky left-0 z-20 flex min-w-0 items-center px-4 ${ligne.enfant ? "bg-surface-2" : "bg-surface"}`} style={{ gridColumn: 1, gridRow: 1 }}>
                {ligne.entete}
              </div>
              {barre}
              {reperes}
              {[...parSemaine].map(([semaine, js]) => (
                <div key={semaine} className="relative z-10 flex items-center justify-center gap-0.5 self-center" style={{ gridColumn: `${colonne(semaine)} / span 1`, gridRow: 1 }}>
                  {js.map((j) => {
                    const forme = <FormeJalon type={j.type} couleur={ligne.couleur} taille={ligne.style === "phase" || dense ? 11 : 13} />;
                    const bulle = <Infobulle jalon={j} aDroite={ecartSemaines(semaine, fin) < 4} />;
                    const nom = `${nomTypeJalon(j.type)} : ${j.nom}, ${libelleSemaine(semaine)}`;
                    const classes = "group/jalon relative flex items-center justify-center rounded-sm p-0.5 hover:scale-125 transition-transform focus-visible:outline-2 focus-visible:outline-accent";
                    if (ligne.jalonsModifiables) {
                      return (
                        <BulleJalon key={j.id} jalon={j}>
                          <button type="button" className={`${classes} cursor-pointer`} aria-label={`Modifier le jalon ${nom}`}>{forme}{bulle}</button>
                        </BulleJalon>
                      );
                    }
                    // Sur la vue agence, un clic sur un jalon fait comme un clic sur sa barre : il déplie le Projet.
                    if (ligne.lien) return <Link key={j.id} href={ligne.lien} scroll={false} className={classes} aria-label={nom}>{forme}{bulle}</Link>;
                    return <span key={j.id} className={classes} aria-label={nom}>{forme}{bulle}</span>;
                  })}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
