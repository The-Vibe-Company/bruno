/**
 * Schéma de Bruno — BRU-2 / THE-578
 *
 * Le vocabulaire vient de CONTEXT.md ; les règles citées viennent du PRD.
 * Principe de ce fichier : **les invariants sont des contraintes Postgres**, pas des `if`
 * dans l'interface. Une règle que la base ne fait pas respecter finira par être violée.
 */
import { sql } from "drizzle-orm";
import {
  boolean, check, date, foreignKey, index, integer, pgEnum, pgTable, primaryKey,
  numeric, smallint, text, time, timestamp, unique, uuid,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ énumérations */

/** Les quatre Buckets. Toujours posés par un humain, jamais calculés (invariant 1). */
export const bucketEnum = pgEnum("bucket", ["a_trier", "sur_le_feu", "a_venir", "idees"]);

/** Le Statut n'existe que dans Sur le feu. Terminé n'en est pas un. */
export const statutEnum = pgEnum("statut", ["a_faire", "en_cours", "bloque"]);

/** Les deux fins qui laissent une trace. Supprimer n'en est pas une : la ligne disparaît. */
export const etatTerminalEnum = pgEnum("etat_terminal", ["termine", "abandonne"]);

/** Seuls les `humain` existent en V1 ; `agent` garde la porte ouverte (PRD §4). */
export const membreTypeEnum = pgEnum("membre_type", ["humain", "agent"]);

export const frequenceEnum = pgEnum("frequence", ["hebdomadaire", "mensuelle"]);

/* ------------------------------------------------------------------ l'espace */

/**
 * Multi-tenant dans le schéma uniquement (ADR 0001) : chaque table porte `space_id`,
 * et il n'existe aucune UI d'espace. Une demi-journée de coût, la porte reste ouverte.
 */
export const space = pgTable("space", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ les gens */

export const membre = pgTable("membre", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  nom: text("nom").notNull(),
  email: text("email").notNull(),
  /** Tous les Membres ont exactement les mêmes droits : il n'y a pas de colonne `role`. */
  type: membreTypeEnum("type").notNull().default("humain"),
  actif: boolean("actif").notNull().default(true),
  /** La photo de profil, petite (160 px), en data URL — assez pour un rond, pas de quoi faire un stockage. */
  avatar: text("avatar"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique("membre_email_unique").on(t.spaceId, t.email)]);

/* ------------------------------------------------------ les Affectations et les Projets */

/**
 * Deux choses auxquelles un Membre peut être rattaché, et **exactement la même mécanique** :
 * une **Affectation** (un client comme MONKA, ou un sujet interne) et un **Projet**. Antoine les
 * veut identiques ; elles partagent donc la table, et `genre` dit laquelle on regarde. Deux
 * colonnes de code auraient divergé au premier correctif.
 */
export const genreRattachementEnum = pgEnum("genre_rattachement", ["affectation", "projet"]);

export const affectation = pgTable("affectation", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  genre: genreRattachementEnum("genre").notNull().default("affectation"),
  nom: text("nom").notNull(),
  couleur: text("couleur").notNull(),
  actif: boolean("actif").notNull().default(true),
  /**
   * Un Projet masqué ne paraît plus au Planning (3 décembre 2026, demandé par Antoine) : un Projet
   * interne ou un essai n'a rien à faire sur la charge de la boîte. Il reste un Projet comme un
   * autre partout ailleurs — bandeau, Réglages — et ses Phases et Jalons sont gardés.
   * N'a de sens que pour le genre `projet`.
   */
  auPlanning: boolean("au_planning").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  // Un Projet et une Affectation peuvent porter le même nom : ce sont deux choses.
}, (t) => [unique("affectation_nom_unique").on(t.spaceId, t.genre, t.nom)]);

/**
 * La période pendant laquelle un Membre est sur une Affectation — ou sur un Projet : le genre
 * se lit sur la ligne pointée.
 * Ce nom n'apparaît **jamais** dans l'interface — elle dit « Affectation : MONKA ».
 * Ce n'est pas une Tâche : pas d'Engagement, pas de Statut, pas de Rang, pas de Report,
 * et **rien à cocher** (invariant 6). On en sort en posant `fin`.
 */
export const affectationMembre = pgTable("affectation_membre", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  membreId: uuid("membre_id").notNull().references(() => membre.id, { onDelete: "cascade" }),
  affectationId: uuid("affectation_id").notNull().references(() => affectation.id),
  debut: date("debut").notNull(),
  /** `null` = toujours dessus. Plusieurs Affectations simultanées sont normales. */
  fin: date("fin"),
}, (t) => [
  check("affectation_membre_periode", sql`${t.fin} IS NULL OR ${t.fin} >= ${t.debut}`),
  index("affectation_membre_courante").on(t.membreId, t.fin),
]);

