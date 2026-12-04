# Bruno

La to-do partagée de l'entreprise. Un seul Espace, une seule liste, trois personnes.
Outil interne, jamais commercialisé.

Bruno tient sur deux principes, et tout le reste n'est que le minimum nécessaire pour
les servir :

1. **Capturer sans friction.** Une idée doit atterrir dans Bruno en quelques secondes,
   à la voix, depuis le mobile, sans jamais échouer.
2. **La to-do vient te voir.** On ne compte pas sur les Membres pour ouvrir Bruno.
   Bruno les relance.

## Language

### L'espace et les gens

**Espace**:
L'unique conteneur de toutes les Tâches de l'entreprise. Il n'y en a qu'un, il n'est pas
nommé dans l'UI, et il n'a pas de sous-division.
_Avoid_: Workspace, projet, équipe, board

**Membre**:
Une personne de l'entreprise ayant accès à l'Espace. Tous les Membres ont exactement les
mêmes droits : voir tout, éditer tout, supprimer tout — sauf le Perso de chacun. Un Membre a un type — `humain`
aujourd'hui, `agent` un jour — mais seuls les humains existent pour l'instant.
_Avoid_: Utilisateur, compte, admin, rôle

**Perso**:
La liste de ce qu'un Membre veut se rappeler, et que **lui seul voit** — la seule exception au
« tout le monde voit tout » (30 novembre 2026, demandé par Antoine). Rappeler le garagiste, relire
un bail, préparer l'entretien de quelqu'un : ce qui n'a rien à faire sous les yeux des autres.
Ce n'est **pas** une Tâche : ni Bucket, ni Assigné, ni Engagement, ni Report, ni Relance, et elle
n'apparaît ni au Board, ni au Daily, ni dans Fait. Un texte, qu'on coche ou qu'on retire. Elle vit
dans un tiroir qu'on ouvre depuis le rail, ou de la touche P, sur n'importe quelle page. Pour un
autre Membre, une ligne de Perso n'existe pas : l'API la dit introuvable, pas interdite.
_Avoid_: Todo, tâche privée, note, mémo

**Assigné**:
Le Membre unique responsable d'une Tâche. Zéro ou un, jamais plus. Une Tâche sans Assigné
est un état légitime dans À venir et dans Idées — jamais dans Sur le feu.
_Avoid_: Owner, responsable, propriétaire

**Aidant**:
Un Membre qui contribue à une Tâche sans en être responsable. Une Tâche peut en avoir
plusieurs. Les Aidants ne remplacent jamais l'Assigné et ne diluent pas sa responsabilité,
mais ils voient la Tâche chez eux, dans une liste distincte de celles dont ils répondent.
Aidant ou Assigné, n'importe qui peut passer une Tâche en Terminé.
_Avoid_: Co-assigné, collaborateur, participant, watcher

### L'objet central

**Tâche**:
L'unique objet métier du produit. Une chose à faire, portée par un titre. Tous ses autres
champs (Assigné, Aidants, Échéance) sont facultatifs.
_Avoid_: Item, ticket, todo, carte, issue

**Idée**:
Une Tâche sans Assigné ni Échéance, rangée dans le Bucket Idées. Ce n'est pas un objet
distinct : promouvoir une Idée en travail réel, c'est éditer une Tâche existante, jamais
en créer une nouvelle.
_Avoid_: Backlog item, brouillon, note

**Bucket**:
La section dans laquelle vit une Tâche, posée à la main par un Membre — jamais calculée.
Il en existe quatre et exactement quatre : **À trier**, **Sur le feu**, **À venir**, **Idées**.
Une Tâche est dans un et un seul Bucket.
_Avoid_: Colonne, catégorie, liste, statut

**À trier**:
Le Bucket de ce qu'on n'a pas encore placé, et le seul dans lequel une Tâche ne fait qu'attendre.
Elle y reste jusqu'à ce qu'un humain lui donne une destination. Depuis le téléphone, on y envoie
en choisissant « sans date » ; le défaut, lui, est d'entrer Sur le feu. Son compteur est l'un des
deux signaux de santé de Bruno.
_Avoid_: Inbox, boîte de réception, non trié, brouillon

