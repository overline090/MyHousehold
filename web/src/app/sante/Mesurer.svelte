<script lang="ts">
  import { ApiError } from '../../lib/api';
  import { api } from '../../lib/session.svelte';
  import { nouvelId } from '../../lib/sante';
  import Fenetre from './Fenetre.svelte';

  /** Noter une taille, aujourd'hui ou un autre jour : la dernière devient celle du compte. */
  let { derniere, onFermer, onFait }: { derniere: number | null; onFermer: () => void; onFait: () => void } = $props();

  // svelte-ignore state_referenced_locally
  let cm = $state<number | null>(derniere);
  let jour = $state(new Date().toISOString().slice(0, 10));
  let erreur = $state<string | null>(null);
  const valide = $derived(cm !== null && cm >= 30 && cm <= 250 && !!jour && jour <= new Date().toISOString().slice(0, 10));

  async function enregistrer(e: SubmitEvent) {
    e.preventDefault();
    try {
      // Midi, pour qu'aucun fuseau ne fasse changer le jour.
      const at = jour === new Date().toISOString().slice(0, 10) ? new Date().toISOString() : `${jour}T12:00:00.000Z`;
      await api('/sante/heights', { method: 'POST', body: JSON.stringify({ id: nouvelId(), at, cm }) });
      onFait();
    } catch (err) {
      erreur = err instanceof ApiError ? err.message : 'Le serveur ne répond pas.';
    }
  }
</script>

<Fenetre titre="Me mesurer" {onFermer}>
  <form class="pile" onsubmit={enregistrer}>
    <label class="champ">Taille (cm)<input type="number" min="30" max="250" step="0.1" required bind:value={cm} /></label>
    <label class="champ">Mesurée le<input type="date" required bind:value={jour} max={new Date().toISOString().slice(0, 10)} /></label>
    <p class="muet">Debout, sans chaussures, le matin de préférence : la taille baisse un peu dans la journée.</p>
    {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
    <div class="boutons">
      <button type="button" onclick={onFermer}>Annuler</button>
      <button type="submit" class="primaire" disabled={!valide}>Enregistrer</button>
    </div>
  </form>
</Fenetre>
