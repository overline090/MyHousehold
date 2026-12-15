# Interface web du serveur

> **État** : l'**assistant d'installation**, la **connexion**, le **cadre** (menu vert
> foncé à gauche, déplié ou replié, le compte en bas ; disposition téléphone), l'**accueil en tuiles
> personnalisables** la page **Tâches** (liste par groupe, fiche complète, validation, détails mis en forme)
> l'**Agenda** (mois, semaine, jour, liste, fiche d'un rendez-vous), le **Foyer** (membres,
> ce qui a été fait ce mois-ci, réglages en lecture), **Mon profil**, **Mes appareils**, **Mes agendas**,
> **Préférences** (apparence appliquée, page à l'ouverture), **mot de passe oublié** et, dans
> l'Administration, les **Membres** (inviter, gérer, code de mot de passe oublié), les **Statuts
> et droits**, les **Réglages du foyer** (avec la copie automatique), les **Agendas**, le **Serveur** et
> l'**Activité** sont écrits, et joués dans un vrai navigateur contre un vrai
> serveur (`scripts/wizard-e2e.js`, `scripts/web-e2e.js`, `scripts/agendas-web-e2e.mts`). Les autres pages ont leur
> maquette validée et le disent en attendant.

Le serveur expose une interface web, en plus de son API. Elle n'est pas une
deuxième application : c'est le même foyer, vu depuis un navigateur.

## Ce qu'elle sert

| Domaine | Contenu | Pourquoi au navigateur plutôt qu'à l'app |
|---|---|---|
| **Installation** ✅ | L'assistant pas à pas ([setup-wizard.md](setup-wizard.md)) | Il faut bien une interface avant d'avoir un compte et un téléphone appairé |
| **Administration** | Comptes, **statuts et droits**, santé du serveur, balayages, sauvegardes, mises à jour, journaux | Se fait assis, rarement, et demande de lire des choses longues |
| **Le foyer au quotidien** | Accueil, tâches, tâches de fond, agenda | Un écran dans la cuisine, un ordinateur portable sur la table, un membre sans téléphone Android |
| **Saisie confortable** | Créer une tâche récurrente compliquée, relire l'historique | Un vrai clavier et un grand écran valent mieux qu'un pouce sur un formulaire de récurrence |

La **configuration des statuts et de leurs droits**, comme la configuration générale
du foyer, ne se fait **que** là : un réglage qui engage la sécurité du foyer se fait
assis, sur un vrai écran, pas au pouce entre deux portes. L'app Android affiche les
statuts, elle ne les modifie pas.

Les maquettes validées de la partie connectée sont dans
[`mockups/cadre/`](mockups/cadre/README.md) ; celles de [`mockups/`](mockups/README.md)
les ont précédées.

La session du navigateur passe par un cookie `HttpOnly` (voir [api.md](api.md)) : le
jeton d'accès vit en mémoire de la page, et recharger la page reprend la session sans
redemander le mot de passe.

**Connecter son téléphone.** Mon compte › Mes appareils › « Connecter mon téléphone »
affiche, à la demande, un QR code valable 5 minutes et une seule fois. Scanné dans
l'app, il règle l'adresse du serveur — son nom de domaine, sous-domaine compris, s'il
en a un ; l'adresse de la maison en secours — et ouvre le compte sans mot de passe. La
page relit la liste des appareils toutes les 3 secondes et masque le QR code dès que le
téléphone est arrivé. Le QR code d'Administration › Serveur porte lui aussi le nom de
domaine.

**L'accueil en tuiles.** En mode Personnaliser, chaque tuile se redimensionne à la
souris par son coin, son bord droit ou son bord bas. La largeur se cale sur les 12
colonnes de la grille ; la hauteur s'aimante sur le bas d'une tuile voisine de la même
ligne, sinon sur une longueur entière (une unité ≈ 1 cm à l'écran, 1,05 → 1). Lâchée
par sa poignée au milieu d'une autre tuile, une tuile échange sa place avec elle ;
sur son bord gauche ou droit, elle s'insère à côté. Largeur (`colonnes`) et hauteur
(`hauteur`, en pixels, absente = celle du contenu) sont enregistrées dans le compte.

**La page Tâches.** Toutes les tâches, rangées par groupe, avec leur règle en clair et
la prochaine fois. La fiche, en panneau, crée ou modifie une tâche : récurrente (tous
les N jours, jours de la semaine, dates du mois ou de l'année, toutes les N semaines ou
N mois — avec une heure ou toute la journée, et un **premier jour** qui peut être dans
le futur), de fond (à refaire dans les N jours) ou ponctuelle (avec ou sans date
limite). L'aperçu des trois prochaines fois, avec qui s'en charge à tour de rôle, suit
la saisie. Le « + », en tête de la page, ouvre la fiche complète. Une tâche de fond
peut **commencer** plus tard : avant ce jour, elle attend, grisée. Le crayon d'un titre
de groupe modifie le groupe (nom, icône, couleur) ou le supprime ; ses tâches restent,
sans groupe.

**Les tâches longues** (rénover la terrasse) ont un début et une date limite
facultatifs. Chaque jour où l'on y travaille, « Fait aujourd'hui » le note dans leur
journal, avec une note si l'on veut ; « Terminée » les range sous « Terminées », d'où
« Reprendre » les ramène. Orange une semaine avant la date limite, rouge après. Leur
fiche montre les jours travaillés, depuis quand, ce qui reste, les quatorze derniers
jours et le journal. L'accueil les montre dans « En cours ».

**Un rendez-vous importé** (Google, CalDAV) s'ouvre d'un clic dans son agenda
d'origine, dans un nouvel onglet, quand le serveur en connaît la page : la liste le
marque « importé ↗ ». Cette page n'est donnée qu'au propriétaire du compte ; pour
les autres, et sans page, le clic ouvre la fiche en lecture seule, qui porte aussi
« Ouvrir dans Google Agenda ↗ ».

**Les tâches récurrentes du jour** sont toujours sur l'accueil, faites, passées ou
encore à faire. Préférences peut masquer celles des jours passés : elles quittent
« En retard » et restent dans Tâches.

**Valider une tâche.** Ouvrir une tâche, depuis Tâches ou l'Accueil, montre d'abord
où elle en est — à faire aujourd'hui et pour qui, en retard, faite (à quelle heure et
par qui), ou quand elle commence — avec « C'est fait », « Passer cette fois » et
« Annuler : pas encore faite » ; puis ses détails, les dernières fois (faite, manquée
ou passée, par qui, en retard ou non) et les prochaines. « Modifier » ouvre la fiche.

**Les détails** se mettent en forme (gras, italique, souligné, barré, couleur du
texte — de la palette ou personnalisée —, surligneur de la palette, listes, cases à
cocher). À la lecture, les téléphones
(appeler, copier), les adresses (ouvrir dans la carte, copier), les liens et ce que
repèrent les règles de **copie automatique** (Administration › Réglages du foyer)
deviennent utilisables d'un appui.

**Couleurs et icônes.** Chaque choix de couleur (statuts, groupes, stock, texte des
détails) propose sa palette et une pastille « + » qui ouvre le sélecteur de couleur du
navigateur. Les groupes de tâches et le stock prennent une icône : aucune, une de la
liste, ou « Perso », un emoji ou une à deux lettres posé sur la couleur ; le stock
accepte aussi une image importée. Un groupe se modifie depuis Administration ›
Réglages du foyer.

**Mes agendas** (menu du compte, et Mon profil). Chacun y lie **ses** comptes
Google ou CalDAV (Nextcloud, iCloud, Fastmail, autre) avec le « + » de la page. Chaque
compte est une carte : son état (actif, en pause, à reprendre), ses agendas, ce qu'il
a importé et envoyé, « Synchroniser maintenant » ; à droite, les derniers échanges.
Les réglages d'un compte (`/agendas/:id`) se lisent en deux cartes, une par sens :
*Vers le foyer* (agendas à importer, « Seulement mes créneaux » ou « Le titre et le
lieu », qui les voit) et *Avec le foyer, dans les deux sens* (l'agenda au nom du
foyer, quels rendez-vous y copier, qui voit ce qu'on y ajoute). Avant d'activer, un
**essai à blanc** montre ce qui va se passer. Un compte en pause se reprend sur sa
carte (reconnecter Google, ou ressaisir le mot de passe). Quand beaucoup de
rendez-vous disparaissent d'un coup de l'agenda du foyer, un bandeau, en haut de
toutes les pages, demande s'il faut les supprimer du foyer ou les garder.
Administration › Agendas (`MANAGE_SERVER`) règle le client OAuth de Google, avec les
étapes de la console Google et l'adresse de retour à copier. Fonctionnement :
[calendar-sync.md](calendar-sync.md).

**Les plugins.** Administration › Plugins liste ceux livrés avec MyHousehold ; un
administrateur du serveur (`MANAGE_SERVER`) les active pour tout le foyer. **Gestion de stock** ajoute la
page Stock et la tuile « À racheter » : des tableaux (garde-manger, salle de bain…)
avec une icône, un emoji ou une image, rangés par **groupe** (la pharmacie : groupe A,
groupe B — « Groupes du tableau »), et des articles avec quantité, minimum, péremption, lien
pour racheter et détail. La page Stock montre les tableaux dans une colonne, et pour le
tableau choisi trois compteurs qui filtrent (articles, à racheter, bientôt périmés). Sous le
minimum, l'article passe « À racheter » et sa ligne en rouge ; à 15 jours de sa péremption,
« Bientôt périmé », en ambre. Les groupes n'ont pas de fond : seule la couleur d'une ligne
dit qu'il faut agir. **Chaque entrée et chaque sortie se déclare** — « Entrée » et
« Sortie » sur chaque ligne : une quantité (au moins 1, jamais plus que le stock pour une
sortie) et une raison facultative, gardée dans l'historique. Pas de « + / − » qui change
le stock en douce : la quantité ne se saisit à la main qu'à la création de l'article. Un
clic sur l'article ouvre sa **fiche** : le stock et le minimum, Entrée, Sortie, Modifier,
la poubelle, la péremption, le **code-barres** (en chiffres ou dessiné — EAN-13, EAN-8,
UPC-A, sinon Code 128 ; le choix se retient), le lien pour racheter, le **détail** et les
entrées et sorties. Un code-barres ou un QR code, scanné dans l'app ou tapé par une
douchette dans « Lire un code-barres », ouvre la sortie de l'article. « Déclarer une
sortie » retire d'un coup ce qu'on a pris, dans un ou plusieurs tableaux, et prévient de ce
qui passera sous le minimum. La poubelle rouge demande confirmation.


**Santé** (plugin) ajoute la page Santé et les tuiles « Boire » et « Sport aujourd'hui »
de l'accueil. Trois onglets : **Boire** (bu sur l'objectif du jour, une jauge avec le
trait de ce qu'on prévoyait à cette heure-ci, Verre, Tasse, Bouteille, Autre, la liste
du jour et les 7 derniers jours), **Poids** (moyenne de la semaine, courbe lissée sur
4 pesées avec la ligne de l'objectif, IMC et tour de taille, « Me peser ») et **Sport**
(des rappels : nom, jours, une heure commune ou une par jour — pas de programme ni de
score). L'œil ouvre « Qui voit quoi » : tout est privé au départ, chacun montre au
foyer ce qu'il veut, et ceux qui suivent un enfant règlent ce qu'ils voient. La roue
règle l'objectif d'eau (repères EFSA homme 2 L, femme 1,6 L, selon l'âge, ou le sien ;
+ 0,5 L les jours de sport) et l'objectif de poids (jamais sous un IMC de 18,5, aucun
pour les moins de 18 ans). Les puces du haut montrent, en lecture seule, ce que les
autres partagent.

Ce qu'elle ne fait **pas** : notifications push, mode hors-ligne, scan par l'appareil photo.
Ce sont des choses de téléphone, et prétendre les faire au navigateur donnerait une
version dégradée de l'app.

## Choix techniques

| Choix | Pourquoi | Écarté |
|---|---|---|
| **Application à page unique**, construite en statique et servie par Nest | Un Raspberry Pi sert des fichiers statiques sans effort ; le rendu serveur lui coûterait du processeur à chaque page. Et l'API REST existe déjà, elle n'a rien à dupliquer | Rendu côté serveur (Nuxt, Next) : une dépendance de plus et du calcul sur une machine lente |
| **Svelte + Vite + TypeScript** | Le poids transféré compte : la première visite se fait souvent par Wi-Fi domestique depuis un téléphone pendant l'installation. Svelte n'embarque pas de moteur de rendu dans le paquet. Mesuré sur l'assistant : **19 ko compressés**, tout compris | React : plus de contributeurs potentiels, mais deux à trois fois le poids pour ce que fait cette interface |
| **Authentification par cookie `httpOnly`** | Un jeton dans `localStorage` est lisible par n'importe quelle faille d'injection de script. Le navigateur n'a pas besoin de voir le jeton | Réutiliser le `Bearer` du mobile : simple, mais met le jeton à portée du JavaScript de la page |
| **Pas de dépendance externe au chargement** | Le foyer doit s'ouvrir même sans accès à Internet — un serveur domestique derrière une box coupée reste utilisable sur le réseau local | Polices et scripts depuis un CDN |

Le mobile garde le `Bearer` : il stocke son jeton dans le trousseau du système, pas
dans un navigateur, et n'a pas de problème d'injection de script.

Conséquence côté API : une session navigateur est créée par `POST /api/v1/auth/login`
avec `?client=web`, qui pose le jeton de rafraîchissement dans un cookie
`httpOnly; Secure; SameSite=Strict` au lieu de le renvoyer dans le corps. Le jeton
d'accès, lui, reste en mémoire de la page. Même modèle de rotation, même détection de
rejeu.

## Le style

Sobre et net (maquettes validées : `docs/mockups/style/`, direction **C6**) : coins à
6–8 px, pas de boutons en pilule, une couleur d'accent (sarcelle) et, pour dire l'état,
le rouge (à faire, à racheter, en retard) et l'ambre (bientôt). Le menu est une colonne
vert foncé, la même en thème clair et sombre : le foyer en haut, avec le bouton pour le
replier ; les pages ; puis Préférences, À propos et le compte (photo, nom, statut), qui
ouvre le menu du compte. Chaque page a son titre en tête, avec ses boutons et un seul
« + » à droite. Les couleurs passent toutes par les jetons de `web/src/styles.css`, si
bien que le thème sombre suit sans exception.

## Accessibilité et confort

Les mêmes exigences que l'app : cibles de 44 px minimum, jamais la couleur seule pour
porter une information, lisible à 200 % de zoom, thème clair et sombre suivant le
système. Et une contrainte propre au navigateur : l'interface doit être utilisable
**au clavier seul**, parce qu'un écran de cuisine est parfois piloté par une
télécommande ou un clavier sans souris.

## Où ça vit

```
web/              l'interface (Vite + Svelte)
web-dist/         le résultat construit, servi en statique par Nest
```

`npm run build:web` construit l'interface, `npm run build:all` construit les deux.
Le serveur démarre très bien **sans** `web-dist/` : il ne sert alors que l'API, ce
qui est le cas en développement, où `npm run dev:web` sert l'interface à côté avec
rechargement à chaud.

Un détail de routage mérite d'être connu : `/setup` est la **page**, `/setup/...`
sont les **routes de l'API**. Le routeur répondrait 404 sur la page sans un point
d'entrée explicite, puisque le préfixe lui appartient déjà.

**Créer une fiche** ne demande qu'un nom, une image et une couleur : aucun modèle
n'est proposé. Elle part d'une page d'accueil vide, qu'on compose bloc par bloc
(texte, numéros, photo, Wi-Fi, choix…).

**Les blocs de choix** remplacent les anciens « Bouton vers une page » et
« Symptômes ». Chaque choix a une image, un titre et une description, chacun
facultatif (au moins une image ou un titre pour s'afficher ; une image seule
demande un texte pour les lecteurs d'écran).

- **Choix unique** : une question facultative, puis une ligne par choix,
  « choix → page » (ou un lien vers un site). La page cible peut se créer depuis
  la liste. Le visiteur voit des cartes ; un toucher ouvre la page ou le lien.
- **Choix multiples** : la liste de tous les choix, à part, puis en dessous ce que
  donnent les choix. Chaque résultat dit « Quand [choix…] » et propose des choses
  (articles du stock, si le plugin est activé, ou propositions libres avec une
  note), ou mène à une page ou à un lien ; il peut porter une note « à savoir », en
  orange. Le visiteur touche un ou plusieurs choix (puces, ou tuiles dès qu'un choix
  a une image ou une description) : s'affichent les résultats dont tous les choix
  sont touchés, les combinaisons les plus précises d'abord.

L'**avertissement santé** (« ce n'est pas un avis médical », 15, 112, centre
antipoison) se coche dans la colonne de gauche de l'éditeur ; il ne s'ajoute plus
tout seul. Les fiches d'avant 0.19 sont relues sans rien perdre : les symptômes
deviennent un bloc Choix multiples, les boutons qui se suivent un bloc Choix
unique, et l'avertissement reste là où il s'affichait.

### La page d'une fiche

`/f/<slug>` est une seconde entrée (`web/fiche.html`, `src/fiche/`), à part de
l'interface du foyer : un visiteur n'a pas de compte, et la page ne charge que ce
qu'il lui faut (une vingtaine de Ko ; le lecteur de codes-barres, ZXing, n'arrive
que quand on scanne). Elle est servie avec sa propre politique de sécurité, sans
passage forcé en HTTPS, parce qu'elle vit aussi en HTTP sur le port des fiches.
L'aperçu de l'éditeur dessine la même fiche avec le même composant
(`lib/fiches/RenduFiche.svelte`).

Le scanner passe par une **photo** (`<input type=file capture>`) : en HTTP, le
navigateur ne donne pas la caméra en direct. Le code est lu par le lecteur du
navigateur s'il en a un, sinon par ZXing.

## Ce qui reste à trancher

1. **Un écran de cuisine en affichage permanent** mérite-t-il un mode dédié (gros
   caractères, pas d'interaction, rafraîchissement automatique) ? Probablement oui, et
   c'est peu de travail une fois la vue « Aujourd'hui » faite.
2. **Les maquettes** : à valider avant d'écrire la première ligne d'interface.
