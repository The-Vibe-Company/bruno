"use client";
import * as Popover from "@radix-ui/react-popover";
import { useState, type ReactNode } from "react";
import type { Jalon, Phase } from "@/api/planning";
import { appel, bouton, champ, Enregistrer, Erreur, lire, useAction, useModifie } from "./Editeur";
import { TYPES_JALON } from "./FormeJalon";

/**
 * Modifier une Phase ou un Jalon là où on le voit : un clic sur sa barre ou sur sa forme ouvre
 * une bulle. Plus besoin de descendre chercher la bonne ligne dans la liste.
 */
function Bulle({ titre, children, contenu }: { titre: string; children: ReactNode; contenu: (fermer: () => void) => ReactNode }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <Popover.Root open={ouvert} onOpenChange={setOuvert}>
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="bottom" align="start" sideOffset={6} collisionPadding={12}
          className="anime-bulle z-50 w-[22rem] rounded-xl border border-bord-fort bg-surface p-4 shadow-[0_20px_60px_rgb(0_0_0/0.35)] outline-none">
          <div className="mb-3 text-[12px] font-medium uppercase tracking-wide text-texte-faible">{titre}</div>
          {contenu(() => setOuvert(false))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

const etiquette = "flex flex-col gap-1 text-[12.5px] text-texte-sourd";

/** Supprimer en deux temps, dans la bulle même : une boîte de confirmation par-dessus la fermerait. */
function SupprimerEnLigne({ onConfirmer, enCours }: { onConfirmer: () => void; enCours: boolean }) {
  const [sur, setSur] = useState(false);
  if (!sur) return <button type="button" onClick={() => setSur(true)} className="h-9 px-2 text-[13.5px] text-texte-faible hover:text-bloque">Supprimer</button>;
  return (
    <span className="flex items-center gap-1">
      <button type="button" disabled={enCours} onClick={onConfirmer} className="h-9 rounded-lg bg-bloque px-3 text-[13.5px] font-medium text-sur-accent disabled:opacity-50">Supprimer pour de bon</button>
      <button type="button" onClick={() => setSur(false)} className="h-9 px-2 text-[13px] text-texte-sourd hover:text-texte">Non</button>
    </span>
  );
}

function FormulairePhase({ phase, fermer }: { phase: Phase; fermer: () => void }) {
  const { agir, erreur, enCours } = useAction();
  const { ref, modifie, surChange } = useModifie();
  return (
    <form ref={ref} onChange={surChange} className="flex flex-col gap-3"
      onSubmit={async (e) => { e.preventDefault(); const d = lire(e); if (await agir(() => appel(`/api/phases/${phase.id}`, "PUT", d))) fermer(); }}>
      <label className={etiquette}>Nom
        <input name="nom" defaultValue={phase.nom} required maxLength={80} autoFocus className={champ} />
      </label>
      <div className="flex items-end gap-2">
        <label className={`${etiquette} flex-1`}>Début
          <input name="debut" type="date" defaultValue={phase.debut} required className={champ} />
        </label>
        <span className="pb-2 text-texte-faible">→</span>
        <label className={`${etiquette} flex-1`}>Fin
          <input name="fin" type="date" defaultValue={phase.fin} required className={champ} />
        </label>
      </div>
      <Erreur texte={erreur} />
      <div className="flex items-center gap-2">
        <Enregistrer modifie={modifie} enCours={enCours} />
        <button type="button" onClick={fermer} className={bouton}>Fermer</button>
        <span className="flex-1" />
        <SupprimerEnLigne enCours={enCours} onConfirmer={async () => { if (await agir(() => appel(`/api/phases/${phase.id}`, "DELETE"))) fermer(); }} />
      </div>
    </form>
  );
}

function FormulaireJalon({ jalon, fermer }: { jalon: Jalon; fermer: () => void }) {
  const { agir, erreur, enCours } = useAction();
  const { ref, modifie, surChange } = useModifie();
  return (
    <form ref={ref} onChange={surChange} className="flex flex-col gap-3"
      onSubmit={async (e) => { e.preventDefault(); const d = lire(e); if (await agir(() => appel(`/api/jalons/${jalon.id}`, "PUT", d))) fermer(); }}>
      <label className={etiquette}>Nom
        <input name="nom" defaultValue={jalon.nom} required maxLength={80} autoFocus className={champ} />
      </label>
      <div className="flex items-end gap-2">
        <label className={`${etiquette} flex-1`}>Type
          <select name="type" defaultValue={jalon.type} className={champ}>
            {TYPES_JALON.map((t) => <option key={t.cle} value={t.cle}>{t.nom}</option>)}
          </select>
        </label>
        <label className={`${etiquette} w-40`}>Semaine
          <input name="semaine" type="date" defaultValue={jalon.semaine} required className={champ} />
        </label>
      </div>
      <Erreur texte={erreur} />
      <div className="flex items-center gap-2">
        <Enregistrer modifie={modifie} enCours={enCours} />
        <button type="button" onClick={fermer} className={bouton}>Fermer</button>
        <span className="flex-1" />
        <SupprimerEnLigne enCours={enCours} onConfirmer={async () => { if (await agir(() => appel(`/api/jalons/${jalon.id}`, "DELETE"))) fermer(); }} />
      </div>
    </form>
  );
}

export function BullePhase({ phase, children }: { phase: Phase; children: ReactNode }) {
  return <Bulle titre="Phase" contenu={(fermer) => <FormulairePhase phase={phase} fermer={fermer} />}>{children}</Bulle>;
}

export function BulleJalon({ jalon, children }: { jalon: Jalon; children: ReactNode }) {
  return <Bulle titre="Jalon" contenu={(fermer) => <FormulaireJalon jalon={jalon} fermer={fermer} />}>{children}</Bulle>;
}

/**
 * Masquer un Projet du Planning, ou l'y remettre. Sans dialogue : rien ne se perd, et le geste
 * inverse est toujours à portée (« Projets masqués » en bas du Planning).
 */
export function BasculeMasque({ projetId, auPlanning, variante = "bouton" }: { projetId: string; auPlanning: boolean; variante?: "bouton" | "icone" }) {
  const { agir, erreur, enCours } = useAction();
  const basculer = () => agir(() => appel(`/api/planning/${projetId}`, "PATCH", { auPlanning: !auPlanning }));
  const libelle = auPlanning ? "Masquer du Planning" : "Remettre au Planning";
  if (variante === "icone") {
    return (
      <button type="button" disabled={enCours} onClick={basculer} aria-label={libelle} title={libelle}
        className="flex h-7 flex-none items-center gap-1.5 rounded-md px-1.5 text-[12.5px] text-texte-faible opacity-0 hover:bg-surface-2 hover:text-texte focus-visible:opacity-100 group-hover/ligne:opacity-100 disabled:opacity-50">
        {auPlanning ? <OeilBarre /> : <>Réafficher</>}
      </button>
    );
  }
  return (
    <span className="flex items-center gap-2">
      <button type="button" disabled={enCours} onClick={basculer} className="flex h-8 items-center gap-1.5 rounded-lg border border-bord-fort px-3 text-[13.5px] text-texte-2 hover:bg-surface-2 disabled:opacity-50">
        {auPlanning && <OeilBarre />}{libelle}
      </button>
      {erreur && <span role="alert" className="text-[13px] text-bloque">{erreur}</span>}
    </span>
  );
}

function OeilBarre() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden>
      <path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8 12.1 12.5 8 12.5 1.5 8 1.5 8Z" />
      <circle cx="8" cy="8" r="2" />
      <path d="M2.5 2.5l11 11" />
    </svg>
  );
}
