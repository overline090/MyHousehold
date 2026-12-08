/**
 * Le rapprochement entre le foyer et l'agenda à MyHousehold chez Google
 * ou sur un serveur CalDAV — « avec le foyer, dans les deux sens ».
 *
 * Les mêmes règles que pour l'agenda du téléphone, dans l'app (`core`,
 * AgendaDuTelephone.kt) :
 * - le foyer est copié dans l'agenda dédié, tel quel ;
 * - ce qu'on y ajoute, change ou supprime revient au foyer ;
 * - ce qui ne peut pas se changer de là-bas (une fois d'une série, un
 *   rendez-vous importé, ou faute de droit) y est remis comme avant ;
 * - un événement répété créé là-bas y reste ;
 * - beaucoup de suppressions d'un coup attendent qu'on les confirme.
 *
 * Rien ici ne parle au réseau ni à la base : on décrit les deux côtés, on
 * reçoit des gestes. Les cas délicats sont donc testés sans fournisseur.
 */

export interface Champs {
  titre: string;
  lieu: string | null;
  debut: Date;
  fin: Date;
  journee: boolean;
  prive: boolean;
}

/** Un rendez-vous du foyer, tel qu'il doit apparaître là-bas. */
export interface RendezVousFoyer extends Champs {
  /** Son identifiant ; « id@début » pour une fois d'une série. */
  cle: string;
  /** Venu d'un agenda externe : en lecture seule. */
  importe: boolean;
  /** Une fois d'une série : elle se change sur le site, pas là-bas. */
  serie: boolean;
}

/** Un événement de l'agenda dédié, chez le fournisseur. */
export interface EvenementDistant extends Champs {
  idDistant: string;
  /** Le rendez-vous qu'il copie, d'après ce qu'on a noté ; nul s'il est né là-bas. */
  cle: string | null;
  etag: string | null;
  /** Porte une règle de répétition, ou en est une exception. */
  repete: boolean;
  /** Changé là-bas depuis notre dernier passage (son etag n'est plus le nôtre). */
  modifie: boolean;
}

export type Suppressions = 'NORMALES' | 'CONFIRMEES' | 'REFUSEES';

export type Geste =
  /** Écrire le rendez-vous là-bas : par-dessus `idDistant`, ou en l'ajoutant. */
  | { type: 'ecrire'; rv: RendezVousFoyer; idDistant: string | null }
  /** Retirer l'événement de là-bas, sans rien dire au foyer. */
  | { type: 'effacer'; idDistant: string }
  /** Prendre acte de l'événement tel qu'il est. */
  | { type: 'garder'; e: EvenementDistant }
  /** Né là-bas : un nouveau rendez-vous du foyer. */
  | { type: 'creer'; champs: Champs; idDistant: string }
  /** Un rendez-vous du foyer changé là-bas. */
  | { type: 'modifier'; cle: string; champs: Champs; idDistant: string }
  /** Un rendez-vous du foyer supprimé là-bas. */
  | { type: 'supprimer'; rv: RendezVousFoyer };

export type SorteDeNote = 'ENVOYE' | 'RECU' | 'REMIS' | 'REPETE' | 'ERREUR';

export interface Note {
  sorte: SorteDeNote;
  texte: string;
}

export interface Rapprochement {
  gestes: Geste[];
  notes: Note[];
  suppressionsEnAttente: RendezVousFoyer[];
}

/** Au-delà, des suppressions faites d'un coup attendent une confirmation. */
export const SEUIL_DE_SUPPRESSIONS = 3;

export interface Entree {
  foyer: RendezVousFoyer[];
  distant: EvenementDistant[];
  /** Les rendez-vous qu'on avait écrits là-bas au passage précédent. */
  dejaLa: Set<string>;
  peutModifier: boolean;
  /** « Google », « Nextcloud » : pour les notes. */
  nomDistant: string;
  prive: boolean;
  suppressions?: Suppressions;
}