/* ------------------------------------------------------------------ le Planning */

/**
 * Le Planning : les Projets de l'entreprise semaine par semaine (3 décembre 2026, demandé par
 * Antoine). Un Projet du Planning **est** un Projet de Bruno (la table `affectation`, genre
 * `projet`) : même nom, même couleur, même liste dans les Réglages. On lui ajoute des Phases et
 * des Jalons. Pas de personnes ni de jours pour l'instant.
 *
 * Toute semaine se range par la date de son **lundi**. Jamais de « S1 » relatif à une offre :
 * deux Projets doivent se comparer sur la même grille.
 */
export const typeJalonEnum = pgEnum("type_jalon", ["livrable", "facturation", "comite"]);

/** Une période d'un Projet, de la semaine `debut` à la semaine `fin` incluse. Elles peuvent se chevaucher. */
export const phase = pgTable("phase", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  projetId: uuid("projet_id").notNull().references(() => affectation.id, { onDelete: "cascade" }),
  nom: text("nom").notNull(),
  /** Lundi de la première semaine. */
  debut: date("debut").notNull(),
  /** Lundi de la dernière semaine, incluse. */
  fin: date("fin").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check("phase_periode", sql`${t.fin} >= ${t.debut}`),
  index("phase_projet").on(t.projetId),
]);

/** Un repère d'une semaine : un livrable, une facturation, un comité ou une validation du client. */
export const jalon = pgTable("jalon", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  projetId: uuid("projet_id").notNull().references(() => affectation.id, { onDelete: "cascade" }),
  nom: text("nom").notNull(),
  type: typeJalonEnum("type").notNull(),
  /** Lundi de la semaine du Jalon. */
  semaine: date("semaine").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("jalon_projet").on(t.projetId)]);

/* ------------------------------------------------------------------ la Tâche */

