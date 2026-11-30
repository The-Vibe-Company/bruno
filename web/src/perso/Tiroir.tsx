"use client";
import { useEffect, useRef, useState } from "react";
import type { PersoLu } from "@/api/perso";

/**
 * Le tiroir Perso : ce que je veux me rappeler, et que moi seul vois. Il s'ouvre depuis le rail
 * ou d'une touche, sur n'importe quelle page — on note une chose perso en plein Daily sans
 * quitter l'écran. Il ne couvre pas la page d'un voile : on continue de travailler à côté.
 *
 * La liste se charge à la première ouverture, puis vit ici : le rail ne se re-rend pas d'une
 * page à l'autre, le tiroir non plus.
 */
export function Tiroir({ ouvert, onFermer }: { ouvert: boolean; onFermer: () => void }) {
  const [lignes, setLignes] = useState<PersoLu[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [texte, setTexte] = useState("");
  const saisie = useRef<HTMLInputElement>(null);
  // Ce qu'on a noté ou retiré pendant que la liste se chargeait : la réponse, partie avant,
  // ne le connaît pas, et l'écraserait. On le garde par-dessus.
  const pendant = useRef({ notees: new Set<string>(), retirees: new Set<string>() });

  useEffect(() => {
    if (!ouvert) return;
    saisie.current?.focus();
    // On relit à chaque ouverture : l'iPhone ou un agent a pu écrire entre-temps.
    let annule = false;
    pendant.current = { notees: new Set(), retirees: new Set() };
    fetch("/api/perso").then(async (r) => {
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message ?? `Erreur ${r.status}`);
      const serveur: PersoLu[] = await r.json();
      if (annule) return;
      const { notees, retirees } = pendant.current;
      setLignes((avant) => {
        const connues = new Set(serveur.map((l) => l.id));
        const ici = (avant ?? []).filter((l) => notees.has(l.id) && !connues.has(l.id));
        return ranger([...serveur.filter((l) => !retirees.has(l.id)), ...ici]);
      });
    }).catch((e) => { if (!annule) setErreur((e as Error).message); });
    return () => { annule = true; };
  }, [ouvert]);

  useEffect(() => {
    if (!ouvert) return;
    const echap = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) onFermer(); };
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  }, [ouvert, onFermer]);

  async function appeler(url: string, init: RequestInit, avant: PersoLu[] | null) {
    setErreur(null);
    try {
      const r = await fetch(url, { ...init, headers: { "content-type": "application/json" } });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message ?? `Erreur ${r.status}`);
      return r.status === 204 ? null : await r.json();
    } catch (e) {
      setErreur((e as Error).message);
      setLignes(avant);
      return null;
    }
  }

  async function ajouter() {
    const t = texte.trim();
    if (!t) return;
    setTexte("");
    const provisoire: PersoLu = { id: `provisoire-${crypto.randomUUID()}`, texte: t, faitLe: null, createdAt: new Date().toISOString() };
    const avant = lignes;
    pendant.current.notees.add(provisoire.id);
    // À la fin de ce qui reste à faire, avant le coché : là où le serveur la rangera.
    setLignes((l) => { const x = l ?? []; const i = x.findIndex((y) => y.faitLe); return i < 0 ? [...x, provisoire] : [...x.slice(0, i), provisoire, ...x.slice(i)]; });
    const cree: PersoLu | null = await appeler("/api/perso", { method: "POST", body: JSON.stringify({ texte: t }) }, avant);
    if (cree) {
      pendant.current.notees.add(cree.id);
      setLignes((l) => (l ?? []).map((x) => (x.id === provisoire.id ? cree : x)));
    }
  }

  async function cocher(ligne: PersoLu) {
    const fait = !ligne.faitLe;
    const avant = lignes;
    setLignes((l) => ranger((l ?? []).map((x) => (x.id === ligne.id ? { ...x, faitLe: fait ? new Date().toISOString() : null } : x))));
    await appeler(`/api/perso/${ligne.id}`, { method: "PATCH", body: JSON.stringify({ fait }) }, avant);
  }

  async function reformuler(ligne: PersoLu, nouveau: string) {
    const t = nouveau.trim();
    if (!t || t === ligne.texte) return;
    const avant = lignes;
    setLignes((l) => (l ?? []).map((x) => (x.id === ligne.id ? { ...x, texte: t } : x)));
    await appeler(`/api/perso/${ligne.id}`, { method: "PATCH", body: JSON.stringify({ texte: t }) }, avant);
  }

  async function retirer(ligne: PersoLu) {
    const avant = lignes;
    pendant.current.retirees.add(ligne.id);
    setLignes((l) => (l ?? []).filter((x) => x.id !== ligne.id));
    await appeler(`/api/perso/${ligne.id}`, { method: "DELETE" }, avant);
  }

  async function vider() {
    const avant = lignes;
    setLignes((l) => (l ?? []).filter((x) => !x.faitLe));
    await appeler("/api/perso/cochees", { method: "DELETE" }, avant);
  }

  if (!ouvert) return null;
  const aFaire = (lignes ?? []).filter((l) => !l.faitLe);
  const cochees = (lignes ?? []).filter((l) => l.faitLe);

  return (
    <aside role="complementary" aria-label="Perso" data-state="open"
      className="anime-panneau fixed inset-y-0 right-0 z-40 flex w-[340px] max-w-[100vw] flex-col border-l border-bord-fort bg-surface shadow-[0_20px_60px_rgb(0_0_0/0.25)]">
      <header className="flex h-12 flex-none items-center gap-2 border-b border-bord-2 px-4">
        <Cadenas />
        <h2 className="text-[15px] font-medium tracking-tight">Perso</h2>
        <span className="text-[12px] text-texte-faible">Toi seul la vois</span>
        <div className="flex-1" />
        <button onClick={onFermer} aria-label="Fermer Perso" title="Fermer (Échap)"
          className="flex h-7 w-7 items-center justify-center rounded-md text-texte-faible hover:bg-surface-2 hover:text-texte">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" /></svg>
        </button>
      </header>

      <form className="flex-none px-4 pt-3" onSubmit={(e) => { e.preventDefault(); ajouter(); }}>
        <input ref={saisie} value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={500}
          placeholder="Rappeler le garagiste" aria-label="Noter une ligne perso"
          className="h-9 w-full rounded-lg border border-bord-2 bg-fond px-3 text-[14px] outline-none placeholder:text-texte-tres-faible focus:border-accent" />
      </form>

      {erreur && (
        <p role="alert" className="mx-4 mt-3 rounded-lg border border-bloque/40 bg-bloque-voile px-3 py-2 text-[13px]">
          {erreur} <button className="ml-2 underline" onClick={() => setErreur(null)}>ok</button>
        </p>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-2">
        {lignes === null && !erreur && <p className="py-3 text-[13.5px] text-texte-faible">…</p>}
        {lignes !== null && lignes.length === 0 && (
          <p className="py-3 text-[13.5px] leading-relaxed text-texte-faible">
            Ce que tu veux te rappeler sans en faire une Tâche : personne d’autre ne le voit.
          </p>
        )}
        <ul>{aFaire.map((l) => <Ligne key={l.id} ligne={l} onCocher={cocher} onReformuler={reformuler} onRetirer={retirer} />)}</ul>
        {cochees.length > 0 && (
          <>
            <div className="mt-4 flex items-center gap-2 text-[12px] text-texte-faible">
              <span>Fait · {cochees.length}</span>
              <div className="flex-1" />
              <button onClick={vider} className="hover:text-texte hover:underline">Retirer le coché</button>
            </div>
            <ul>{cochees.map((l) => <Ligne key={l.id} ligne={l} onCocher={cocher} onReformuler={reformuler} onRetirer={retirer} />)}</ul>
          </>
        )}
      </div>
    </aside>
  );
}

/** Le reste à faire d'abord, dans l'ordre noté ; le coché ensuite, le plus récent en haut — comme le serveur. */
function ranger(l: PersoLu[]): PersoLu[] {
  const aFaire = l.filter((x) => !x.faitLe).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const faites = l.filter((x) => x.faitLe).sort((a, b) => b.faitLe!.localeCompare(a.faitLe!));
  return [...aFaire, ...faites];
}

function Ligne({ ligne, onCocher, onReformuler, onRetirer }: {
  ligne: PersoLu;
  onCocher: (l: PersoLu) => void; onReformuler: (l: PersoLu, t: string) => void; onRetirer: (l: PersoLu) => void;
}) {
  const [edition, setEdition] = useState(false);
  const fait = !!ligne.faitLe;
  const provisoire = ligne.id.startsWith("provisoire-");
  return (
    <li className="group flex items-start gap-2.5 border-b border-bord-2 py-2 last:border-b-0">
      <button onClick={() => onCocher(ligne)} disabled={provisoire} role="checkbox" aria-checked={fait} aria-label={fait ? `Décocher « ${ligne.texte} »` : `Cocher « ${ligne.texte} »`}
        className={`mt-[3px] flex h-[15px] w-[15px] flex-none items-center justify-center rounded-[4px] border-[1.5px] ${fait ? "border-accent bg-accent text-sur-accent" : "border-texte-tres-faible hover:border-accent"}`}>
        {fait && <svg width="9" height="9" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 5.2l2 2 4-4.4" /></svg>}
      </button>
      {edition ? (
        <input autoFocus defaultValue={ligne.texte} maxLength={500} aria-label="Reformuler"
          onBlur={(e) => { setEdition(false); onReformuler(ligne, e.target.value); }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            // Échap annule la saisie, pas le tiroir.
            if (e.key === "Escape") { e.preventDefault(); setEdition(false); }
          }}
          className="min-w-0 flex-1 rounded border border-accent bg-fond px-1 text-[14px] leading-[21px] outline-none" />
      ) : (
        <button onClick={() => !provisoire && setEdition(true)} title="Reformuler"
          className={`min-w-0 flex-1 cursor-text break-words text-left text-[14px] leading-[21px] ${fait ? "text-texte-faible line-through" : "text-texte"}`}>
          {ligne.texte}
        </button>
      )}
      <button onClick={() => onRetirer(ligne)} disabled={provisoire} aria-label={`Retirer « ${ligne.texte} »`} title="Retirer"
        className="mt-px flex h-5 w-5 flex-none items-center justify-center rounded text-texte-faible opacity-0 hover:bg-surface-2 hover:text-texte focus:opacity-100 group-hover:opacity-100">
        <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" /></svg>
      </button>
    </li>
  );
}

/** Le cadenas : ce qui est derrière n'est qu'à moi. */
export function Cadenas({ taille = 16 }: { taille?: number }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="3" y="8" width="12" height="8.5" rx="2" />
      <path d="M5.75 8V5.75a3.25 3.25 0 0 1 6.5 0V8" />
      <circle cx="9" cy="12.25" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
