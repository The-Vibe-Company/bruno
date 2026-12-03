"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PALETTE } from "@/reglages/palette";

/**
 * Créer un Projet depuis le Planning. C'est un Projet de Bruno comme un autre : il apparaît aussi
 * dans les Réglages et dans le bandeau. On l'ouvre ensuite pour lui donner ses Phases et ses Jalons.
 */
export function NouveauProjet() {
  const router = useRouter();
  const [, demarrer] = useTransition();
  const [ouvert, setOuvert] = useState(false);
  const [nom, setNom] = useState("");
  const [couleur, setCouleur] = useState(PALETTE[1]);
  const [erreur, setErreur] = useState<string | null>(null);

  if (!ouvert) {
    return (
      <button onClick={() => setOuvert(true)} className="h-8 rounded-lg bg-accent px-3 text-[13.5px] font-medium text-sur-accent hover:bg-accent-survol">
        + Nouveau projet
      </button>
    );
  }
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setErreur(null);
        const r = await fetch("/api/projets", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nom: nom.trim(), couleur }) });
        if (!r.ok) { setErreur((await r.json().catch(() => ({}))).message ?? `Erreur ${r.status}`); return; }
        setNom("");
        setOuvert(false);
        demarrer(() => router.refresh());
      }}
    >
      <span className="flex gap-1" role="radiogroup" aria-label="Couleur">
        {PALETTE.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={couleur === c} aria-label={c} onClick={() => setCouleur(c)}
            className={`h-4 w-4 rounded-full ring-offset-2 ring-offset-fond ${couleur === c ? "ring-2 ring-texte" : ""}`} style={{ background: c }} />
        ))}
      </span>
      <input autoFocus value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Nom du projet" aria-label="Nom du projet" maxLength={40}
        className="h-8 w-56 rounded-lg border border-bord-fort bg-fond px-2.5 text-[14px] outline-none focus:border-accent" />
      <button type="submit" disabled={!nom.trim()} className="h-8 rounded-lg bg-accent px-3 text-[13.5px] font-medium text-sur-accent disabled:opacity-50">Créer</button>
      <button type="button" onClick={() => { setOuvert(false); setErreur(null); }} className="h-8 px-1.5 text-[13px] text-texte-sourd hover:text-texte">Annuler</button>
      {erreur && <span role="alert" className="text-[13px] text-bloque">{erreur}</span>}
    </form>
  );
}
