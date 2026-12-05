<script lang="ts">
  import { ApiError } from '../../lib/api';
  import Icone from '../../lib/Icone.svelte';
  import { api } from '../../lib/session.svelte';
  import { imageDeLArticle, type Article } from './donnees';
  import Vignette from './Vignette.svelte';

  /**
   * Une entrée ou une sortie : combien (au moins 1), et pourquoi si on
   * veut. L'entrée ajoute au stock, la sortie en retire — jamais plus
   * que ce qu'il y a.
   */
  let {
    article,
    sens,
    onFermer,
    onFait,
  }: { article: Article; sens: 'entree' | 'sortie'; onFermer: () => void; onFait: () => void } = $props();

  let combien = $state(1);
  let raison = $state('');
  let envoi = $state(false);
  let erreur = $state<string | null>(null);
  let champ = $state<HTMLInputElement>();

  const entree = $derived(sens === 'entree');
  const plafond = $derived(entree ? 99_999 : article.quantity);
  const valide = $derived(Number.isInteger(combien) && combien >= 1 && combien <= plafond);
  const apres = $derived(entree ? article.quantity + (combien || 0) : Math.max(0, article.quantity - (combien || 0)));
  const passeSousLeMinimum = $derived(!entree && article.minimum !== null && !article.toBuy && apres < article.minimum);

  $effect(() => {
    champ?.select();
  });

  function pas(d: number) {
    combien = Math.min(plafond, Math.max(1, (Number.isFinite(combien) ? combien : 1) + d));
  }

  async function valider(e: SubmitEvent) {
    e.preventDefault();
    if (!valide) return;
    envoi = true;
    erreur = null;
    const note = raison.trim() || undefined;
    try {
      if (entree) {
        await api(`/stock/items/${article.id}/adjust`, { method: 'POST', body: JSON.stringify({ delta: combien, note }) });
      } else {
        await api('/stock/out', { method: 'POST', body: JSON.stringify({ items: [{ id: article.id, quantity: combien }], note }) });
      }
      onFait();
    } catch (err) {
      erreur = err instanceof ApiError ? err.message : 'Le serveur ne répond pas.';
      envoi = false;
    }
  }
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onFermer()} />

<button class="voile" aria-label="Fermer" onclick={onFermer}></button>
<form class="boite" onsubmit={valider} aria-label={`${entree ? 'Entrée' : 'Sortie'} — ${article.name}`}>
  <div class="tete">
    <Vignette icon={article.icon} color={article.color} image={imageDeLArticle(article)} taille={36} />
    <h3>{entree ? 'Entrée' : 'Sortie'} — {article.name}</h3>
  </div>

  {#if !entree && article.quantity === 0}
    <p class="encadre douce">Il n’en reste plus : rien à sortir.</p>
  {:else}
    <label class="champ">
      <span>Quantité</span>
      <span class="quantite">
        <button type="button" aria-label="Un de moins" disabled={combien <= 1} onclick={() => pas(-1)}>−</button>
        <input bind:this={champ} type="number" inputmode="numeric" min="1" max={plafond} step="1" required bind:value={combien} />
        <button type="button" aria-label="Un de plus" disabled={combien >= plafond} onclick={() => pas(1)}>+</button>
      </span>
      <span class="aide">
        {article.quantity} en stock, {apres} après {entree ? 'l’entrée' : 'la sortie'}{#if !entree && combien > plafond}
          — il n’y en a que {article.quantity}{/if}
      </span>
    </label>

    <label class="champ">
      <span>Raison <span class="muet">(facultatif)</span></span>
      <textarea bind:value={raison} rows="2" maxlength="300" placeholder={entree ? 'Courses du samedi' : 'Pour qui, pourquoi'}></textarea>
    </label>

    {#if passeSousLeMinimum}<div class="encadre alerte">Passera sous le minimum : l’article rejoint « À racheter ».</div>{/if}
  {/if}
  {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}

  <div class="boutons">
    <button type="button" onclick={onFermer}>Annuler</button>
    <button type="submit" class="primaire" disabled={envoi || !valide}>
      <Icone nom={entree ? 'entree' : 'sortie'} taille={17} />
      {entree ? 'Déclarer l’entrée' : 'Déclarer la sortie'}
    </button>
  </div>
</form>

<style>
  .voile {
    position: fixed;
    inset: 0;
    z-index: 30;
    border: none;
    border-radius: 0;
    background: var(--voile);
  }

  .boite {
    position: fixed;
    z-index: 31;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    width: min(440px, calc(100vw - 32px));
    max-height: calc(100vh - 32px);
    overflow: auto;
    background: var(--surface);
    border: 1px solid var(--trait);
    border-radius: 8px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.22);
    padding: 22px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .tete {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .tete h3 {
    margin: 0;
    font-size: 19px;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .champ {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 14px;
    color: var(--encre-douce);
  }

  .quantite {
    display: inline-flex;
    align-self: flex-start;
    border: 1px solid var(--trait-net);
    border-radius: var(--rayon);
    overflow: hidden;
    background: var(--surface);
  }

  .quantite button {
    width: 44px;
    min-height: 44px;
    padding: 0;
    border: none;
    border-radius: 0;
    background: transparent;
    font-size: 20px;
    color: var(--encre-douce);
  }

  .quantite input {
    width: 88px;
    min-height: 44px;
    border: none;
    border-left: 1px solid var(--trait);
    border-right: 1px solid var(--trait);
    border-radius: 0;
    text-align: center;
    font-size: 19px;
    font-weight: 700;
    appearance: textfield;
    -moz-appearance: textfield;
  }

  .quantite input::-webkit-inner-spin-button,
  .quantite input::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  .aide {
    font-size: 13px;
    color: var(--gris);
  }

  .boutons {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
  }

  .boutons .primaire {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
</style>