**Trier**:
Donner une destination à une Tâche qui est dans À trier, en choisissant un des trois autres
Buckets. Toujours un acte humain, jamais automatique. Trier vers Sur le feu déclenche le
droit d'entrée.
_Avoid_: Ranger, classer, dispatcher, traiter

**Sur le feu**:
Le Bucket des Tâches sur lesquelles l'équipe travaille maintenant ou dans les tout
prochains jours. Il n'existe pas de notion distincte d'« en cours » : sur le feu, c'est
en cours. Sur le feu a un droit d'entrée : **une Tâche ne peut y entrer sans un Assigné
et un Engagement.** C'est la seule règle de ce genre dans Bruno.
_Avoid_: En cours, urgent, now, sprint

**À venir**:
Le Bucket des Tâches qu'on s'est engagé à faire, mais pas tout de suite.
_Avoid_: Planifié, next, backlog, plus tard

**Idées**:
Le Bucket des Tâches qu'on veut garder sans s'y engager. Ce n'est **pas** une boîte de
réception : une Tâche n'y arrive que parce qu'un humain l'y a rangée. C'est une réserve
choisie, pas un fourre-tout.
_Avoid_: Inbox, someday, icebox, backlog

**Notes**:
Le seul champ libre d'une Tâche. Il n'y a ni commentaires, ni sous-tâches, ni pièces
jointes. La transcription brute d'une Capture vocale y est toujours conservée.
_Avoid_: Description, commentaire, détails

**Rang**:
La position d'une Tâche dans sa liste, et la seule expression de sa priorité. Le rang 1
est ce qu'on fait en premier. Il se change en remontant la Tâche, et il n'existe aucune
échelle de priorité en dehors de lui, et **aucun numéro affiché** : la priorité, c'est la
position dans la pile, et tout le monde sait lire une pile.
_Avoid_: Priorité, P0/P1, importance, poids, urgent

**Statut**:
La position d'une Tâche dans l'avancement du travail : **À faire**, **En cours**, **Bloqué**.
Le Statut n'existe que dans Sur le feu — une Idée ou une Tâche À venir n'en a pas. Terminé
n'est pas un Statut : c'est un état terminal, et la Tâche quitte le board.
_Avoid_: État, avancement, colonne, workflow, stage Bloqué porte toujours une raison — ce qu'on attend, et de qui — lisible sur la carte.

**Terminé**:
État terminal d'une Tâche qui a été faite. Posé à la main par un Membre, jamais déduit.
La Tâche quitte immédiatement le board.
_Avoid_: Done, fermé, complété, archivé

**Abandonné**:
État terminal d'une Tâche qu'on a décidé de ne pas faire. Distinct de Terminé — tuer une
idée proprement est un acte qui a sa valeur, et une Tâche Abandonnée reste consultable.
**Elle ne compte pas dans Fait** : Fait, c'est ce qui a été fait. Elle s'y retrouve d'un clic,
« Voir aussi les abandonnées ».
_Avoid_: Annulé, rejeté, wontfix

**Supprimer**:
Effacer définitivement une Tâche qui n'aurait jamais dû exister : un doublon, une Capture
ratée, une transcription incompréhensible. Rien à voir avec Abandonné, qui enregistre une
décision. Supprimer n'enregistre rien : la Tâche n'a jamais eu lieu.
_Avoid_: Archiver, corbeille, effacer

**Présence**:
Qui regarde Bruno en ce moment, et sur quelle page. Périssable : elle se perd au bout de
quelques secondes sans signe de vie. Elle ne dit pas ce que la personne fait — seulement
qu'elle est là, pour qu'on sache avec qui l'on travaille.
_Avoid_: statut, connecté, en ligne

### Les affectations

**Client**:
Ce à quoi un Membre travaille : un client comme MONKA ou Coup de Pâtes, ou un sujet interne —
`Interne` en est un, et c'est assumé. La liste se gère dans les Réglages. **Désactiver** est le
geste normal : le Client sort des choix, et l'historique continue de le nommer. **Supprimer**
existe aussi, et efface les périodes avec : les Réglages disent combien avant de laisser cliquer.
Un Client ne se pose jamais sur une Tâche ; ce qui s'y passe se note dans son [[Journal]].

