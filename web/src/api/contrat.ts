/**
 * Le contrat de l'API — et sa seule source de vérité.
 *
 * L'ADR 0001 prévoit un contrat OpenAPI dont sont dérivés le client Swift et les types du web,
 * en prévenant qu'un fichier écrit après coup ne sert à rien. D'où ce choix : les schémas
 * ci-dessous sont **ceux que les routes utilisent pour valider** les requêtes. L'OpenAPI est
 * produit à partir d'eux (`/api/openapi.json`), donc il ne peut pas mentir sur ce que
 * l'API accepte réellement.
 */
import { z } from "zod";

export const Bucket = z.enum(["a_trier", "sur_le_feu", "a_venir", "idees"]);
export const Statut = z.enum(["a_faire", "en_cours", "bloque"]);
export const EtatTerminal = z.enum(["termine", "abandonne"]);

const uuid = z.string().uuid();
/** Une date simple, sans heure ni fuseau : un Engagement est un jour, pas un instant. */
const jour = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Attendu : AAAA-MM-JJ");

export const Tache = z.object({
  id: uuid,
  titre: z.string(),
  notes: z.string().nullable(),
  transcriptionBrute: z.string().nullable(),
  bucket: Bucket,
  statut: Statut.nullable(),
  rang: z.string(),
  assigneId: uuid.nullable(),
  aidantIds: z.array(uuid),
  engagement: jour.nullable(),
  reportsCount: z.number().int(),
  raisonBlocage: z.string().nullable(),
  /** La Tâche qu'elle attend, et de quoi la nommer sans aller la chercher. */
  dependDeId: uuid.nullable(),
  dependDe: z.object({ id: uuid, titre: z.string(), etatTerminal: EtatTerminal.nullable() }).nullable(),
  /** Depuis quand elle est bloquée — c'est ce que la carte dit, à la place de la date du jour. */
  bloqueLe: z.string().nullable(),
  etatTerminal: EtatTerminal.nullable(),
  createdAt: z.string(),
});
export type Tache = z.infer<typeof Tache>;

/** Une Capture n'a besoin que d'un titre : tout le reste se décide au tri (règle 2). */
export const CreerTache = z.object({
  titre: z.string().trim().min(1, "Le titre ne peut pas être vide"),
  notes: z.string().optional(),
  transcriptionBrute: z.string().optional(),
  /** Par défaut `a_trier` : une Capture n'atterrit jamais ailleurs. */
  bucket: Bucket.exclude(["sur_le_feu"]).default("a_trier"),
  assigneId: uuid.nullish(),
  engagement: jour.nullish(),
});

export const ModifierTache = z.object({
  titre: z.string().trim().min(1).optional(),
  notes: z.string().nullish(),
  assigneId: uuid.nullish(),
  engagement: jour.nullish(),
  aidantIds: z.array(uuid).optional(),
  /** Changer la raison d'une Tâche déjà Bloquée. Ailleurs, refusé. */
  raisonBlocage: z.string().trim().min(1).optional(),
  /** Et la Tâche attendue, s'il y en a une. `null` l'enlève. */
  dependDeId: uuid.nullish(),
});

/**
 * Changer de Bucket. Vers `sur_le_feu`, l'Assigné et l'Engagement sont exigés dès la
 * validation — on refuse la requête avant même d'atteindre la base, avec un message clair.
 * La contrainte Postgres reste le dernier rempart : elle attrape tout ce qui passerait à côté.
 */
export const DeplacerTache = z.discriminatedUnion("bucket", [
  z.object({
    bucket: z.literal("sur_le_feu"),
    /** Omis, c'est moi : depuis le téléphone, on entre sa propre Tâche sans se nommer. */
    assigneId: uuid.optional(),
    engagement: jour,
    statut: Statut.default("a_faire"),
    raison: z.string().trim().min(1).optional(),
  }).refine((d) => d.statut !== "bloque" || !!d.raison, { message: "Bloqué, oui — mais pourquoi ? La raison est obligatoire.", path: ["raison"] }),
  z.object({ bucket: z.literal("a_trier") }),
  z.object({ bucket: z.literal("a_venir"), engagement: jour.nullish() }),
  z.object({ bucket: z.literal("idees") }),
]);

