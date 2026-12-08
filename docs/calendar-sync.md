# Synchronisation des agendas

Objectif : voir dans MyHousehold les disponibilités réelles de chaque membre, sans
l'obliger à ressaisir son agenda ni à exposer le contenu de son agenda
professionnel — et, s'il le veut, retrouver les rendez-vous du foyer dans son propre
agenda.

Deux chemins existent :

- **l'agenda du téléphone** (app Android, depuis la 0.13.0 de l'app) : l'app lit et
  écrit l'agenda du téléphone, sans serveur ;
- **les comptes Google et CalDAV** (serveur 0.13.0) : c'est le serveur qui parle au
  fournisseur, toutes les 15 minutes, que le téléphone soit allumé ou non. C'est ce
  que décrit ce document.

Les deux suivent les mêmes règles de rapprochement (`core/AgendaDuTelephone.kt` côté
app, `src/calendars/rapprochement.ts` côté serveur).

## Modèle

Un `CalendarAccount` appartient à un **utilisateur**, jamais au foyer : c'est son
agenda, il en garde le contrôle et peut le retirer à tout moment. On le lie depuis
l'interface web, **Mes agendas** (menu du compte). Un compte lié ne fait rien tant
que ses réglages n'ont pas été enregistrés une première fois (`activatedAt`) : on
choisit d'abord, on voit ce qui va se passer (essai à blanc), puis on active.

Dans un sens — **ses agendas vers le foyer** :

| Réglage | Effet |
|---|---|
| `selected` | Les agendas du compte à importer. Au premier lien : l'agenda principal seul |
| `busyOnly` | N'importe que la plage horaire, titrée « Indisponible », sans lieu |
| `defaultVisibility` | `HOUSEHOLD` (visible de tous) ou `PRIVATE` (soi seul) |

`busyOnly` est activé **par défaut**. Le réglage le plus protecteur doit être celui
qu'on obtient sans rien configurer. Un événement marqué privé chez le fournisseur
arrive toujours en « Indisponible », quel que soit le réglage.

Dans l'autre — **le foyer vers un agenda dédié** (`pushEnabled`, désactivé par
défaut) :

| Réglage | Effet |
|---|---|
| `pushScope` | `PARTICIPATING` : les rendez-vous où l'on participe ; `ALL` : tous ceux qu'on voit |
| `pushVisibility` | Qui voit, au foyer, ce qu'on ajoute dans l'agenda dédié |

## Les deux fournisseurs

### CalDAV (RFC 4791)

Pour Nextcloud, iCloud, Fastmail, Baïkal, Radicale…

- Adresse du serveur, identifiant, **mot de passe d'application** de préférence.
- Découverte : l'adresse donnée, puis `/.well-known/caldav`, puis
  `/remote.php/dav/` ; `current-user-principal` → `calendar-home-set` → les
  collections qui acceptent des `VEVENT`.
- Lecture par `REPORT calendar-query` sur la fenêtre (récurrences déroulées par
  le serveur, avec `ical.js`).
- Agenda dédié créé par `MKCALENDAR`, écritures par `PUT` (`If-None-Match: *` pour
  une création, `If-Match` pour une modification ou une suppression ; un `412`
  remet le geste au passage suivant).

### Google Calendar (OAuth 2.0)

- Scopes **`calendar.readonly`** (lire tous ses agendas) et
  **`calendar.app.created`** (ne lire et écrire **que** les agendas créés par
  MyHousehold). Le serveur ne peut pas modifier l'agenda principal, même par bug.
- OAuth avec PKCE, `access_type=offline` ; le jeton de rafraîchissement est chiffré
  (`MH_ENCRYPTION_KEY`).
- Pas de `syncToken` : chaque passage relit toute la fenêtre. Pour un foyer, quelques
  centaines d'événements au plus, c'est plus simple et ça n'a pas de cas `410 Gone`.
- Pas de webhooks (`watch`) : ils exigent une URL publique en HTTPS. Polling toutes
  les 15 minutes, et « Synchroniser maintenant » dans l'interface.

**Le client OAuth est celui du foyer.** L'administrateur crée un projet Google
Cloud et un identifiant OAuth, puis le colle dans *Administration → Agendas* (ou
dans `MH_GOOGLE_CLIENT_ID` / `_SECRET`, prioritaires). Pas de relais central :
le projet n'en veut pas. Deux façons de revenir de chez Google :