Le mot était **Affectation** jusqu'au 28 septembre 2026 — délibérément plus large que « client »,
justement pour couvrir l'interne. Antoine a tranché pour « Client », qui est le mot qu'on emploie
en parlant. **Le code dit encore `affectation`** : table, routes d'API, types, et l'app iOS qui
les appelle. La traduction se fait à la frontière (les mots à l'écran, les messages d'erreur).
Renommer le reste demande une migration et une version iOS : à faire à part, pas en passant.
_Avoid_: Affectation (à l'écran), compte, dossier, mission, projet

**Projet**:
Un second axe de rattachement, **exactement la même chose qu'un Client** et géré pareil :
liste ouverte dans les Réglages, désactiver plutôt que supprimer, on se pose dessus depuis le
bandeau, plusieurs à la fois, et l'historique garde depuis quand. Un Membre peut être sur un
Client *et* sur des Projets ; les deux listes sont indépendantes, et un Projet peut porter le
nom d'un Client. Comme lui, un Projet ne se pose jamais sur une Tâche.
_Avoid_: Chantier, mission, epic, initiative

**Planning**:
Les Projets de l'entreprise semaine par semaine (3 décembre 2026, demandé par Antoine) : une ligne
par Projet, de sa première à sa dernière semaine, avec ses Jalons dessus ; un clic ouvre le Projet,
une ligne par Phase. On y lit la charge de la boîte au nombre de Projets qui se chevauchent. Un
Projet du Planning **est** un Projet de Bruno — même nom, même couleur, même liste dans les
Réglages — et un Projet désactivé y compte comme terminé : il quitte le Planning, on le réactive
depuis les Réglages. Un Projet qui n'a rien à faire sur la charge de la boîte (interne, essai) se
**masque** du Planning : il reste un Projet partout ailleurs, ses dates sont gardées, et on le
retrouve sous « Projets masqués » en bas du Planning. Pas de personnes ni de jours pour
l'instant. Comme partout, tout Membre voit tout et modifie tout. Toute semaine se range par la
date de son lundi : jamais de « S1 » propre à une offre, deux Projets doivent se comparer.
_Avoid_: Gantt (à l'écran), roadmap, plan de charge

**Phase**:
Une période d'un Projet sur le Planning, d'une semaine à une autre, incluses. Les Phases d'un même
Projet peuvent se chevaucher (l'UX commence avant la fin du cadrage).
_Avoid_: Lot, étape, sprint, tâche

**Jalon**:
Un repère d'une semaine sur un Projet, de trois sortes et trois seulement : **livrable**
(losange), **facturation** (rond), **comité ou validation** du client (carré). Ce n'est pas une
Tâche : rien à cocher, pas d'Assigné.
_Avoid_: Milestone, échéance, deadline

**Fichier**:
Ce qu'on pose sur une Tâche pour montrer ou transmettre : une capture d'écran, une photo d'un
tableau blanc, un devis en PDF. On le colle, on le dépose, ou on le choisit. Image (PNG, JPEG,
WebP, GIF) ou PDF, vingt mégaoctets au plus — rien d'autre, et le refus le dit.

Les octets sont rangés **en privé** chez Vercel (Blob) : c'est Bruno qui les sert, après avoir
vérifié qui demande. Un devis client n'a rien à faire derrière une adresse devinable. Les images
ont vécu quelques jours dans la base, faute de stockage (29 septembre 2026) ; elles n'y sont plus.
_Avoid_: Pièce jointe, upload, média, document

**Journal**:
Ce qu'on note sur un Client, daté et signé : « devis envoyé », « ils ne répondent plus »,
« réunion de cadrage le 12 ». Il s'ajoute, il ne s'édite pas — un journal qu'on réécrit ne vaut
plus rien — et chacun n'efface que ses propres lignes. C'est la mémoire d'un Client : Bruno savait
qui était dessus et depuis quand, il ne savait pas où on en était avec eux. Une Tâche n'y figure
pas : elle ne porte jamais de Client.
_Avoid_: Commentaire, note (c'est le champ d'une Tâche), compte rendu, CRM

**Être sur un Client**:
Un Membre est sur un ou plusieurs Clients, à partir d'une date, jusqu'à ce qu'il en sorte. Ce
n'est pas une Tâche : une Tâche a une fin, être sur un Client a une durée. On ne le termine pas
chaque soir pour le recréer le lendemain, et **on ne le coche jamais** : l'unique action est
« je ne suis plus dessus ». L'interface n'a jamais besoin d'un second mot — elle dit simplement
« MONKA ».
_Avoid_: Focus, mission, allocation, timesheet, tâche récurrente

### Le temps et la relance

**Engagement**:
Le jour où un Membre s'engage à faire une Tâche. Ce n'est pas une deadline imposée de
l'extérieur : c'est une promesse qu'on se fait, et qu'on ne peut renégocier que par un
Report explicite. Il vaut le jour même par défaut quand une Tâche entre Sur le feu.
_Avoid_: Échéance, deadline, due date, date limite

**Report**:
L'acte de repousser l'Engagement d'une Tâche. Toujours motivé par une raison écrite, jamais
silencieux. Le nombre de Reports d'une Tâche est visible de tous — c'est le seul indicateur de
santé de Bruno.

Presque toujours le geste de quelqu'un. L'exception est le **glissement du matin** : une Tâche
Sur le feu qu'on devait finir avant aujourd'hui revient au jour même avec un Report sans auteur,
« pas fait le jour dit ». Elle ne disparaît donc pas du jour, et ce qui glisse se compte.

Deux réserves. Une Tâche **Bloquée** ne glisse pas et ne compte rien : elle attend quelqu'un, et
c'est l'attente qu'elle affiche — « bloqué depuis 3 j ». Et reporter à la main une Tâche que le
matin venait de faire glisser **remplace** ce Report au lieu de s'y ajouter : un seul report vécu
ne se compte qu'une fois.
_Avoid_: Snooze, reporter à plus tard, décaler, ajourner

**Relance**:
Une notification poussée à un Membre, à heure fixe, listant ce à quoi il s'est engagé
aujourd'hui et qui n'est pas encore fait. C'est le mécanisme par lequel Bruno vient voir
les gens au lieu d'attendre qu'ils viennent le voir. Une Relance est toujours groupée :
jamais une notification par Tâche. Elle est actionnable sans ouvrir Bruno. Il en existe
trois natures, déduites de leur position dans la journée : le **Point du matin**, les
**Rappels**, le **Bilan**. Les Tâches Bloqué sont exclues des Rappels et du Bilan. Il n'y
a pas de Relance le samedi ni le dimanche, et un Engagement du week-end glisse au lundi
sans compter comme un Report.
_Avoid_: Rappel, notification, alerte, digest

**Récurrence**:
Une règle, configurée depuis le web, qui fabrique des Tâches à date fixe — éventuellement
plusieurs d'un coup, avec des Engagements échelonnés. Les Tâches qu'elle fabrique sont des
Tâches parfaitement ordinaires : une fois nées, elles n'ont plus aucun lien avec la règle.
_Avoid_: Répétition, template, série, cron

**Créneau**:
Une heure à laquelle un Membre veut être relancé. Chacun pose les siennes librement, au
quart d'heure près, avec un minimum de trois : la première de la journée porte le Point du
matin, la dernière porte le Bilan, celles du milieu portent les Rappels — au moins un,
autant qu'on veut. Il n'y a rien d'autre à configurer que des heures.
_Avoid_: Horaire, slot, plage, plage horaire

### Les règles du dépôt

**Migrations et prévisualisations**:
Une seule base Neon sert la production **et** les prévisualisations. Le build d'une PR ne migre
donc plus rien (`web/scripts/migrer.mjs`) : le 30 septembre 2026, la prévisualisation d'une PR
a supprimé une table que la production servait encore, et Bruno a cessé d'ouvrir les fiches
avant même que la PR soit relue. Une prévisualisation se construit contre le schéma tel qu'il
est ; si son code attend une table qui n'existe pas encore, elle seule s'en plaint. Le vrai
remède est une base par environnement — Neon sait brancher.

### Le Calendrier

**Agenda**:
Un calendrier branché sur un Membre : un compte Google, un compte Outlook, ou un **lien iCal** —
l'adresse secrète qu'Outlook et Google savent publier. Autant qu'on veut par personne : le Google
de la boîte, l'Outlook de chez un Client, le Gmail perso. Bruno **lit** et ne garde rien : les
événements se relisent chez leur propriétaire à chaque fois. Un compte Google ou Outlook se branche
par son propriétaire, qui dit oui chez le fournisseur ; un lien iCal se colle pour n'importe qui.
Ce qui ouvre un Agenda — jeton ou lien — est chiffré en base. Sur le Calendrier, chacun voit ses
propres Agendas d'une couleur chacun, et ceux d'un collègue tous de la couleur de ce collègue ; un
Agenda peut aussi recevoir une couleur à lui (le perso d'un côté, le client de l'autre), qui passe avant.
_Avoid_: Calendrier (c'est la page), compte, intégration, synchro

**Calendrier**:
La page qui montre les Agendas de tout le monde, côte à côte : la semaine avec une ligne par
Membre, le jour avec une colonne par Membre, heure par heure. Comme le reste de Bruno, tout le
monde voit tout. Aucun événement ne devient une Tâche, et aucune Tâche n'y apparaît.
_Avoid_: Planning, agenda partagé, disponibilités

### Le rituel

**Daily**:
La réunion d'équipe du matin, et l'écran partagé qui lui sert d'interface. Une colonne par
Membre : son Client du jour, ce qu'il a Sur le feu aujourd'hui, ce qui est Bloqué, et
**ce qu'il a fait hier** — Tâches terminées et Client de la veille. Il n'introduit aucune donnée
qui n'existe déjà ailleurs, mais il se travaille : on y coche, on y glisse une carte d'une
colonne à l'autre, on y ajoute, **on y change le Client de chacun**, et **on ouvre une Tâche
finie** pour montrer ce qui va avec — le tableau, la capture d'écran, les Notes.
_Avoid_: Standup, réunion, dashboard, tableau de bord

**Weekly**:
La réunion de la semaine, et son écran. Comme le Daily, il rappelle le Client de chacun —
mais il porte une chose à lui : trois encarts repliables, *Skills of the week*, *Projects of the
week*, *Wins of the week*, remplis de **Sujets**. Une semaine, une page blanche : rien ne se
traîne d'une semaine à l'autre.
_Avoid_: Rétro, rétrospective, bilan hebdo, points divers

**Sujet**:
Une ligne dans un encart du Weekly : un texte, la personne dont il relève, sa **Rubrique**, et
parfois un lien. Chaque Rubrique dit une chose différente : *Leads* et *Wins* sont **une phrase
courte** (« on a signé AFP ») ; *Skills* et *Posts* sont **un titre et un lien**. *Projects* ne se
remplit pas : c'est le **récap** des Projets de la semaine et de qui a bossé dessus, lu des
Clients déjà posés. N'importe qui écrit sur la liste de n'importe qui — c'est une réunion,
pas un dossier personnel. Un Sujet n'est pas une Tâche : rien à terminer, rien à reporter.
_Avoid_: Point, item, ticket, ordre du jour, todo de réunion

### La capture

**Capture**:
L'acte de créer une Tâche. Principalement vocale et depuis le mobile. Contrainte dure :
une Capture ne peut jamais échouer — la Tâche est créée immédiatement à partir de la
transcription brute, et l'enrichissement arrive après, éventuellement bien après.

Depuis le téléphone, elle propose une date et **entre Sur le feu** pour ce jour-là, à mon nom
(28 septembre 2026, demandé par Antoine) : c'est ce qu'on veut neuf fois sur dix quand on capture
en marchant, et ça évite de retrier le soir ce qu'on savait déjà en le disant. « Sans date » la
laisse dans À trier, comme avant. L'API, elle, ne change pas : une Capture naît toujours À trier,
et c'est le droit d'entrée — Assigné et Engagement — qui la fait passer Sur le feu juste après.
_Avoid_: Ajout, création, quick add, saisie

**Enrichissement**:
La passe LLM qui, après une Capture, propose un titre propre et pré-remplit les champs
explicitement énoncés à l'oral (Assigné, Engagement). Il ne devine jamais ce qui n'a
pas été dit. Toujours soumis à confirmation d'un Membre.
_Avoid_: Parsing, IA, magie, auto-fill