/** Bloquer exige une raison — c'est elle qui rend le blocage lisible sur la carte. */
export const ChangerStatut = z.discriminatedUnion("statut", [
  z.object({
    statut: z.literal("bloque"),
    raison: z.string().trim().min(1, "Bloqué, oui — mais pourquoi ? La raison est obligatoire."),
    /** Quand ce qu'on attend est une autre Tâche, on dit laquelle (BRU-90). */
    dependDeId: uuid.nullish(),
  }),
  z.object({ statut: z.enum(["a_faire", "en_cours"]) }),
]);

/** Réordonner, c'est se placer entre deux voisines. Le serveur calcule le rang. */
export const Reordonner = z.object({
  avantId: uuid.nullish(),
  apresId: uuid.nullish(),
});

export const Reporter = z.object({
  raison: z.string().trim().min(1, "Un Report est toujours motivé"),
  nouvelEngagement: jour,
});

export const FiltresTaches = z.object({
  bucket: Bucket.optional(),
  assigneId: uuid.optional(),
  /** Recherche texte simple sur le titre et les notes. Rien d'autre — pas de tags. */
  q: z.string().trim().min(1).optional(),
  /** Par défaut on ne renvoie que les Tâches vivantes : le board ne montre pas les fins. */
  inclureTerminees: z.coerce.boolean().default(false),
});

/* ------------------------------------------------------------------ les Créneaux */

/** Une heure au quart d'heure : « 09:15 ». Il n'y a rien d'autre à régler. */
export const Heure = z.string().regex(/^([01]\d|2[0-3]):(00|15|30|45)$/, "Une heure au quart d'heure, comme 09:15");
export const Creneau = z.object({
  id: uuid, heure: Heure,
  /** Déduite de la position dans la journée, jamais choisie. */
  nature: z.enum(["point_du_matin", "rappel", "bilan"]),
});
export const PoserCreneau = z.object({ heure: Heure });

/* ------------------------------------------------------------------ moi */

/** Une photo de profil : une petite image en data URL, ou rien. */
export const ModifierMoi = z.object({
  avatar: z.string().regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, "Une image, en data URL").max(200_000, "Trop lourde : 160 px suffisent").nullable(),
});

/* ------------------------------------------------------------------ le journal */

/** Une ligne de journal : du texte, et c'est tout. La date et l'auteur, le serveur les connaît. */
export const EcrireAuJournal = z.object({ texte: z.string().trim().min(1, "Il faut écrire quelque chose.").max(2000) });

/* ------------------------------------------------------------------ qui est là */

/** Le pouls dit d'où il bat : un chemin de l'application, rien d'autre. */
export const Battre = z.object({ page: z.string().trim().regex(/^\/[a-z0-9/-]*$/i, "Un chemin").max(100) });

/* ------------------------------------------------------------------ les Relances qui arrivent */

/** Ce que l'app iPhone donne quand on accepte les notifications : son jeton APNs. */
export const AbonnerIphone = z.object({
  jeton: z.string().trim().regex(/^[0-9a-fA-F]{64,200}$/, "Un jeton APNs"),
  appareil: z.string().trim().max(60).nullish(),
});

/** Ce que le navigateur donne quand on accepte les notifications : une adresse et deux clés. */
export const AbonnerAppareil = z.object({
  endpoint: z.string().url().max(1000),
  p256dh: z.string().min(1).max(200),
  auth: z.string().min(1).max(200),
  appareil: z.string().trim().max(60).nullish(),
});

/* ------------------------------------------------------------------ les Affectations */

export const Affectation = z.object({ id: uuid, nom: z.string(), couleur: z.string(), actif: z.boolean(), periodes: z.number().int() });
export const AjouterAffectation = z.object({
  nom: z.string().trim().min(1, "Un nom").max(40),
  couleur: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Une couleur, comme #F27313"),
});
export const ActiverAffectation = z.object({ actif: z.boolean() });

/* ------------------------------------------------------------------ le Planning */