export const tache = pgTable("tache", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),

  titre: text("titre").notNull(),
  /** Le seul champ libre. Pas de commentaires, pas de sous-tâches, pas de pièces jointes. */
  notes: text("notes"),
  /** Toujours conservée, jamais écrasée par l'Enrichissement (règle 3). */
  transcriptionBrute: text("transcription_brute"),

  bucket: bucketEnum("bucket").notNull().default("a_trier"),
  statut: statutEnum("statut"),

  /**
   * La position **est** la priorité : aucune échelle, aucun niveau, aucun drapeau « urgent »,
   * et aucun numéro affiché. `numeric` est de la précision arbitraire en Postgres : insérer
   * entre deux voisins en faisant la moyenne ne dégrade jamais, contrairement à un flottant.
   */
  rang: numeric("rang").notNull(),

  assigneId: uuid("assigne_id").references(() => membre.id, { onDelete: "set null" }),
  /** Le jour où l'on s'engage à le faire. Une promesse qu'on se fait, pas une contrainte imposée. Bouge par Report seul. */
  engagement: date("engagement"),

  reportsCount: integer("reports_count").notNull().default(0),
  /** Pourquoi c'est Bloqué — « en attente de réponse »… Obligatoire pour bloquer, effacée en sortant. */
  raisonBlocage: text("raison_blocage"),
  /**
   * Ce qu'elle attend, quand ce qu'elle attend est une autre Tâche (BRU-90). La raison du
   * blocage dit « Dépend d'une autre Tâche » ; celle-ci dit laquelle, et permet d'y aller.
   * Si l'autre est supprimée, le lien tombe — la raison écrite, elle, reste.
   */
  dependDeId: uuid("depend_de_id"),
  /** Depuis quand elle est bloquée. C'est ce qu'on affiche à la place du compte des Reports :
   *  une Tâche bloquée n'a pas glissé, elle attend quelqu'un. */
  bloqueLe: timestamp("bloque_le", { withTimezone: true }),
  etatTerminal: etatTerminalEnum("etat_terminal"),
  termineLe: timestamp("termine_le", { withTimezone: true }),

  recurrenceId: uuid("recurrence_id"),
  creeParId: uuid("cree_par_id").references(() => membre.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  /**
   * INVARIANT 2 — le droit d'entrée Sur le feu.
   * La seule règle dure de Bruno, et la raison d'être de ce fichier : elle vit ici pour
   * qu'aucun chemin ne puisse la contourner — ni l'UI, ni l'API, ni un script.
   */
  check("tache_droit_entree_sur_le_feu",
    sql`${t.bucket} <> 'sur_le_feu' OR (${t.assigneId} IS NOT NULL AND ${t.engagement} IS NOT NULL)`),

  /** Le Statut n'existe que dans Sur le feu — et y est obligatoire. */
  check("tache_statut_sur_le_feu",
    sql`(${t.bucket} = 'sur_le_feu') = (${t.statut} IS NOT NULL)`),
  check("tache_raison_blocage", sql`${t.raisonBlocage} IS NULL OR ${t.statut} = 'bloque'`),
  /** Bloquée depuis un moment daté, ou pas bloquée du tout. */
  check("tache_blocage_date", sql`(${t.statut} = 'bloque') = (${t.bloqueLe} IS NOT NULL)`),

  /** Terminé et Abandonné datent ; les Tâches vivantes non. */
  check("tache_fin_datee",
    sql`(${t.etatTerminal} IS NULL) = (${t.termineLe} IS NULL)`),

  foreignKey({ columns: [t.dependDeId], foreignColumns: [t.id], name: "tache_depend_de" }).onDelete("set null"),
  check("tache_depend_pas_de_soi", sql`${t.dependDeId} IS NULL OR ${t.dependDeId} <> ${t.id}`),
  check("tache_titre_non_vide", sql`length(btrim(${t.titre})) > 0`),
  check("tache_reports_positifs", sql`${t.reportsCount} >= 0`),

  /** Le board ne lit que les Tâches vivantes : c'est la requête la plus fréquente. */
  index("tache_board").on(t.spaceId, t.bucket, t.etatTerminal, t.rang),
  index("tache_engagement").on(t.spaceId, t.assigneId, t.engagement),
]);

/**
 * Les Aidants contribuent sans répondre de la Tâche. Aucun verrou d'édition n'en découle :
 * n'importe qui peut terminer n'importe quelle Tâche.
 */
export const tacheAidant = pgTable("tache_aidant", {
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  tacheId: uuid("tache_id").notNull().references(() => tache.id, { onDelete: "cascade" }),
  membreId: uuid("membre_id").notNull().references(() => membre.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.tacheId, t.membreId] })]);

/* ------------------------------------------------------------------ le Report */

/**
 * Repousser un Engagement. Toujours explicite, toujours motivé (règle 8) : sans raison ce
 * serait un bouton snooze, et un snooze est un trou noir. La contrainte le garantit.
 */
export const report = pgTable("report", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  tacheId: uuid("tache_id").notNull().references(() => tache.id, { onDelete: "cascade" }),
  auteurId: uuid("auteur_id").references(() => membre.id, { onDelete: "set null" }),
  raison: text("raison").notNull(),
  ancienEngagement: date("ancien_engagement").notNull(),
  nouvelEngagement: date("nouvel_engagement").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check("report_raison_obligatoire", sql`length(btrim(${t.raison})) > 0`),
  index("report_par_tache").on(t.tacheId, t.createdAt),
]);

/* ------------------------------------------------------------------ les Relances */

