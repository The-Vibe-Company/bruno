"use client";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import type { Jalon, Phase } from "@/api/planning";
import { FormeJalon, TYPES_JALON } from "./FormeJalon";

/**
 * Les Phases et les Jalons d'un Projet, modifiables sur place. Chaque ligne est un petit
 * formulaire : on change, on enregistre. N'importe quel jour convient, le serveur le ramène
 * au lundi de sa semaine.
 */
export async function appel(chemin: string, method: string, corps?: unknown) {
  const r = await fetch(chemin, { method, headers: corps ? { "content-type": "application/json" } : undefined, body: corps ? JSON.stringify(corps) : undefined });
  if (!r.ok) {
    const e = (await r.json().catch(() => ({}))) as { message?: string; details?: { message: string }[] };
    throw new Error(e.details?.[0]?.message ?? e.message ?? `Erreur ${r.status}`);
  }
}

export const champ = "h-9 rounded-lg border border-bord-fort bg-fond px-2.5 text-[14px] outline-none focus:border-accent";
export const bouton = "h-9 rounded-lg border border-bord-fort px-3 text-[13.5px] text-texte-2 hover:bg-surface-2 disabled:opacity-50";
export const boutonAccent = "h-9 rounded-lg bg-accent px-3 text-[13.5px] font-medium text-sur-accent hover:bg-accent-survol disabled:opacity-50";

export function useAction() {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  const agir = async (fn: () => Promise<void>) => {
    setErreur(null);
    try { await fn(); demarrer(() => router.refresh()); return true; }
    catch (e) { setErreur((e as Error).message); return false; }
  };
  return { agir, erreur, enCours };
}

export const lire = (e: FormEvent<HTMLFormElement>) => Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;

const photo = (f: HTMLFormElement) => [...new FormData(f).entries()].map(([k, v]) => `${k}=${v}`).join("&");

/**
 * Le formulaire a-t-il changé depuis qu'il s'est ouvert ? « Enregistrer » ne s'allume qu'alors :
 * dix-sept boutons allumés en permanence ne disaient pas lequel avait quelque chose à enregistrer.
 * Revenir à la valeur de départ l'éteint de nouveau.
 */
export function useModifie() {
  const ref = useRef<HTMLFormElement>(null);
  const depart = useRef("");
  const [modifie, setModifie] = useState(false);
  useEffect(() => { if (ref.current) depart.current = photo(ref.current); }, []);
  const surChange = () => { if (ref.current) setModifie(photo(ref.current) !== depart.current); };
  return { ref, modifie, surChange };
}

/** « Enregistrer », éteint tant que rien n'a changé, à l'accent dès qu'il y a quelque chose à garder. */
export function Enregistrer({ modifie, enCours }: { modifie: boolean; enCours: boolean }) {
  return (
    <button type="submit" disabled={!modifie || enCours} className={modifie ? boutonAccent : `${bouton} disabled:opacity-40`}>
      {enCours ? "…" : "Enregistrer"}
    </button>
  );
}

export function Editeur({ projetId, phases, jalons, couleur }: { projetId: string; phases: Phase[]; jalons: Jalon[]; couleur: string }) {
  return (
    <div className="flex flex-col gap-6">
      <Section titre="Phases" vide={phases.length === 0 ? "Aucune phase pour l’instant." : null}>
        {phases.map((p) => <LignePhase key={`${p.id}-${p.nom}-${p.debut}-${p.fin}`} phase={p} />)}
        <NouvellePhase projetId={projetId} />
      </Section>
      <Section titre="Jalons" vide={jalons.length === 0 ? "Aucun jalon pour l’instant." : null}>
        {jalons.map((j) => <LigneJalon key={`${j.id}-${j.nom}-${j.type}-${j.semaine}`} jalon={j} couleur={couleur} />)}
        <NouveauJalon projetId={projetId} />
      </Section>
    </div>
  );
}

