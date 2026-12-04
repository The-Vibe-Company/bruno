/**
 * Le document OpenAPI, **dérivé des schémas que les routes utilisent réellement**.
 *
 * L'ADR 0001 met en garde : un contrat écrit après coup ne sert à rien. Ici il ne peut pas
 * mentir — les formes viennent de `contrat.ts`, c'est-à-dire de la validation elle-même.
 * Le client Swift se génère à partir de ce document (BRU-6 et suivants).
 */
import { z } from "zod";
import * as C from "./contrat";

const composants = {
  Tache: C.Tache, CreerTache: C.CreerTache, ModifierTache: C.ModifierTache,
  DeplacerTache: C.DeplacerTache, ChangerStatut: C.ChangerStatut,
  Reordonner: C.Reordonner, Reporter: C.Reporter,
  Creneau: C.Creneau, PoserCreneau: C.PoserCreneau,
  Affectation: C.Affectation, AjouterAffectation: C.AjouterAffectation, ActiverAffectation: C.ActiverAffectation,
  AbonnerAppareil: C.AbonnerAppareil, AbonnerIphone: C.AbonnerIphone, Battre: C.Battre, EcrireAuJournal: C.EcrireAuJournal,
  Sur: C.Sur, AffectationsMembre: C.AffectationsMembre, PoserAffectation: C.PoserAffectation,
  Recurrence: C.Recurrence, PoserRecurrence: C.PoserRecurrence, ModifierMoi: C.ModifierMoi,
  Sujet: C.Sujet, PoserSujet: C.PoserSujet, ModifierSujet: C.ModifierSujet, FiltreSujets: C.FiltreSujets,
  Perso: C.Perso, PoserPerso: C.PoserPerso, ModifierPerso: C.ModifierPerso,
  CreerJeton: C.CreerJeton, JetonApi: C.JetonApi, JetonEmis: C.JetonEmis,
  Agenda: C.Agenda, AjouterLienAgenda: C.AjouterLienAgenda, ColorerAgenda: C.ColorerAgenda, PeriodeAgendas: C.PeriodeAgendas,
  Evenement: C.Evenement, LectureAgendas: C.LectureAgendas,
  Phase: C.Phase, Jalon: C.Jalon, PoserPhase: C.PoserPhase, ModifierPhase: C.ModifierPhase,
  PoserJalon: C.PoserJalon, ModifierJalon: C.ModifierJalon, ProjetPlanning: C.ProjetPlanning, MontrerProjet: C.MontrerProjet,
} as const;

const ref = (nom: keyof typeof composants) => ({ $ref: `#/components/schemas/${nom}` });
const corps = (nom: keyof typeof composants) => ({
  required: true,
  content: { "application/json": { schema: ref(nom) } },
});
const tache = { description: "La Tâche", content: { "application/json": { schema: ref("Tache") } } };
const idTache = {
  name: "id", in: "path", required: true,
  schema: { type: "string", format: "uuid" },
};

