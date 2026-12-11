<script lang="ts">
  import { CATEGORIES_IMC, categorieImc, corpulenceEnClair } from './imc';

  /**
   * Une jauge de l'IMC, de 15 à 40 : les quatre catégories en couleur et un
   * repère à la valeur. `vise`, s'il est donné, ajoute un second repère creux.
   */
  let { valeur, vise = null }: { valeur: number | null; vise?: number | null } = $props();

  const BAS = 15;
  const HAUT = 40;
  const pos = (v: number) => ((Math.min(Math.max(v, BAS), HAUT) - BAS) / (HAUT - BAS)) * 100;
  const segments = CATEGORIES_IMC.map((c) => ({ ...c, debut: pos(Math.max(c.de, BAS)), fin: pos(Math.min(c.a, HAUT)) }));
  const nombre = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
</script>

<div class="jauge-imc" role="img" aria-label={valeur !== null ? `IMC ${nombre(valeur)} : ${corpulenceEnClair(valeur)}` : 'Catégories de l’IMC'}>
  <div class="barre">
    {#each segments as s (s.cle)}
      <span class="segment" style:left="{s.debut}%" style:width="{s.fin - s.debut}%" style:background={s.couleur}></span>
    {/each}
    {#if vise !== null}
      <span class="repere vise" style:left="{pos(vise)}%" title="IMC visé {nombre(vise)}"></span>
    {/if}
    {#if valeur !== null}
      <span class="repere" style:left="{pos(valeur)}%" style:border-color={categorieImc(valeur).couleur}></span>
    {/if}
  </div>
  <div class="seuils" aria-hidden="true">
    {#each [18.5, 25, 30, 35] as v (v)}<span style:left="{pos(v)}%">{nombre(v)}</span>{/each}
  </div>
  <div class="noms" aria-hidden="true">
    {#each segments as s (s.cle)}
      <span><i style:background={s.couleur}></i>{s.libelle}</span>
    {/each}
  </div>
</div>

<style>
  .jauge-imc {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-top: 6px;
  }

  .barre {
    position: relative;
    height: 10px;
  }

  .segment {
    position: absolute;
    top: 0;
    bottom: 0;
  }

  /* 2 px d'écart entre les catégories */
  .segment + .segment {
    border-left: 2px solid var(--surface);
  }

  .segment:first-child {
    border-radius: 5px 0 0 5px;
  }

  .segment:nth-child(4) {
    border-radius: 0 5px 5px 0;
  }

  .repere {
    position: absolute;
    top: -5px;
    width: 20px;
    height: 20px;
    margin-left: -10px;
    border-radius: 50%;
    background: var(--surface);
    border: 4px solid var(--encre);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
  }

  .repere.vise {
    width: 14px;
    height: 14px;
    top: -2px;
    margin-left: -7px;
    border: 2px dashed var(--encre-douce);
    box-shadow: none;
  }

  .seuils,
  .noms {
    position: relative;
    height: 16px;
    font-size: 11px;
    color: var(--gris);
    font-variant-numeric: tabular-nums;
  }

  .seuils span {
    position: absolute;
    transform: translateX(-50%);
  }

  /* Les noms en légende, à la suite : « Maigreur » ne tient pas dans son étroit segment. */
  .noms {
    position: static;
    height: auto;
    display: flex;
    flex-wrap: wrap;
    gap: 2px 14px;
  }

  .noms span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
    color: var(--encre-douce);
  }

  .noms i {
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }
</style>