| Mode | Quand | Comment |
|---|---|---|
| `web` | `MH_PUBLIC_URL` est une adresse publique en HTTPS | Client « Application Web », retour sur `https://<domaine>/calendars/google/callback` |
| `coller` | Sinon (serveur seulement sur le réseau de la maison) | Client « Application de bureau », retour sur `http://localhost` : la page ne s'ouvre pas, on recopie son adresse dans MyHousehold |

Pas à pas : [`self-hosting.md`](self-hosting.md#configurer-oauth-google-optionnel).

## Un passage de synchronisation

```
calendars.sync (toutes les 15 min) → pour chaque compte actif et activé
  │
  ├─ 1. Import : pour chaque agenda choisi, les occurrences d'aujourd'hui − 7 j
  │      à + 90 j. Chaque occurrence devient un rendez-vous IMPORTED
  │      (externalUid = agenda|clé de l'occurrence), le propriétaire en participant.
  │      Ignorés : les événements « disponible », annulés, ou refusés.
  │      Ce qui n'a pas été revu dans la fenêtre est supprimé (soft delete).
  │
  ├─ 2. Envoi (si activé) : relit l'agenda dédié, rapproche avec le foyer
  │      (d'aujourd'hui à + 90 j) grâce à la table PushedEvent, applique les gestes.
  │
  └─ 3. Journal (30 entrées), lastSyncAt — ou lastError
```

La fenêtre complète est relue à chaque fois : la règle « non revu donc supprimé »
est donc toujours appliquée à une liste complète, jamais à un delta.

Un verrou par compte empêche deux passages simultanés (planificateur et bouton).

## L'agenda dédié, dans les deux sens

Le serveur crée chez le fournisseur un agenda au **nom du foyer**, et n'écrit que
là. Les règles :

- le foyer y est copié tel quel ; un rendez-vous importé d'un autre membre y arrive
  avec son prénom (« Indisponible — Alex ») ; ceux importés de ce même compte n'y
  sont pas recopiés ;
- ce qu'on y **ajoute** arrive au foyer, avec soi comme participant, et l'activité
  du foyer le dit (« a ajouté « X » depuis Google ») ;
- ce qu'on y **modifie** ou **supprime** est repris au foyer, si on en a le droit ;
- ce qui ne peut pas se changer de là-bas (une fois d'une série répétée, un
  rendez-vous importé, ou faute de droit) y est **remis comme avant** ;
- un événement répété créé là-bas y reste, sans être importé, et le journal le dit ;
- **plus de 3 suppressions d'un coup** ne sont pas appliquées : un bandeau demande
  « Les garder » ou « Supprimer du foyer » (`POST …/deletions`). Une erreur de
  manipulation dans un agenda ne vide pas le foyer ;
- si l'agenda dédié a disparu, l'envoi se désactive et le journal le dit.

L'**essai à blanc** (`POST …/trial`) fait tout ce calcul sans rien écrire, et
l'interface le montre avant la première activation : combien de rendez-vous seront
importés, combien envoyés, avec des exemples.

## Fuseaux horaires et récurrences

Les heures avec `TZID` IANA sont converties par luxon ; un `TZID` à la Outlook
(« Romance Standard Time ») par le `VTIMEZONE` joint. Une heure « flottante » est lue
dans le fuseau du foyer. Une journée entière (`VALUE=DATE`) devient minuit local,
fin exclusive. Les récurrences (`RRULE`, `EXDATE`, instances modifiées par
`RECURRENCE-ID`) sont déroulées sur la fenêtre, jamais au-delà.

## Gestion des pannes

| Panne | Comportement |
|---|---|
| Identifiants refusés (401, 403 hors quota, jeton révoqué) | Compte **en pause** (`isActive = false`), carte « À reprendre » dans Mes agendas : on reconnecte Google ou on ressaisit le mot de passe |
| Autre erreur (réseau, 5xx, réponse illisible) | `lastError`, une seule ligne au journal, nouvel essai au passage suivant |
| Conflit d'écriture (412) | Geste remis au passage suivant |
| Client Google retiré par l'administrateur | Comptes Google en pause au passage suivant |

Les erreurs d'un compte n'affectent jamais les autres.
