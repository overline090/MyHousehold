<script lang="ts">
  import Icone from '../../lib/Icone.svelte';
  import { DESSINS, TYPES_DE_BLOCS, type TypeDeBloc } from '../../lib/fiches/types';

  /** Choisir le bloc à ajouter à une page. */
  let { page, stock, onChoisir, onFermer }: { page: string; stock: boolean; onChoisir: (t: TypeDeBloc) => void; onFermer: () => void } = $props();
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onFermer()} />

<button class="voile" aria-label="Fermer" onclick={onFermer}></button>
<div class="dialogue" role="dialog" aria-modal="true" aria-label="Ajouter un bloc">
  <div class="tete">
    <h3>Ajouter un bloc</h3>
    <button type="button" class="fermer" aria-label="Fermer" onclick={onFermer}><Icone nom="fermer" taille={18} /></button>
  </div>
  <p class="muet">Dans la page « {page} ». Les blocs se réordonnent ensuite en les glissant.</p>
  <div class="types">
    {#each TYPES_DE_BLOCS as t (t.type)}
      <button type="button" class="type" class:inter={t.stock} disabled={t.stock && !stock} onclick={() => onChoisir(t.type)}>
        <span class="t"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html DESSINS[t.icone]}</svg></span>
        <span><b>{t.nom}</b><span class="muet">{t.description}</span></span>
      </button>
    {/each}
  </div>
  <p class="muet bas">
    {stock
      ? 'En vert plein : le bloc qui lit le stock. Les choix multiples proposent des articles du stock, ou des propositions libres.'
      : 'Le scanner lit le stock : activez le plugin Gestion de stock pour l’ajouter.'}
  </p>
</div>

<style>
  .voile {
    position: fixed;
    inset: 0;
    z-index: 20;
    border: none;
    border-radius: 0;
    background: var(--voile);
  }

  .dialogue {
    position: fixed;
    z-index: 21;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    width: min(720px, calc(100vw - 24px));
    max-height: calc(100vh - 24px);
    overflow: auto;
    background: var(--surface);
    border-radius: 10px;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
    padding: 20px 24px;
  }

  .tete {
    display: flex;
    align-items: center;
  }

  .tete h3 {
    flex: 1;
    margin: 0;
    font-size: 20px;
  }

  .fermer {
    min-height: 36px;
    width: 36px;
    padding: 0;
    border: none;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  p {
    margin: 4px 0 0;
    font-size: 14px;
  }

  .types {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 10px;
    margin-top: 16px;
  }

  .type {
    display: flex;
    gap: 12px;
    border: 1px solid var(--trait);
    border-radius: 8px;
    padding: 12px;
    text-align: left;
    align-items: flex-start;
    background: var(--surface);
    min-height: 0;
  }

  .type:hover:not(:disabled) {
    border-color: var(--accent);
  }

  .type > span:last-child {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-weight: 400;
  }

  .t {
    width: 36px;
    height: 36px;
    border-radius: 7px;
    background: var(--accent-doux);
    color: var(--accent);
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
  }

  .inter .t {
    background: var(--accent);
    color: var(--accent-encre);
  }

  .bas {
    margin-top: 12px;
    font-size: 13px;
  }
</style>
