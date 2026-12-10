<script lang="ts">
  import { ApiError } from '../../lib/api';
  import { signalerUnChangement } from '../../lib/barre.svelte';
  import { aLeDroit, api, session } from '../../lib/session.svelte';
  import type { Tache } from './donnees';
  import { etatLongue, jourCourt, jours } from './longues';
  import { dateEnClair, decaler } from './regles';

  /**
   * Une tâche longue ouverte : où elle en est, « Fait aujourd'hui » avec
   * une note, la déclarer terminée ou la reprendre, les quatorze derniers
   * jours et le journal.
   */
  interface Entree {
    id: string;
    completedAt: string | null;
    note: string | null;
    day: string | null;
    completedBy?: { id: string; firstName: string } | null;
  }

  let {
    tache,
    aujourdHui,
    fuseau,
    onChange,
  }: {
    tache: Tache & { history?: Entree[] };
    aujourdHui: string;
    fuseau: string;
    onChange: (t: Tache & { history?: Entree[] }) => void;
  } = $props();

  const peutCocher = $derived(aLeDroit('COMPLETE_TASKS'));
  const peutGerer = $derived(aLeDroit('MANAGE_TASKS'));
  const moi = $derived(session.utilisateur?.id);
  const journal = $derived(tache.history ?? []);
  const mienne = $derived(journal.find((e) => e.day === aujourdHui && e.completedBy?.id === moi));
  const etat = $derived(etatLongue(tache, aujourdHui, fuseau));
  const terminee = $derived(tache.state === 'FINISHED');
  const attend = $derived(tache.state === 'NOT_STARTED');
  const travailles = $derived(new Set(journal.map((e) => e.day)));
  const bande = $derived(Array.from({ length: 14 }, (_, i) => decaler(aujourdHui, i - 13)));

  let note = $state('');
  let noteModifiee = $state(false);
  let confirmerFin = $state(false);
  let aRevoquer = $state<string | null>(null);
  let envoi = $state(false);
  let erreur = $state<string | null>(null);

  // La note du jour suit ma saisie tant qu'on n'y a pas touché.
  $effect(() => {
    if (!noteModifiee) note = mienne?.note ?? '';
  });

  async function appeler(chemin: string, methode: string, corps?: unknown) {
    envoi = true;
    try {
      const reponse = await api<(Tache & { history?: Entree[] }) | null>(chemin, {
        method: methode,
        body: corps === undefined ? undefined : JSON.stringify(corps),
      });
      if (reponse && 'history' in reponse) onChange(reponse);
      else onChange(await api(`/tasks/${tache.id}`));
      erreur = null;
      noteModifiee = false;
      signalerUnChangement();
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
    } finally {
      envoi = false;
    }
  }

  const faitAujourdHui = () => appeler(`/tasks/${tache.id}/done`, 'POST', note.trim() ? { note: note.trim() } : {});
  const enregistrerNote = () => appeler(`/tasks/${tache.id}/done/${mienne!.id}`, 'PATCH', { note: note.trim() || null });
  const annuler = () => appeler(`/tasks/${tache.id}/done/${mienne!.id}`, 'DELETE');
  const terminer = () => ((confirmerFin = false), appeler(`/tasks/${tache.id}/finish`, 'POST', {}));
  const reprendre = () => appeler(`/tasks/${tache.id}/reopen`, 'POST');

  function revoquer(e: Entree) {
    if (aRevoquer !== e.id) {
      aRevoquer = e.id;
      return;
    }
    aRevoquer = null;
    void appeler(`/tasks/${tache.id}/done/${e.id}`, 'DELETE');
  }

  const revocable = (e: Entree) => peutCocher && (peutGerer || e.completedBy?.id === moi);
</script>