/** Les trois sortes de Jalons : la forme les distingue sur la grille (losange, rond, carré). */
export const TypeJalon = z.enum(["livrable", "facturation", "comite"]);
export const Phase = z.object({ id: uuid, projetId: uuid, nom: z.string(), debut: jour, fin: jour });
export const Jalon = z.object({ id: uuid, projetId: uuid, nom: z.string(), type: TypeJalon, semaine: jour });
/** N'importe quel jour est accepté : il est ramené au lundi de sa semaine. */
export const PoserPhase = z.object({
  projetId: uuid,
  nom: z.string().trim().min(1, "Un nom").max(80),
  debut: jour,
  fin: jour,
}).refine((p) => p.fin >= p.debut, { message: "La fin est avant le début.", path: ["fin"] });
export const ModifierPhase = z.object({
  nom: z.string().trim().min(1, "Un nom").max(80),
  debut: jour,
  fin: jour,
}).refine((p) => p.fin >= p.debut, { message: "La fin est avant le début.", path: ["fin"] });
export const PoserJalon = z.object({ projetId: uuid, nom: z.string().trim().min(1, "Un nom").max(80), type: TypeJalon, semaine: jour });
export const ModifierJalon = z.object({ nom: z.string().trim().min(1, "Un nom").max(80), type: TypeJalon, semaine: jour });
/** Un Projet vu par le Planning : ses Phases, ses Jalons, et sa durée totale (null sans dates). */
export const ProjetPlanning = z.object({
  id: uuid, nom: z.string(), couleur: z.string(), actif: z.boolean(),
  /** `false` : masqué du Planning, mais un Projet comme un autre partout ailleurs. */
  auPlanning: z.boolean(),
  phases: z.array(Phase), jalons: z.array(Jalon),
  etendue: z.object({ debut: jour, fin: jour }).nullable(),
});
export const FiltrePlanning = z.object({ termines: z.enum(["0", "1"]).optional(), masques: z.enum(["0", "1"]).optional() });
export const MontrerProjet = z.object({ auPlanning: z.boolean() });

export const Sur = z.object({ id: uuid, affectationId: uuid, nom: z.string(), couleur: z.string(), depuis: jour, jusqu: jour.nullable() });
export const AffectationsMembre = z.object({ membreId: uuid, nom: z.string(), affectations: z.array(Sur) });
/** « Aujourd'hui je suis sur MONKA. » Sans `membreId`, c'est moi. Sans `debut`, c'est aujourd'hui. */
export const PoserAffectation = z.object({ affectationId: uuid, membreId: uuid.optional(), debut: jour.optional() });
export const FiltreHistorique = z.object({ membreId: uuid.optional() });

/* ------------------------------------------------------------------ les Récurrences */

export const Frequence = z.enum(["hebdomadaire", "mensuelle"]);
export const Recurrence = z.object({
  id: uuid, titre: z.string(), assigneId: uuid, frequence: Frequence,
  jourSemaine: z.number().int().min(1).max(7).nullable(), jourMois: z.number().int().min(1).max(28).nullable(),
  occurrences: z.number().int(), decalages: z.array(z.number().int()), actif: z.boolean(),
});
/**
 * Une règle. L'Assigné est obligatoire (règle 21). `decalages` : le décalage en jours de chaque
 * occurrence — {0, 2, 4} pour lundi, mercredi, vendredi — le premier vaut toujours 0.
 */
export const PoserRecurrence = z.object({
  titre: z.string().trim().min(1, "Un titre").max(200),
  assigneId: uuid,
  frequence: Frequence,
  jourSemaine: z.number().int().min(1).max(7).optional(),
  jourMois: z.number().int().min(1, "Entre 1 et 28").max(28, "Entre 1 et 28 : pas de mois bancals").optional(),
  decalages: z.array(z.number().int().min(0).max(366)).min(1).max(12)
    .refine((d) => d[0] === 0, "La première occurrence tombe le jour même")
    .refine((d) => d.every((x, i) => i === 0 || x > d[i - 1]), "Les Engagements s'échelonnent dans l'ordre"),
});

/* ------------------------------------------------------------------ le Weekly */

export const Rubrique = z.enum(["skills", "projects", "leads", "posts", "wins"]);

export const Sujet = z.object({
  id: uuid,
  lundi: jour,
  rubrique: Rubrique,
  membreId: uuid,
  texte: z.string(),
  lien: z.string().nullable(),
  auteur: z.string().nullable(),
  createdAt: z.string(),
});

export const FiltreSujets = z.object({ lundi: jour });
export const PoserSujet = z.object({
  lundi: jour,
  rubrique: Rubrique,
  membreId: uuid,
  texte: z.string().trim().min(1, "Un Sujet sans texte n'en est pas un").max(500),
  lien: z.string().trim().url("Une adresse qui commence par http").max(500).nullish(),
});

/** Ce qui se change sur un Sujet posé : à qui il est, ce qu'il dit. */
export const ModifierSujet = z.object({
  membreId: uuid.optional(),
  texte: z.string().trim().min(1).max(500).optional(),
  lien: z.string().trim().url().max(500).nullish(),
});

/* ------------------------------------------------------------------ le Perso */