export function rapprocher(entree: Entree): Rapprochement {
  const { foyer, distant, dejaLa, peutModifier, nomDistant } = entree;
  const suppressions = entree.suppressions ?? 'NORMALES';
  const parCle = new Map(foyer.map((rv) => [rv.cle, rv]));
  const gestes: Geste[] = [];
  const notes: Note[] = [];
  const traites = new Set<string>();
  let misAJour = 0;

  // Une ligne par rendez-vous : un doublon est retiré.
  const vus = new Set<string>();
  const lignes = distant.filter((e) => {
    if (e.cle === null || !vus.has(e.cle)) {
      if (e.cle !== null) vus.add(e.cle);
      return true;
    }
    gestes.push({ type: 'effacer', idDistant: e.idDistant });
    return false;
  });
  const lignesParCle = new Map(lignes.filter((e) => e.cle !== null).map((e) => [e.cle as string, e]));

  const raison = (rv: RendezVousFoyer, geste: 'changé' | 'supprimé'): string | null => {
    if (rv.serie) return 'fait partie d’une série : elle se change sur le site.';
    if (rv.importe) return 'vient d’un autre agenda : il ne se change pas ici.';
    if (!peutModifier) return `a été ${geste} dans ${nomDistant}, mais votre statut ne permet pas de changer les rendez-vous.`;
    return null;
  };
  const remis = (rv: RendezVousFoyer, pourquoi: string) =>
    notes.push({ sorte: 'REMIS', texte: `« ${rv.titre} » ${pourquoi} ${nomDistant} a été remis comme avant.` });

  // ── Les suppressions faites là-bas : un rendez-vous écrit, qui manque ──
  const candidates: RendezVousFoyer[] = [];
  for (const cle of dejaLa) {
    const rv = parCle.get(cle);
    if (!rv || lignesParCle.has(cle)) continue;
    const pourquoi = raison(rv, 'supprimé');
    if (pourquoi) {
      gestes.push({ type: 'ecrire', rv, idDistant: null });
      traites.add(cle);
      remis(rv, pourquoi);
    } else {
      candidates.push(rv);
    }
  }
  const enAttente: RendezVousFoyer[] = [];
  const appliquer =
    suppressions === 'CONFIRMEES' || (suppressions === 'NORMALES' && candidates.length <= SEUIL_DE_SUPPRESSIONS);
  for (const rv of candidates) {
    traites.add(rv.cle);
    if (appliquer) {
      gestes.push({ type: 'supprimer', rv });
      notes.push({ sorte: 'ENVOYE', texte: `« ${rv.titre} » supprimé depuis ${nomDistant}` });
    } else if (suppressions === 'REFUSEES') {
      gestes.push({ type: 'ecrire', rv, idDistant: null });
    } else {
      // En attente : on ne touche à rien, ni d'un côté ni de l'autre.
      enAttente.push(rv);
    }
  }

  // ── Les événements de là-bas ──────────────────────────────────────
  for (const e of lignes) {
    const rv = e.cle !== null ? parCle.get(e.cle) : undefined;
    if (e.cle === null) {
      // Né là-bas.
      if (!e.modifie) continue;
      if (e.repete) {
        gestes.push({ type: 'garder', e });
        notes.push({
          sorte: 'REPETE',
          texte: `« ${e.titre} » se répète : la série reste dans ${nomDistant}, sans aller au foyer.`,
        });
      } else if (!peutModifier) {
        gestes.push({ type: 'effacer', idDistant: e.idDistant });
        notes.push({
          sorte: 'REMIS',
          texte: `« ${e.titre} » n’a pas été ajouté : votre statut ne permet pas de créer de rendez-vous.`,
        });
      } else {
        const champs: Champs = {
          titre: e.titre.trim() || 'Sans titre',
          lieu: e.lieu,
          debut: e.debut,
          fin: e.fin < e.debut ? e.debut : e.fin,
          journee: e.journee,
          prive: e.prive || entree.prive,
        };
        gestes.push({ type: 'creer', champs, idDistant: e.idDistant });
        notes.push({ sorte: 'ENVOYE', texte: `« ${champs.titre} » ajouté depuis ${nomDistant}` });
      }
    } else if (!rv) {
      // Plus au foyer.
      gestes.push({ type: 'effacer', idDistant: e.idDistant });
      misAJour++;
    } else if (e.modifie) {
      const champs: Champs = {
        titre: e.titre.trim() || rv.titre,
        lieu: e.lieu,
        debut: e.debut,
        fin: e.fin < e.debut ? e.debut : e.fin,
        journee: e.journee,
        // Décocher « privé » là-bas rend le rendez-vous au foyer.
        prive: e.prive,
      };
      const pourquoi = raison(rv, 'changé');
      if (memesChamps(champs, rv) && !e.repete) {
        gestes.push({ type: 'garder', e });
      } else if (pourquoi) {
        gestes.push({ type: 'ecrire', rv, idDistant: e.idDistant });
        remis(rv, pourquoi);
      } else if (e.repete) {
        gestes.push({ type: 'ecrire', rv, idDistant: e.idDistant });
        remis(rv, 'ne peut pas se répéter : le foyer ne garde pas les répétitions faites ailleurs.');
      } else {
        gestes.push({ type: 'modifier', cle: rv.cle, champs, idDistant: e.idDistant });
        notes.push({ sorte: 'ENVOYE', texte: `« ${champs.titre} » changé depuis ${nomDistant}` });
      }
    } else if (!traites.has(rv.cle) && !pareil(rv, e)) {
      // Pas touché là-bas : le foyer a changé.
      gestes.push({ type: 'ecrire', rv, idDistant: e.idDistant });
      misAJour++;
    }
  }

  // ── Ce que là-bas n'a pas encore ──────────────────────────────────
  for (const rv of foyer) {
    if (lignesParCle.has(rv.cle) || traites.has(rv.cle) || dejaLa.has(rv.cle)) continue;
    gestes.push({ type: 'ecrire', rv, idDistant: null });
    misAJour++;
  }

  if (misAJour > 0) {
    notes.push({
      sorte: 'RECU',
      texte:
        misAJour === 1
          ? `1 rendez-vous du foyer mis à jour dans ${nomDistant}`
          : `${misAJour} rendez-vous du foyer mis à jour dans ${nomDistant}`,
    });
  }
  return { gestes, notes, suppressionsEnAttente: enAttente };
}

function memesChamps(a: Champs, b: Champs): boolean {
  return (
    a.titre === b.titre &&
    (a.lieu ?? '') === (b.lieu ?? '') &&
    a.debut.getTime() === b.debut.getTime() &&
    a.fin.getTime() === b.fin.getTime() &&
    a.journee === b.journee &&
    a.prive === b.prive
  );
}

/** L'événement montre-t-il déjà ce rendez-vous tel qu'il est ? */
export function pareil(rv: RendezVousFoyer, e: EvenementDistant): boolean {
  return memesChamps(rv, e) && !e.repete;
}