export function documentOpenApi() {
  return {
    openapi: "3.1.0",
    info: {
      title: "Bruno",
      version: "1.0.0",
      description:
        "L'API de la to-do de The Vibe Company. Le vocabulaire est celui de CONTEXT.md. " +
        "Une Tâche ne peut pas entrer dans Sur le feu sans un Assigné et un Engagement : " +
        "c'est refusé ici, et la base le refuse aussi.",
    },
    paths: {
      "/api/taches": {
        get: {
          summary: "Lister les Tâches",
          parameters: Object.entries(z.toJSONSchema(C.FiltresTaches).properties ?? {}).map(
            ([nom, schema]) => ({ name: nom, in: "query", schema }),
          ),
          responses: { 200: { description: "Les Tâches, par Rang croissant",
            content: { "application/json": { schema: { type: "array", items: ref("Tache") } } } } },
        },
        post: {
          summary: "Capturer une Tâche",
          description: "Atterrit dans À trier. Une Capture ne pose jamais Sur le feu.",
          requestBody: corps("CreerTache"),
          responses: { 200: tache },
        },
      },
      "/api/taches/{id}": {
        parameters: [idTache],
        get: { summary: "Lire une Tâche", responses: { 200: tache, 404: { description: "Introuvable" } } },
        patch: { summary: "Modifier une Tâche", requestBody: corps("ModifierTache"), responses: { 200: tache } },
        delete: {
          summary: "Supprimer une Tâche",
          description: "Efface pour de bon. Réservé à ce qui n'aurait jamais dû exister — sinon, Abandonner.",
          responses: { 204: { description: "Supprimée" } },
        },
      },
      "/api/taches/{id}/bucket": {
        parameters: [idTache],
        post: {
          summary: "Changer de Bucket",
          description:
            "Vers `sur_le_feu`, l'Assigné et l'Engagement sont exigés : c'est le droit d'entrée, " +
            "la seule règle dure de Bruno. Sortir de Sur le feu conserve les deux.",
          requestBody: corps("DeplacerTache"),
          responses: { 200: tache, 422: { description: "Droit d'entrée non satisfait" } },
        },
      },
      "/api/taches/{id}/statut": {
        parameters: [idTache],
        post: { summary: "Changer de Statut", requestBody: corps("ChangerStatut"), responses: { 200: tache } },
      },
      "/api/taches/{id}/rang": {
        parameters: [idTache],
        post: {
          summary: "Réordonner",
          description: "Se placer entre deux voisines. Le serveur calcule le Rang.",
          requestBody: corps("Reordonner"),
          responses: { 200: tache },
        },
      },
      "/api/taches/{id}/terminer": {
        parameters: [idTache],
        post: { summary: "Terminer", responses: { 200: tache, 409: { description: "A déjà une fin" } } },
      },
      "/api/taches/{id}/abandonner": {
        parameters: [idTache],
        post: {
          summary: "Abandonner",
          description: "On a décidé de ne pas le faire. C'est une décision, elle reste consultable.",
          responses: { 200: tache, 409: { description: "A déjà une fin" } },
        },
      },
      "/api/taches/{id}/reporter": {
        parameters: [idTache],
        post: {
          summary: "Reporter",
          description:
            "Le seul chemin qui déplace un Engagement, et il exige une raison. " +
            "Incrémente le compteur et laisse une trace.",
          requestBody: corps("Reporter"),
          responses: { 200: tache, 422: { description: "Raison manquante" } },
        },
      },
      "/api/creneaux": {
        get: { summary: "Mes Créneaux", description: "Dans l'ordre de la journée, avec leur nature — déduite de la position, jamais choisie.",
          responses: { 200: { description: "Les Créneaux", content: { "application/json": { schema: { type: "array", items: ref("Creneau") } } } } } },
        post: { summary: "Ajouter un Créneau", requestBody: corps("PoserCreneau"), responses: { 200: { description: "Les Créneaux" }, 422: { description: "Pas au quart d'heure, ou déjà pris" } } },
      },
      "/api/creneaux/{id}": {
        parameters: [idTache],
        patch: { summary: "Déplacer un Créneau", description: "Les natures sont recalculées.", requestBody: corps("PoserCreneau"), responses: { 200: { description: "Les Créneaux" } } },
        delete: { summary: "Retirer un Créneau", description: "Refusé sous trois : le Point du matin, au moins un Rappel, le Bilan.", responses: { 200: { description: "Les Créneaux" }, 422: { description: "Minimum de trois" } } },
      },
      "/api/membres": {
        get: { summary: "Les Membres actifs", responses: { 200: { description: "id et nom", content: { "application/json": { schema: { type: "array", items: { type: "object", properties: { id: { type: "string", format: "uuid" }, nom: { type: "string" } } } } } } } } },
      },
      "/api/jetons": {
        get: {
          summary: "Mes jetons d'agent",
          description: "Sans le secret : il n'est montré qu'à la création. Seulement les siens.",
          responses: { 200: { description: "Les jetons", content: { "application/json": { schema: { type: "array", items: ref("JetonApi") } } } } },
        },
        post: {
          summary: "Créer un jeton",
          description: "Le secret est dans la réponse, une seule fois. Il commence par bruno_pat_. On ne garde que son empreinte SHA-256.",
          requestBody: corps("CreerJeton"),
          responses: { 200: { description: "Le jeton, secret compris", content: { "application/json": { schema: ref("JetonEmis") } } } },
        },
      },
      "/api/jetons/{id}/revoquer": {
        parameters: [idTache],
        post: {
          summary: "Révoquer un jeton",
          description: "L'accès est coupé immédiatement. Le jeton reste dans la liste, marqué révoqué. Pas le sien : introuvable.",
          responses: { 200: { description: "Les jetons, à jour" }, 404: { description: "Pas le vôtre" } },
        },
      },
      "/api/agendas": {
        get: {
          summary: "Les Agendas de l'Espace",
          description: "Ceux de tout le monde : le Calendrier les montre tous. Jamais leur secret.",
          responses: { 200: { description: "Les Agendas", content: { "application/json": { schema: { type: "array", items: ref("Agenda") } } } } },
        },
        post: {
          summary: "Brancher un lien iCal",
          description: "L'adresse secrète d'un agenda Outlook ou Google, pour n'importe quel Membre. Lue tout de suite : un lien qui ne répond pas est refusé. Google et Microsoft se branchent par OAuth (/api/auth/agenda/{fournisseur}), pour soi seulement.",
          requestBody: corps("AjouterLienAgenda"),
          responses: { 200: { description: "Les Agendas, à jour" }, 422: { description: "Lien illisible, ou déjà branché sous ce nom" } },
        },
      },
      "/api/agendas/{id}": {
        parameters: [idTache],
        patch: {
          summary: "Colorer un Agenda",
          description: "Sa couleur sur le Calendrier. `null` lui rend celle de son Membre.",
          requestBody: corps("ColorerAgenda"),
          responses: { 200: { description: "Les Agendas, à jour" }, 404: { description: "Inconnu" }, 422: { description: "Pas une couleur #RRGGBB" } },
        },
        delete: { summary: "Débrancher un Agenda", description: "Le secret est effacé. Les événements n'étaient pas gardés.", responses: { 200: { description: "Les Agendas, à jour" }, 404: { description: "Inconnu" } } },
      },
      "/api/agendas/evenements": {
        get: {
          summary: "Les événements de la période",
          description: "Lus à la demande chez Google, Microsoft ou au lien iCal. Un Agenda qui ne répond pas est listé dans `erreurs`, les autres répondent quand même.",
          parameters: [
            { name: "du", in: "query", required: true, schema: { type: "string", format: "date" } },
            { name: "au", in: "query", required: true, schema: { type: "string", format: "date" } },
          ],
          responses: { 200: { description: "Les événements", content: { "application/json": { schema: ref("LectureAgendas") } } } },
        },
      },
      "/api/mcp": {
        post: {
          summary: "MCP Streamable HTTP",
          description:
            "Outils d'agent, authentifiés par la session ou par un jeton personnel " +
            "(Authorization: Bearer bruno_pat_…). Stateless, sans Redis. " +
            "Pas d'outil pour supprimer une Tâche.",
          responses: { 200: { description: "Réponse MCP" }, 401: { description: "Jeton absent, invalide, révoqué, ou Membre désactivé" } },
        },
        get: {
          summary: "MCP Streamable HTTP",
          description: "Le même point d'entrée, sans session de transport.",
          responses: { 200: { description: "Réponse MCP" }, 401: { description: "Non authentifié" } },
        },
      },
      "/api/affectations": {
        get: { summary: "Les Affectations", description: "Ce à quoi on peut travailler, désactivées comprises.",
          responses: { 200: { description: "La liste", content: { "application/json": { schema: { type: "array", items: ref("Affectation") } } } } } },
        post: { summary: "Ajouter une Affectation", requestBody: corps("AjouterAffectation"), responses: { 200: { description: "La liste" }, 422: { description: "Nom déjà pris" } } },
      },
      "/api/affectations/en-cours": {
        get: { summary: "Qui est sur quoi", description: "Chaque Membre actif avec ses Affectations du moment.",
          responses: { 200: { description: "Par Membre", content: { "application/json": { schema: { type: "array", items: ref("AffectationsMembre") } } } } } },
        post: { summary: "« Aujourd'hui je suis sur MONKA »", description: "Continue, plusieurs à la fois sans limite. Sans membreId c'est moi, sans debut c'est aujourd'hui. Déjà dessus : rien ne double.",
          requestBody: corps("PoserAffectation"), responses: { 200: { description: "Qui est sur quoi, à jour" }, 422: { description: "Affectation désactivée" } } },
      },
      "/api/affectations/en-cours/{id}/fin": {
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        post: { summary: "« Je ne suis plus dessus »", description: "L'unique action : la fin se pose au jour même. L'historique reste.", responses: { 200: { description: "Qui est sur quoi, à jour" } } },
      },
      "/api/affectations/historique": {
        get: { summary: "« Hier j'étais sur MONKA »", description: "Tout, fini compris, du plus récent au plus ancien.",
          parameters: [{ name: "membreId", in: "query", schema: { type: "string", format: "uuid" } }],
          responses: { 200: { description: "L'historique", content: { "application/json": { schema: { type: "array", items: ref("Sur") } } } } } },
      },
      "/api/affectations/{id}": {
        parameters: [idTache],
        patch: { summary: "Désactiver ou réactiver", description: "Le geste normal : l'historique ne doit pas se trouer.", requestBody: corps("ActiverAffectation"), responses: { 200: { description: "La liste" } } },
        delete: { summary: "Supprimer", description: "Définitif : les périodes qui la nomment partent avec. Pour l'enlever sans trouer l'historique, désactivez-la (PATCH).", responses: { 200: { description: "La liste" } } },
      },
      "/api/direct": {
        get: { summary: "Le direct", description: "Un flux qui reste ouvert (SSE). Le serveur envoie l'état — empreinte et présents — dès qu'il change, et se referme au bout de quatre minutes : le navigateur rouvre seul.", responses: { 200: { description: "text/event-stream" } } },
      },
      "/api/taches/{id}/fichiers": {
        parameters: [idTache],
        get: { summary: "Les fichiers d'une Tâche", description: "Noms, types et poids ; jamais les octets.", responses: { 200: { description: "Les vignettes" } } },
        post: { summary: "Poser un fichier", description: "Le corps est le fichier : `content-type` dit lequel, `x-nom` comment il s'appelle. Image (PNG, JPEG, WebP, GIF) ou PDF, 20 Mo au plus.", responses: { 200: { description: "Les vignettes, à jour" }, 422: { description: "Type refusé, ou trop lourd" } } },
      },
      "/api/fichiers/{id}": {
        parameters: [idTache],
        get: { summary: "Le fichier lui-même", description: "Rangé en privé : c'est cette route qui vérifie qui demande. Son identifiant ne change jamais, la réponse se garde indéfiniment.", responses: { 200: { description: "L'image ou le PDF" } } },
        delete: { summary: "Retirer un fichier", description: "N'importe qui : il est posé sur une Tâche, pas sur quelqu'un.", responses: { 200: { description: "La Tâche concernée" } } },
      },
      "/api/membres/{id}/avatar": {
        parameters: [idTache],
        get: { summary: "La photo d'un Membre", description: "L'image elle-même, pour les pages web : elles donnent son adresse au lieu de recopier la photo dans chaque carte. L'adresse porte une empreinte (?v=), la réponse se garde indéfiniment.", responses: { 200: { description: "image/jpeg, image/png ou image/webp" }, 404: { description: "Pas de photo" } } },
      },
      "/api/affectations/{id}/journal": {
        parameters: [idTache],
        get: { summary: "L'état des lieux d'une Affectation", description: "Qui est dessus, qui y est passé, et le journal du plus récent au plus ancien.", responses: { 200: { description: "L'état des lieux" } } },
        post: { summary: "Écrire au journal", description: "Daté, signé, jamais écrasé : on ajoute, on n'édite pas.", requestBody: corps("EcrireAuJournal"), responses: { 200: { description: "L'état des lieux, à jour" } } },
      },
      "/api/journal/{id}": {
        parameters: [idTache],
        delete: { summary: "Effacer une entrée", description: "La sienne seulement : le journal est un passé commun.", responses: { 200: { description: "L'Affectation concernée" }, 422: { description: "Ce n'est pas la vôtre" } } },
      },
      "/api/pouls": {
        post: { summary: "Je suis là", description: "Dit où l'on regarde, et rapporte qui d'autre est là plus une empreinte de ce qui est affiché : si elle change, la page se redemande.", requestBody: corps("Battre"), responses: { 200: { description: "Les présents et l'empreinte" } } },
      },
      "/api/push/abonnements": {
        get: { summary: "Mes appareils abonnés", description: "Ceux qui recevront mes Relances en notification.", responses: { 200: { description: "Les appareils" } } },
        post: { summary: "Abonner cet appareil", description: "Ce que le navigateur donne quand on accepte. Le même endpoint remplace, il ne s'ajoute pas.", requestBody: corps("AbonnerAppareil"), responses: { 200: { description: "Les appareils" } } },
      },
      "/api/push/abonnements/{id}": {
        parameters: [idTache],
        delete: { summary: "Ne plus rien recevoir sur cet appareil", responses: { 200: { description: "Les appareils restants" } } },
      },
      "/api/push/iphone": {
        post: { summary: "Abonner l'iPhone", description: "Le jeton APNs de l'app. Renvoyé à chaque lancement : Apple le change quand il veut.", requestBody: corps("AbonnerIphone"), responses: { 200: { description: "Les appareils" } } },
      },
      "/api/push/essai": {
        post: { summary: "Envoyer un essai", description: "La même notification qu'une Relance, tout de suite, à moi seul. Rien n'est tracé : on peut recommencer.", responses: { 200: { description: "Combien sont parties" }, 422: { description: "Aucun appareil abonné" } } },
      },
      "/api/recurrences": {
        get: { summary: "Les Récurrences", responses: { 200: { description: "Les règles", content: { "application/json": { schema: { type: "array", items: ref("Recurrence") } } } } } },
        post: { summary: "Créer une règle", description: "Assigné obligatoire : ses Tâches entrent Sur le feu. decalages = {0, 2, 4} pour lundi, mercredi, vendredi.", requestBody: corps("PoserRecurrence"), responses: { 200: { description: "La règle" } } },
      },
      "/api/recurrences/{id}": {
        parameters: [idTache],
        get: { summary: "Une règle", responses: { 200: { description: "La règle", content: { "application/json": { schema: ref("Recurrence") } } } } },
        put: { summary: "Modifier une règle", description: "Sans effet sur les Tâches déjà fabriquées (règle 20).", requestBody: corps("PoserRecurrence"), responses: { 200: { description: "La règle" } } },
        delete: { summary: "Supprimer une règle", description: "Les Tâches nées de la règle restent.", responses: { 204: { description: "Supprimée" } } },
      },
      "/api/projets": {
        get: { summary: "Les Projets", description: "Exactement une Affectation, sur un autre axe : même objet, même mécanique.", responses: { 200: { description: "Les Projets", content: { "application/json": { schema: { type: "array", items: ref("Affectation") } } } } } },
        post: { summary: "Ajouter un Projet", requestBody: corps("AjouterAffectation"), responses: { 200: { description: "Les Projets" } } },
      },
      "/api/projets/{id}": {
        parameters: [idTache],
        patch: { summary: "Désactiver ou réactiver un Projet", requestBody: corps("ActiverAffectation"), responses: { 200: { description: "Les Projets" } } },
        delete: { summary: "Supprimer un Projet", description: "Définitif : les périodes qui le nomment partent avec. Sinon, désactivez-le (PATCH).", responses: { 200: { description: "Les Projets" } } },
      },
      "/api/projets/en-cours": {
        get: { summary: "Qui est sur quel Projet", responses: { 200: { description: "Par Membre", content: { "application/json": { schema: { type: "array", items: ref("AffectationsMembre") } } } } } },
        post: { summary: "Se poser sur un Projet", requestBody: corps("PoserAffectation"), responses: { 200: { description: "Par Membre" } } },
      },
      "/api/projets/en-cours/{id}/fin": {
        parameters: [idTache],
        post: { summary: "Ne plus être sur ce Projet", description: "La fin se pose au jour même, l'histoire reste.", responses: { 200: { description: "Par Membre" } } },
      },
      "/api/projets/historique": {
        get: { summary: "Les Projets d'un Membre, fini compris", parameters: [{ name: "membreId", in: "query", schema: { type: "string", format: "uuid" } }], responses: { 200: { description: "Du plus récent au plus ancien", content: { "application/json": { schema: { type: "array", items: ref("Sur") } } } } } },
      },
      "/api/planning": {
        get: {
          summary: "Le Planning",
          description: "Les Projets avec leurs Phases et leurs Jalons, du plus tôt au plus tard. Un Projet désactivé est terminé : il n'apparaît qu'avec termines=1. Un Projet masqué n'apparaît qu'avec masques=1.",
          parameters: [
            { name: "termines", in: "query", schema: { type: "string", enum: ["0", "1"] } },
            { name: "masques", in: "query", schema: { type: "string", enum: ["0", "1"] } },
          ],
          responses: { 200: { description: "Les Projets du Planning", content: { "application/json": { schema: { type: "array", items: ref("ProjetPlanning") } } } } },
        },
      },
      "/api/planning/{id}": {
        parameters: [idTache],
        patch: { summary: "Masquer un Projet du Planning, ou l'y remettre", description: "Le Projet reste un Projet partout ailleurs ; ses Phases et ses Jalons sont gardés.", requestBody: corps("MontrerProjet"), responses: { 200: { description: "Le Projet du Planning", content: { "application/json": { schema: ref("ProjetPlanning") } } } } },
      },
      "/api/phases": {
        post: { summary: "Ajouter une Phase à un Projet", description: "Les jours sont ramenés au lundi de leur semaine.", requestBody: corps("PoserPhase"), responses: { 200: { description: "Le Projet du Planning", content: { "application/json": { schema: ref("ProjetPlanning") } } }, 422: { description: "La fin est avant le début" } } },
      },
      "/api/phases/{id}": {
        parameters: [idTache],
        put: { summary: "Modifier une Phase", requestBody: corps("ModifierPhase"), responses: { 200: { description: "Le Projet du Planning" } } },
        delete: { summary: "Supprimer une Phase", responses: { 200: { description: "Le Projet du Planning" } } },
      },
      "/api/jalons": {
        post: { summary: "Ajouter un Jalon à un Projet", description: "Livrable, facturation, ou comité et validation. Le jour est ramené au lundi de sa semaine.", requestBody: corps("PoserJalon"), responses: { 200: { description: "Le Projet du Planning", content: { "application/json": { schema: ref("ProjetPlanning") } } } } },
      },
      "/api/jalons/{id}": {
        parameters: [idTache],
        put: { summary: "Modifier un Jalon", requestBody: corps("ModifierJalon"), responses: { 200: { description: "Le Projet du Planning" } } },
        delete: { summary: "Supprimer un Jalon", responses: { 200: { description: "Le Projet du Planning" } } },
      },
      "/api/sujets": {
        get: {
          summary: "Les Sujets d'une semaine",
          description: "Ce dont on parle au Weekly, rangé en trois encarts : skills, projects, wins. Rien à cocher : la semaine suivante repart d'une page blanche.",
          parameters: [{ name: "lundi", in: "query", required: true, schema: { type: "string", format: "date" } }],
          responses: { 200: { description: "Les Sujets", content: { "application/json": { schema: { type: "array", items: ref("Sujet") } } } } },
        },
        post: {
          summary: "Poser un Sujet",
          description: "Sur sa liste ou celle d'un autre — c'est une réunion, pas un dossier personnel.",
          requestBody: corps("PoserSujet"),
          responses: { 200: { description: "Le Sujet", content: { "application/json": { schema: ref("Sujet") } } } },
        },
      },
      "/api/sujets/{id}": {
        parameters: [idTache],
        patch: { summary: "Changer à qui il est, ou ce qu'il dit", requestBody: corps("ModifierSujet"), responses: { 200: { description: "Le Sujet", content: { "application/json": { schema: ref("Sujet") } } } } },
        delete: { summary: "Retirer un Sujet", responses: { 204: { description: "Retiré" } } },
      },
      "/api/perso": {
        get: {
          summary: "Mon Perso",
          description: "Ce que le Membre qui parle veut se rappeler, et que lui seul voit — la seule exception au « tout le monde voit tout ». Le reste à faire d'abord, dans l'ordre où on l'a noté ; le coché ensuite.",
          responses: { 200: { description: "Mes lignes", content: { "application/json": { schema: { type: "array", items: ref("Perso") } } } } },
        },
        post: { summary: "Noter une ligne dans mon Perso", requestBody: corps("PoserPerso"), responses: { 200: { description: "La ligne", content: { "application/json": { schema: ref("Perso") } } } } },
      },
      "/api/perso/{id}": {
        parameters: [idTache],
        patch: { summary: "La reformuler, la cocher, la décocher", requestBody: corps("ModifierPerso"), responses: { 200: { description: "La ligne", content: { "application/json": { schema: ref("Perso") } } }, 404: { description: "Introuvable — y compris celle d'un autre" } } },
        delete: { summary: "Retirer une ligne", responses: { 204: { description: "Retirée" }, 404: { description: "Introuvable — y compris celle d'un autre" } } },
      },
      "/api/perso/cochees": {
        delete: { summary: "Retirer tout ce que j'ai coché", responses: { 204: { description: "Le ménage est fait" } } },
      },
      "/api/taches/{id}/rouvrir": {
        parameters: [idTache],
        post: { summary: "Rouvrir une Tâche finie", description: "Un Terminé ou un Abandonné de trop : la fin s'efface, Bucket, Statut et Engagement sont restés.", responses: { 200: { description: "La Tâche, rouverte" }, 409: { description: "Pas de fin à annuler" } } },
      },
      "/api/taches/{id}/reports": {
        parameters: [idTache],
        get: { summary: "L'historique des Reports", responses: { 200: { description: "Les Reports, du plus récent au plus ancien" } } },
      },
    },
    components: {
      schemas: Object.fromEntries(
        Object.entries(composants).map(([nom, schema]) => [nom, z.toJSONSchema(schema, { io: "input" })]),
      ),
    },
  };
}
