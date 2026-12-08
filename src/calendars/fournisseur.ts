import type { EvenementIcs } from './ical';
import type { Champs } from './rapprochement';

/**
 * Ce que la synchronisation demande à un fournisseur d'agenda. Google et
 * CalDAV disent la même chose avec des mots différents ; le reste du
 * serveur ne connaît que ceci.
 */

/** Le fournisseur refuse l'accès (401, 403, jeton révoqué) : on met en pause. */
export class AccesRefuse extends Error {}

/** L'agenda n'existe plus chez le fournisseur. */
export class Introuvable extends Error {}

/** L'événement a changé là-bas entre la lecture et l'écriture : on reprendra au passage suivant. */
export class Conflit extends Error {}

export interface AgendaDuCompte {
  id: string;
  nom: string;
  couleur: string | null;
  principal: boolean;
  /** On peut y écrire. */
  ecriture: boolean;
}

/** Une fois d'un événement, pour importer « occupé ». */
export interface Fois extends EvenementIcs {
  /** Stable d'un passage à l'autre, unique dans l'agenda. */
  cle: string;
}

/** Un événement de l'agenda dédié, tel qu'il est là-bas. */
export interface Ressource extends EvenementIcs {
  idDistant: string;
  etag: string | null;
}

export interface Fournisseur {
  /** « Google », ou le nom donné au compte CalDAV. */
  readonly nom: string;
  agendas(): Promise<AgendaDuCompte[]>;
  fois(agendaId: string, de: Date, a: Date): Promise<Fois[]>;
  ressources(agendaId: string, de: Date, a: Date): Promise<Ressource[]>;
  creerAgenda(nom: string): Promise<string>;
  supprimerAgenda(agendaId: string): Promise<void>;
  ecrire(agendaId: string, idDistant: string | null, champs: Champs): Promise<{ idDistant: string; etag: string | null }>;
  effacer(agendaId: string, idDistant: string, etag: string | null): Promise<void>;
}

export type Recuperer = typeof fetch;
