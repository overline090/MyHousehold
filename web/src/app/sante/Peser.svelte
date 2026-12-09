<script lang="ts">
  import { ApiError } from '../../lib/api';
  import { api } from '../../lib/session.svelte';
  import { nouvelId } from '../../lib/sante';
  import Fenetre from './Fenetre.svelte';

  let { dernier, onFermer, onFait }: { dernier: number | null; onFermer: () => void; onFait: () => void } = $props();

  // svelte-ignore state_referenced_locally
  let poids = $state<number | null>(dernier);
  let taille = $state<number | null>(null);
  let erreur = $state<string | null>(null);
  const valide = $derived(poids !== null && poids >= 2 && poids <= 400 && (taille === null || (taille >= 30 && taille <= 250)));

  async function enregistrer(e: SubmitEvent) {
    e.preventDefault();
    try {
      await api('/sante/weighings', {
        method: 'POST',
        body: JSON.stringify({ id: nouvelId(), at: new Date().toISOString(), kg: poids, waistCm: taille || null }),
      });
      onFait();
    } catch (err) {
      erreur = err instanceof ApiError ? err.message : 'Le serveur ne répond pas.';
    }
  }
</script>

<Fenetre titre="Me peser" {onFermer}>
  <form class="pile" onsubmit={enregistrer}>
    <label class="champ">Poids (kg)<input type="number" min="2" max="400" step="0.1" required bind:value={poids} /></label>
    <label class="champ">Tour de taille (cm) <span class="muet">facultatif</span>
      <input type="number" min="30" max="250" step="0.5" bind:value={taille} />
    </label>
    {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
    <div class="boutons">
      <button type="button" onclick={onFermer}>Annuler</button>
      <button type="submit" class="primaire" disabled={!valide}>Enregistrer</button>
    </div>
  </form>
</Fenetre>