<div class="etat-boite" class:active={!terminee && !attend}>
  <div class="ligne-etat">
    <span class="etat {etat.ton || 'afaire'}">{etat.texte}</span>
    {#if mienne}<span class="etat fait">✓ Fait aujourd’hui</span>{/if}
  </div>

  <div class="chiffres">
    <div><b>{jours(tache.workedDays ?? 0)}</b><span>travaillé{(tache.workedDays ?? 0) > 1 ? 's' : ''}</span></div>
    <div>
      <b>{tache.firstWorkedOn ? jourCourt(tache.firstWorkedOn, aujourdHui) : '—'}</b><span>depuis le</span>
    </div>
    <div>
      <b>{tache.dueDate ? jourCourt(tache.dueDate, aujourdHui) : 'Aucune'}</b><span>date limite</span>
    </div>
  </div>

  <div class="bande" aria-label="Les quatorze derniers jours">
    {#each bande as j (j)}
      <span
        class="jour"
        class:plein={travailles.has(j)}
        class:aujourdhui={j === aujourdHui}
        title={`${dateEnClair(j, aujourdHui)}${travailles.has(j) ? ' — travaillé' : ''}`}
      ></span>
    {/each}
  </div>

  {#if peutCocher && !terminee && !attend}
    <label class="note">
      <span>{mienne ? 'Ma note du jour' : 'Ce que j’ai fait (facultatif)'}</span>
      <input bind:value={note} oninput={() => (noteModifiee = true)} maxlength="500" placeholder="Poncé la moitié, première couche…" />
    </label>
    <div class="boutons-etat">
      {#if mienne}
        <button disabled={envoi || !noteModifiee} onclick={enregistrerNote}>Enregistrer la note</button>
        <button disabled={envoi} onclick={annuler}>Annuler</button>
      {:else}
        <button class="primaire" disabled={envoi} onclick={faitAujourdHui}>✓ Fait aujourd’hui</button>
      {/if}
    </div>
    {#if confirmerFin}
      <div class="confirmer">
        <p>Déclarer « {tache.title} » terminée ? Elle rejoint les tâches terminées, avec son journal. On peut la reprendre.</p>
        <div class="boutons-etat">
          <button onclick={() => (confirmerFin = false)}>Pas encore</button>
          <button class="primaire" disabled={envoi} onclick={terminer}>Terminée</button>
        </div>
      </div>
    {:else}
      <button class="lien" onclick={() => (confirmerFin = true)}>Terminée…</button>
    {/if}
  {:else if peutCocher && terminee}
    <div class="boutons-etat"><button disabled={envoi} onclick={reprendre}>Reprendre</button></div>
  {/if}
  {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
</div>

<div class="champ">
  <span>Journal</span>
  {#if journal.length === 0}
    <p class="muet">Personne n’y a encore travaillé.</p>
  {:else}
    <div class="historique">
      {#each journal as e (e.id)}
        <div class="fois">
          <span class="quand">{e.day ? dateEnClair(e.day, aujourdHui) : ''}</span>
          <span class="qui">{e.completedBy?.firstName ?? ''}</span>
          {#if e.note}<span class="texte-note">{e.note}</span>{/if}
          {#if revocable(e)}
            <button class="lien revoquer" class:confirmer-rev={aRevoquer === e.id} disabled={envoi} onclick={() => revoquer(e)}>
              {aRevoquer === e.id ? 'Retirer pour de bon' : 'Retirer'}
            </button>
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .etat-boite {
    border: 1px solid var(--trait);
    border-radius: 8px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    background: var(--surface-douce);
  }

  .etat-boite.active {
    background: var(--accent-doux);
    border-color: var(--accent-trait);
  }

  .ligne-etat {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .etat {
    display: inline-flex;
    font-size: 12px;
    font-weight: 600;
    border-radius: var(--rayon);
    padding: 3px 10px;
    white-space: nowrap;
  }

  .etat.afaire {
    background: var(--surface);
    color: var(--accent-sombre);
  }

  .etat.fait {
    background: var(--surface);
    color: var(--accent);
  }

  .etat.orange {
    background: var(--alerte-fond);
    color: var(--alerte-encre);
  }

  .etat.rouge {
    background: var(--rouge-doux);
    color: var(--rouge);
  }

  .etat.gris {
    background: var(--surface);
    color: var(--gris);
    border: 1px solid var(--trait);
  }

  .chiffres {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }

  .chiffres div {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .chiffres b {
    font-size: 15px;
  }

  .chiffres span {
    font-size: 12px;
    color: var(--gris);
  }

  .bande {
    display: grid;
    grid-template-columns: repeat(14, 1fr);
    gap: 4px;
  }

  .jour {
    height: 18px;
    border-radius: 4px;
    background: var(--surface);
    border: 1px solid var(--trait);
  }

  .jour.plein {
    background: var(--accent);
    border-color: var(--accent);
  }

  .jour.aujourdhui {
    outline: 2px solid var(--accent-sombre);
    outline-offset: 1px;
  }

  .note {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
  }

  .note input {
    font-weight: 400;
  }

  .boutons-etat {
    display: flex;
    gap: 10px;
  }

  .boutons-etat .primaire {
    flex: 1;
  }

  .confirmer {
    border-top: 1px solid var(--trait);
    padding-top: 10px;
  }

  .confirmer p {
    margin: 0 0 10px;
    font-size: 14px;
  }

  button.lien {
    align-self: flex-start;
    min-height: 0;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--accent);
    font-weight: 600;
    font-size: 13px;
  }

  .champ {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .champ > span {
    font-size: 13px;
    font-weight: 600;
  }

  .historique {
    display: flex;
    flex-direction: column;
    border: 1px solid var(--trait);
    border-radius: 8px;
  }

  .fois {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 10px;
    padding: 8px 12px;
    border-top: 1px solid var(--trait);
    font-size: 14px;
  }

  .fois:first-child {
    border-top: none;
  }

  .qui {
    color: var(--gris);
  }

  .texte-note {
    flex: 1 1 100%;
    font-size: 13px;
  }

  .revoquer {
    margin-left: auto;
    color: var(--gris) !important;
    font-weight: 400 !important;
  }

  .revoquer.confirmer-rev {
    color: var(--rouge) !important;
    font-weight: 600 !important;
  }
</style>