/**
 * Une heure à laquelle un Membre veut être relancé. La nature (Point du matin, Rappel,
 * Bilan) **n'est pas stockée** : elle se déduit de la position dans la journée.
 *
 * Le minimum de trois Créneaux n'est pas une contrainte de ligne — c'est un invariant de
 * table, qui exigerait un trigger. Il est tenu par l'API (BRU-23), délibérément.
 */
export const creneau = pgTable("creneau", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  membreId: uuid("membre_id").notNull().references(() => membre.id, { onDelete: "cascade" }),
  heure: time("heure").notNull(),
}, (t) => [
  unique("creneau_unique").on(t.membreId, t.heure),
  /** Au quart d'heure près, comme les Réglages le promettent. */
  check("creneau_quart_heure", sql`extract(minute from ${t.heure}) IN (0, 15, 30, 45)
                                   AND extract(second from ${t.heure}) = 0`),
]);

/**
 * Une Relance partie. Une ligne par Membre, par jour, par Créneau — l'unicité garantit qu'une
 * Relance ne part jamais deux fois, quoi qu'il arrive au cron. Le contenu est gardé : c'est
 * ce qu'on relira si quelqu'un dit « je n'ai rien reçu ».
 */
export const relanceEnvoyee = pgTable("relance_envoyee", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  membreId: uuid("membre_id").notNull().references(() => membre.id, { onDelete: "cascade" }),
  jour: date("jour").notNull(),
  heure: time("heure").notNull(),
  nature: text("nature").notNull(),
  titre: text("titre").notNull(),
  corps: text("corps").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique("relance_envoyee_unique").on(t.membreId, t.jour, t.heure)]);

/* ------------------------------------------------------------------ la Récurrence */

/**
 * Une règle qui fabrique des Tâches. Elle peut en fabriquer plusieurs d'un coup, avec des
 * Engagements échelonnés : « chaque lundi, Post LinkedIn en 3 occurrences, décalées de
 * 0, 2 et 4 jours » donne 1/3 lundi, 2/3 mercredi, 3/3 vendredi.
 *
 * Les Tâches nées d'une règle sont **des Tâches ordinaires** : `tache.recurrence_id` n'est
 * qu'une trace, sans clé étrangère et sans effet. Les Reporter ou les Abandonner n'affecte
 * ni la règle ni les occurrences futures (règle 20).
 */
export const recurrence = pgTable("recurrence", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  titre: text("titre").notNull(),
  /** Obligatoire : les Tâches générées entrent Sur le feu, donc l'invariant 2 s'applique. */
  assigneId: uuid("assigne_id").notNull().references(() => membre.id),
  frequence: frequenceEnum("frequence").notNull(),
  /** 1 = lundi … 7 = dimanche, pour une règle hebdomadaire. */
  jourSemaine: smallint("jour_semaine"),
  /** 1–28, pour une règle mensuelle. Volontairement pas 29-31 : pas de mois bancals. */
  jourMois: smallint("jour_mois"),
  occurrences: smallint("occurrences").notNull().default(1),
  /** Décalage en jours de chaque occurrence, ex. {0,2,4}. Même longueur qu'`occurrences`. */
  decalages: smallint("decalages").array().notNull(),
  actif: boolean("actif").notNull().default(true),
  /** Le dernier jour où la règle a fabriqué ses Tâches : c'est ce qui garantit une seule fois par jour. */
  derniereGeneration: date("derniere_generation"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check("recurrence_frequence_coherente", sql`
    (${t.frequence} = 'hebdomadaire' AND ${t.jourSemaine} BETWEEN 1 AND 7 AND ${t.jourMois} IS NULL)
 OR (${t.frequence} = 'mensuelle'    AND ${t.jourMois} BETWEEN 1 AND 28 AND ${t.jourSemaine} IS NULL)`),
  check("recurrence_occurrences", sql`${t.occurrences} BETWEEN 1 AND 12`),
  check("recurrence_decalages_alignes",
    sql`array_length(${t.decalages}, 1) = ${t.occurrences} AND ${t.decalages}[1] = 0`),
]);