function Section({ titre, vide, children }: { titre: string; vide: string | null; children: ReactNode }) {
  return (
    <section>
      <header className="border-b border-accent pb-2.5"><h2 className="text-[17px] font-medium tracking-tight">{titre}</h2></header>
      {vide && <p className="py-3 text-[13.5px] text-texte-faible">{vide}</p>}
      <div className="flex flex-col">{children}</div>
    </section>
  );
}

export function Erreur({ texte }: { texte: string | null }) {
  return texte ? <p role="alert" className="basis-full text-[13px] text-bloque">{texte}</p> : null;
}

function LignePhase({ phase }: { phase: Phase }) {
  const { agir, erreur, enCours } = useAction();
  const { ref, modifie, surChange } = useModifie();
  return (
    <form ref={ref} onChange={surChange} id={`phase-${phase.id}`} className="flex scroll-mt-20 flex-wrap items-center gap-2 border-b border-bord-2 py-2.5"
      onSubmit={(e) => { e.preventDefault(); const d = lire(e); agir(() => appel(`/api/phases/${phase.id}`, "PUT", d)); }}>
      <input name="nom" defaultValue={phase.nom} required maxLength={80} aria-label="Nom de la phase" className={`${champ} min-w-48 flex-1`} />
      <input name="debut" type="date" defaultValue={phase.debut} required aria-label="Début" className={`${champ} w-40`} />
      <span className="text-texte-faible">→</span>
      <input name="fin" type="date" defaultValue={phase.fin} required aria-label="Fin" className={`${champ} w-40`} />
      <Enregistrer modifie={modifie} enCours={enCours} />
      <Supprimer quoi={`la phase « ${phase.nom} »`} onConfirmer={() => agir(() => appel(`/api/phases/${phase.id}`, "DELETE"))} />
      <Erreur texte={erreur} />
    </form>
  );
}

function NouvellePhase({ projetId }: { projetId: string }) {
  const { agir, erreur, enCours } = useAction();
  return (
    <form className="mt-3 flex flex-wrap items-end gap-2 rounded-lg bg-surface-2 p-3"
      onSubmit={async (e) => { e.preventDefault(); const f = e.currentTarget; if (await agir(() => appel("/api/phases", "POST", { ...lire(e), projetId }))) f.reset(); }}>
      <label className="flex min-w-48 flex-1 flex-col gap-1 text-[12.5px] text-texte-sourd">Nouvelle phase
        <input name="nom" required maxLength={80} placeholder="Lot 1 · Cadrage" className={champ} />
      </label>
      <label className="flex flex-col gap-1 text-[12.5px] text-texte-sourd">Semaine de début
        <input name="debut" type="date" required className={`${champ} w-40`} />
      </label>
      <label className="flex flex-col gap-1 text-[12.5px] text-texte-sourd">Semaine de fin
        <input name="fin" type="date" required className={`${champ} w-40`} />
      </label>
      <button type="submit" disabled={enCours} className={boutonAccent}>Ajouter</button>
      <Erreur texte={erreur} />
      <p className="basis-full text-[12px] text-texte-faible">N’importe quel jour convient : il est ramené au lundi de sa semaine.</p>
    </form>
  );
}