/** Une ligne de Perso : un texte, coché ou non. Seul son propriétaire la voit. */
export const Perso = z.object({
  id: uuid,
  texte: z.string(),
  faitLe: z.string().nullable(),
  createdAt: z.string(),
});

export const PoserPerso = z.object({
  texte: z.string().trim().min(1, "Une ligne vide ne se rappelle de rien").max(500),
});

/** La reformuler, la cocher, la décocher. */
export const ModifierPerso = z.object({
  texte: z.string().trim().min(1).max(500).optional(),
  fait: z.boolean().optional(),
});

/* ------------------------------------------------------------------ les jetons d'agent */

/** Nommer un jeton : « Grok de Stan ». C'est tout ce qu'on demande. */
export const CreerJeton = z.object({
  nom: z.string().trim().min(1, "Un nom, pour savoir à qui il sert.").max(80),
});

/** Un jeton personnel, sans le secret : on ne le montre qu'à la création. */
export const JetonApi = z.object({
  id: uuid,
  nom: z.string(),
  creeLe: z.string(),
  revoqueLe: z.string().nullable(),
  dernierUsage: z.string().nullable(),
});

/** La création : le secret voyage une fois, puis plus jamais. */
export const JetonEmis = JetonApi.extend({
  jeton: z.string().regex(/^bruno_pat_/, "Un jeton personnel commence par bruno_pat_"),
});
export type CreerJeton = z.infer<typeof CreerJeton>;
export type JetonApi = z.infer<typeof JetonApi>;
export type JetonEmis = z.infer<typeof JetonEmis>;


/* ------------------------------------------------------------------ les Agendas */

/** D'où vient un Agenda : un compte Google, un compte Microsoft, ou un lien iCal. */
export const FournisseurAgenda = z.enum(["google", "microsoft", "ical"]);

/** Un Agenda branché sur un Membre — jamais son secret, qui ne quitte pas le serveur. */
export const Agenda = z.object({
  id: uuid,
  membreId: uuid,
  fournisseur: FournisseurAgenda,
  /** L'adresse du compte, ou le nom donné au lien. */
  nom: z.string(),
  /** Ce que l'écran dit : Google, Outlook — un lien iCal se reconnaît à son adresse. */
  origine: z.enum(["google", "outlook", "autre"]),
  /** Choisie à la main ; null, il prend la couleur de son Membre sur le Calendrier. */
  couleur: z.string().nullable(),
  createdAt: z.string(),
});
export type Agenda = z.infer<typeof Agenda>;

/** Donner une couleur à un Agenda, ou la lui reprendre (null) pour qu'il retrouve celle de son Membre. */
export const ColorerAgenda = z.object({
  couleur: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Une couleur, comme #F27313").nullable(),
});
export type ColorerAgenda = z.infer<typeof ColorerAgenda>;

/** Coller l'adresse iCal secrète d'un agenda Outlook ou Google, pour n'importe quel Membre. */
export const AjouterLienAgenda = z.object({
  membreId: uuid,
  nom: z.string().trim().min(1, "Un nom, pour s'y retrouver : « Outlook MONKA ».").max(80),
  url: z.string().trim().min(1, "L'adresse du calendrier.").max(2000),
});
export type AjouterLienAgenda = z.infer<typeof AjouterLienAgenda>;

/** Ce qu'on demande au Calendrier : du premier au dernier jour, inclus. Six semaines au plus. */
export const PeriodeAgendas = z.object({ du: jour, au: jour });

/** Un événement, tel que l'agenda d'origine le donne. Bruno ne le garde pas. */
export const Evenement = z.object({
  id: z.string(),
  agendaId: uuid,
  membreId: uuid,
  titre: z.string(),
  /** Un instant ISO, ou un jour AAAA-MM-JJ pour une journée entière. */
  debut: z.string(),
  /** Exclusif. */
  fin: z.string(),
  journee: z.boolean(),
  lieu: z.string().nullable(),
  lien: z.string().nullable(),
  /** En texte brut, coupée à 4000 caractères. */
  description: z.string().nullable(),
  participants: z.array(z.string()),
  /** Le lien pour rejoindre en visio. */
  visio: z.string().nullable(),
});
export type Evenement = z.infer<typeof Evenement>;

/** Les événements, et les Agendas qui n'ont pas répondu — un compte débranché se dit, il ne se tait pas. */
export const LectureAgendas = z.object({
  evenements: z.array(Evenement),
  erreurs: z.array(z.object({ agendaId: uuid, message: z.string() })),
});
export type LectureAgendas = z.infer<typeof LectureAgendas>;