/**
 * Un Sujet du Weekly : ce dont quelqu'un veut parler cette semaine. Rattaché à un Membre et à
 * une semaine (son lundi), écrit par n'importe qui — comme les Affectations, on ne verrouille
 * pas qui touche à quoi. Rien de plus qu'une ligne de texte : les liens y vivent en clair.
 */
export const rubriqueEnum = pgEnum("rubrique", ["skills", "projects", "leads", "posts", "wins"]);

export const sujet = pgTable("sujet", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  /** Le lundi de la semaine concernée — la même clé que les semaines de Fait. */
  lundi: date("lundi").notNull(),
  /** Dans quel encart il se range : les skills, les projets, les victoires. */
  rubrique: rubriqueEnum("rubrique").notNull().default("projects"),
  /** De qui on parle. Un Membre parti emporte ses Sujets : ils ne valent que pour la réunion. */
  membreId: uuid("membre_id").notNull().references(() => membre.id, { onDelete: "cascade" }),
  texte: text("texte").notNull(),
  /** Un skill, un post : un titre et l'adresse où aller voir. Les autres rubriques n'en ont pas. */
  lien: text("lien"),
  creeParId: uuid("cree_par_id").references(() => membre.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check("sujet_texte_non_vide", sql`length(btrim(${t.texte})) > 0`),
  index("sujet_semaine").on(t.spaceId, t.lundi, t.rubrique),
]);

/* ------------------------------------------------------------------ le Perso */

/**
 * Une ligne de Perso : ce qu'un Membre veut se rappeler, et que **lui seul** voit. C'est la seule
 * exception au « tout le monde voit tout » de Bruno, et c'est pour ça qu'elle n'est pas une Tâche :
 * ni Bucket, ni Assigné, ni Engagement, ni Relance. Un texte, qu'on coche ou qu'on retire.
 * Aucune requête ne lit cette table sans filtrer sur `membre_id` — c'est toute sa règle.
 */
export const perso = pgTable("perso", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  /** À qui elle est. Personne d'autre ne la lit, ne la coche, ne la retire. */
  membreId: uuid("membre_id").notNull().references(() => membre.id, { onDelete: "cascade" }),
  texte: text("texte").notNull(),
  /** Quand on l'a cochée ; nul tant qu'elle reste à faire. */
  faitLe: timestamp("fait_le", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check("perso_texte_non_vide", sql`length(btrim(${t.texte})) > 0`),
  index("perso_membre").on(t.membreId, t.createdAt),
]);


/* ------------------------------------------------------------------ les Relances qui arrivent */

/** Par où une Relance arrive : le navigateur d'un ordinateur, ou l'app sur l'iPhone. */
export const canalPushEnum = pgEnum("canal_push", ["web", "ios"]);

/**
 * Un appareil qui a accepté de recevoir les Relances.
 *
 * Deux canaux, une seule table : c'est la même chose — « voilà où me joindre ». En `web`,
 * `endpoint` est l'adresse du service de push du navigateur, et les deux clés chiffrent le
 * contenu ; en `ios`, `endpoint` est le jeton APNs de l'appareil, et il n'y a pas de clés —
 * Apple chiffre le canal lui-même. La contrainte le dit, pour qu'on ne puisse pas écrire un
 * abonnement web à moitié.
 *
 * Un appareil par ligne : le même Membre en a souvent plusieurs (le Mac, le téléphone). L'endpoint
 * est unique — se réabonner depuis le même appareil remplace, ça n'empile pas. Quand le service
 * de push répond « cet abonnement n'existe plus », on efface la ligne : c'est la seule façon de
 * savoir qu'un appareil est parti.
 */
export const abonnementPush = pgTable("abonnement_push", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  membreId: uuid("membre_id").notNull().references(() => membre.id, { onDelete: "cascade" }),
  canal: canalPushEnum("canal").notNull().default("web"),
  endpoint: text("endpoint").notNull(),
  p256dh: text("p256dh"),
  auth: text("auth"),
  /** De quoi reconnaître l'appareil dans les Réglages : « Chrome sur Mac », « iPhone ». */
  appareil: text("appareil"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("abonnement_push_endpoint").on(t.endpoint),
  check("abonnement_push_cles_web", sql`${t.canal} <> 'web' OR (${t.p256dh} IS NOT NULL AND ${t.auth} IS NOT NULL)`),
]);