function LigneJalon({ jalon, couleur }: { jalon: Jalon; couleur: string }) {
  const { agir, erreur, enCours } = useAction();
  const { ref, modifie, surChange } = useModifie();
  return (
    <form ref={ref} onChange={surChange} id={`jalon-${jalon.id}`} className="flex scroll-mt-20 flex-wrap items-center gap-2 border-b border-bord-2 py-2.5"
      onSubmit={(e) => { e.preventDefault(); const d = lire(e); agir(() => appel(`/api/jalons/${jalon.id}`, "PUT", d)); }}>
      <FormeJalon type={jalon.type} couleur={couleur} />
      <input name="nom" defaultValue={jalon.nom} required maxLength={80} aria-label="Nom du jalon" className={`${champ} min-w-48 flex-1`} />
      <select name="type" defaultValue={jalon.type} aria-label="Type" className={`${champ} w-48`}>
        {TYPES_JALON.map((t) => <option key={t.cle} value={t.cle}>{t.nom}</option>)}
      </select>
      <input name="semaine" type="date" defaultValue={jalon.semaine} required aria-label="Semaine" className={`${champ} w-40`} />
      <Enregistrer modifie={modifie} enCours={enCours} />
      <Supprimer quoi={`le jalon « ${jalon.nom} »`} onConfirmer={() => agir(() => appel(`/api/jalons/${jalon.id}`, "DELETE"))} />
      <Erreur texte={erreur} />
    </form>
  );
}

function NouveauJalon({ projetId }: { projetId: string }) {
  const { agir, erreur, enCours } = useAction();
  return (
    <form className="mt-3 flex flex-wrap items-end gap-2 rounded-lg bg-surface-2 p-3"
      onSubmit={async (e) => { e.preventDefault(); const f = e.currentTarget; if (await agir(() => appel("/api/jalons", "POST", { ...lire(e), projetId }))) f.reset(); }}>
      <label className="flex min-w-48 flex-1 flex-col gap-1 text-[12.5px] text-texte-sourd">Nouveau jalon
        <input name="nom" required maxLength={80} placeholder="Mise en ligne" className={champ} />
      </label>
      <label className="flex flex-col gap-1 text-[12.5px] text-texte-sourd">Type
        <select name="type" className={`${champ} w-48`}>
          {TYPES_JALON.map((t) => <option key={t.cle} value={t.cle}>{t.nom}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-[12.5px] text-texte-sourd">Semaine
        <input name="semaine" type="date" required className={`${champ} w-40`} />
      </label>
      <button type="submit" disabled={enCours} className={boutonAccent}>Ajouter</button>
      <Erreur texte={erreur} />
    </form>
  );
}

function Supprimer({ quoi, onConfirmer }: { quoi: string; onConfirmer: () => void }) {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger asChild>
        <button type="button" className="h-9 px-2 text-[13.5px] text-texte-faible hover:text-bloque">Supprimer</button>
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="anime-voile fixed inset-0 bg-fond-page/60" />
        <AlertDialog.Content className="anime-boite fixed left-1/2 top-1/2 w-[400px] max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-bord bg-surface p-5 shadow-2xl outline-none">
          <AlertDialog.Title className="text-lg font-semibold tracking-tight">Supprimer {quoi} ?</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-[14.5px] text-texte-sourd">C’est définitif.</AlertDialog.Description>
          <div className="mt-5 flex justify-end gap-2">
            <AlertDialog.Cancel asChild><button className="h-10 rounded-lg border border-bord-fort px-4 text-[14.5px]">Annuler</button></AlertDialog.Cancel>
            <AlertDialog.Action asChild><button onClick={onConfirmer} className="h-10 rounded-lg bg-bloque px-4 text-[14.5px] font-medium text-sur-accent">Supprimer</button></AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

/** Terminé = Projet désactivé, comme dans les Réglages : il quitte le Planning et le bandeau, rien ne se perd. */
export function BasculeTermine({ projetId, actif }: { projetId: string; actif: boolean }) {
  const { agir, erreur, enCours } = useAction();
  return (
    <span className="flex items-center gap-2">
      <button disabled={enCours} onClick={() => agir(() => appel(`/api/projets/${projetId}`, "PATCH", { actif: !actif }))} className="h-8 rounded-lg border border-bord-fort px-3 text-[13.5px] text-texte-2 hover:bg-surface-2 disabled:opacity-50">
        {actif ? "Marquer terminé" : "Remettre en cours"}
      </button>
      {erreur && <span role="alert" className="text-[13px] text-bloque">{erreur}</span>}
    </span>
  );
}
