<script lang="ts">
  import type { Snippet } from 'svelte';

  /** Une fenêtre par-dessus la page : réglages, pesée, rappel. */
  let { titre, onFermer, children, large = false }: { titre: string; onFermer: () => void; children: Snippet; large?: boolean } =
    $props();
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onFermer()} />
<button class="voile" aria-label="Fermer" onclick={onFermer}></button>
<div class="boite" class:large role="dialog" aria-modal="true" aria-label={titre}>
  <h3>{titre}</h3>
  {@render children()}
</div>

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
    width: min(460px, calc(100vw - 32px));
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
  .boite.large {
    width: min(560px, calc(100vw - 32px));
  }
  h3 {
    font-size: 19px;
  }
  .boite :global(.champ) {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 14px;
    color: var(--encre-douce);
  }
  .boite :global(.boutons) {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    flex-wrap: wrap;
  }
  .boite :global(.choix) {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 12px 14px;
    border: 1px solid var(--trait);
    border-radius: var(--rayon);
    cursor: pointer;
    font-size: 15px;
  }
  .boite :global(.choix:has(input:checked)) {
    border-color: var(--accent);
    background: var(--accent-doux);
  }
  .boite :global(.choix input) {
    width: auto;
    min-height: 0;
    margin-top: 4px;
  }
  .boite :global(.choix small) {
    display: block;
    color: var(--gris);
    font-size: 13px;
  }
  .boite :global(.bascule) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    font-size: 15px;
  }
  .boite :global(.bascule input) {
    width: 20px;
    min-height: 20px;
    flex: none;
  }
</style>