/* ------------------------------------------------------------------ les fichiers */

/**
 * Un fichier posé sur une Tâche : une capture d'écran, une photo d'un tableau blanc, un devis en
 * PDF. Les octets vivent dans le stockage de Vercel (Blob, en privé) ; la base ne garde que de
 * quoi les retrouver et les nommer. Le board ne les lit jamais : seules les fiches les demandent.
 *
 * Privé, pas public : un devis client n'a rien à faire derrière une adresse devinable. C'est
 * Bruno qui les sert, après avoir vérifié qui demande.
 */
export const fichier = pgTable("fichier", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  tacheId: uuid("tache_id").notNull().references(() => tache.id, { onDelete: "cascade" }),
  auteurId: uuid("auteur_id").references(() => membre.id, { onDelete: "set null" }),
  nom: text("nom").notNull(),
  type: text("type").notNull(),
  octets: integer("octets").notNull(),
  /** Où il est rangé dans le stockage. Jamais montré : c'est notre route qui sert le fichier. */
  chemin: text("chemin").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check("fichier_type", sql`${t.type} in ('image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf')`),
  check("fichier_taille", sql`${t.octets} > 0 and ${t.octets} <= 20971520`),
  index("fichier_par_tache").on(t.tacheId, t.createdAt),
]);

/* ------------------------------------------------------------------ le journal */

/**
 * Ce qu'on note sur une Affectation : « devis signé », « réunion de cadrage le 12 », « ils ne
 * répondent plus ». Daté, signé, et jamais écrasé — c'est un journal, pas une fiche.
 *
 * Il ne remplace ni les Tâches ni les Notes d'une Tâche : celles-là disent ce qu'on fait, le
 * journal dit ce qui s'est passé. Un Membre parti laisse ses entrées ; c'est le passé commun.
 */
export const journal = pgTable("journal", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  affectationId: uuid("affectation_id").notNull().references(() => affectation.id, { onDelete: "cascade" }),
  auteurId: uuid("auteur_id").references(() => membre.id, { onDelete: "set null" }),
  texte: text("texte").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check("journal_texte_non_vide", sql`length(btrim(${t.texte})) > 0`),
  index("journal_par_affectation").on(t.affectationId, t.createdAt),
]);

/* ------------------------------------------------------------------ qui est là */

/**
 * Qui regarde Bruno en ce moment, et quelle page. Une ligne par Membre, réécrite à chaque pouls :
 * la présence est une information périssable, elle ne s'accumule pas.
 *
 * Personne ne se « déconnecte » proprement — on ferme un onglet, on ferme un Mac. C'est donc
 * l'ancienneté du dernier pouls qui décide : passé trois battements manqués, la personne n'est
 * plus là.
 */
export const presence = pgTable("presence", {
  membreId: uuid("membre_id").primaryKey().references(() => membre.id, { onDelete: "cascade" }),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  /** Le chemin regardé — « /daily ». De quoi dire « Stan est sur le Daily », rien de plus. */
  page: text("page").notNull(),
  vuLe: timestamp("vu_le", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("presence_par_space").on(t.spaceId, t.vuLe)]);

/* ------------------------------------------------------------------ les jetons d'agent */

/**
 * Un jeton personnel d'API. Il permet à un agent d'agir **en tant que** ce Membre —
 * `creeParId`, auteur des Reports, attribution restent vrais.
 *
 * On ne garde que l'empreinte SHA-256 : le jeton clair (`bruno_pat_…`) n'existe
 * qu'au moment où on le montre, une seule fois. `revoque_le` coupe l'accès
 * immédiatement, comme `membre.actif = false` le fait déjà pour les sessions.
 */
export const jetonApi = pgTable("jeton_api", {
  id: uuid("id").primaryKey().defaultRandom(),
  membreId: uuid("membre_id").notNull().references(() => membre.id, { onDelete: "cascade" }),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  nom: text("nom").notNull(),
  /** Hexadécimal, 64 caractères. Jamais le jeton. */
  empreinte: text("empreinte").notNull(),
  creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
  revoqueLe: timestamp("revoque_le", { withTimezone: true }),
  dernierUsage: timestamp("dernier_usage", { withTimezone: true }),
}, (t) => [
  unique("jeton_api_empreinte").on(t.empreinte),
  check("jeton_api_nom", sql`length(btrim(${t.nom})) > 0`),
  check("jeton_api_empreinte_sha256", sql`${t.empreinte} ~ '^[0-9a-f]{64}$'`),
  index("jeton_api_par_membre").on(t.spaceId, t.membreId),
]);

/* ------------------------------------------------------------------ les agendas */

/**
 * D'où vient un Agenda : un compte Google, un compte Microsoft (Outlook), ou un lien iCal — l'adresse
 * secrète qu'Outlook et Google savent donner, et qui marche même quand l'OAuth est fermé (un Gmail
 * perso devant un écran de consentement « Interne », l'Outlook d'un client qui bloque les applis).
 */
export const fournisseurAgendaEnum = pgEnum("fournisseur_agenda", ["google", "microsoft", "ical"]);

/**
 * Un Agenda branché sur un Membre. Autant qu'on veut par personne : le Google de la boîte,
 * l'Outlook de chez MONKA, le Gmail perso. Bruno n'écrit jamais dedans ; il lit, et il montre.
 *
 * `secret` est chiffré (voir `agenda/coffre.ts`) : un jeton de rafraîchissement pour Google et
 * Microsoft, l'adresse elle-même pour un lien iCal — elle vaut un mot de passe. Les événements ne
 * sont pas gardés : ils se lisent à la demande, chez celui qui les possède.
 */
export const agenda = pgTable("agenda", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  membreId: uuid("membre_id").notNull().references(() => membre.id, { onDelete: "cascade" }),
  fournisseur: fournisseurAgendaEnum("fournisseur").notNull(),
  /** L'adresse du compte (« stan@monka.fr »), ou le nom qu'on a donné au lien. */
  nom: text("nom").notNull(),
  secret: text("secret").notNull(),
  /** Choisie à la main ; sinon l'Agenda prend la couleur de son Membre. */
  couleur: text("couleur"),
  ajouteParId: uuid("ajoute_par_id").references(() => membre.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("agenda_unique").on(t.membreId, t.fournisseur, t.nom),
  check("agenda_nom", sql`length(btrim(${t.nom})) > 0`),
  index("agenda_par_space").on(t.spaceId, t.membreId),
]);

/* ------------------------------------------------------------------ les connexions échangées */

/**
 * Le souvenir, quelques minutes, qu'un aller-retour chez Google a déjà abouti.
 *
 * Google n'échange un code qu'une fois. Or le retour de Google arrive parfois **deux fois** avec
 * le même code et le même cookie d'état : la première requête l'échange, la réponse se perd
 * (navigation annulée, extension ou proxy qui rejoue la page), et la seconde — celle que le
 * navigateur affiche — se fait répondre `invalid_grant`. Victor est tombé dessus à chaque
 * tentative, le 18 novembre 2026. La seconde retrouve ici le Membre de la première.
 *
 * `etat` est l'empreinte SHA-256 de l'état OAuth, jamais l'état lui-même ; on n'y arrive
 * qu'avec le cookie d'état du navigateur qui a commencé la connexion.
 */
export const connexionEchangee = pgTable("connexion_echangee", {
  etat: text("etat").primaryKey(),
  membreId: uuid("membre_id").notNull().references(() => membre.id, { onDelete: "cascade" }),
  spaceId: uuid("space_id").notNull().references(() => space.id, { onDelete: "cascade" }),
  creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check("connexion_echangee_etat_sha256", sql`${t.etat} ~ '^[0-9a-f]{64}$'`),
]);
