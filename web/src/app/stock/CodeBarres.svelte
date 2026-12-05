<script lang="ts">
  import { dessinerCode } from '../../lib/codebarres';

  /**
   * Un code-barres, en chiffres ou dessiné. Le choix se retient d'une
   * fiche à l'autre ; un code qui ne se dessine pas reste en chiffres.
   */
  let { code }: { code: string } = $props();

  const CLE = 'mh.stock.codeEnImage';
  function lire(): boolean {
    try {
      return localStorage.getItem(CLE) !== 'non';
    } catch {
      return true;
    }
  }

  let enImage = $state(lire());
  const dessin = $derived(dessinerCode(code));

  function choisir(image: boolean) {
    enImage = image;
    try {
      localStorage.setItem(CLE, image ? 'oui' : 'non');
    } catch {
      /* sans stockage, le choix vaut pour cette fiche */
    }
  }

  /** Les barres, regroupées : une suite de modules à 1 donne un seul rectangle. */
  const barres = $derived.by(() => {
    if (!dessin) return [];
    const out: { x: number; l: number; garde: boolean }[] = [];
    for (let i = 0; i < dessin.modules.length; i++) {
      if (dessin.modules[i] !== '1') continue;
      const debut = i;
      while (dessin.modules[i + 1] === '1' && dessin.gardes.has(i + 1) === dessin.gardes.has(debut)) i++;
      out.push({ x: debut, l: i - debut + 1, garde: dessin.gardes.has(debut) });
    }
    return out;
  });
  const ean = $derived(dessin && dessin.format !== 'Code 128');
  const marge = $derived(ean ? 11 : 4);
  const largeur = $derived((dessin?.modules.length ?? 0) + marge * 2);
</script>

<div class="codebarres">
  <div class="tete">
    <span>Code-barres</span>
    {#if dessin}
      <div class="bascule" role="group" aria-label="Affichage du code">
        <button type="button" class:actif={!enImage} aria-pressed={!enImage} onclick={() => choisir(false)}>123</button>
        <button type="button" class:actif={enImage} aria-pressed={enImage} aria-label="En barres" onclick={() => choisir(true)}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 5v14M7 5v14M10 5v14M14 5v14M16 5v14M20 5v14" stroke="currentColor" stroke-width="2" /></svg>
        </button>
      </div>
    {/if}
  </div>
  {#if dessin && enImage}
    <svg
      class="dessin"
      viewBox="0 0 {largeur} {ean ? 62 : 58}"
      role="img"
      aria-label="{dessin.format} {code}"
      style:max-width="{Math.min(largeur * 2.2, 280)}px"
    >
      <rect width={largeur} height={ean ? 62 : 58} fill="#fff" />
      {#each barres as b, i (i)}
        <rect x={b.x + marge} y="2" width={b.l} height={ean && !b.garde ? 46 : ean ? 52 : 42} fill="#000" />
      {/each}
      {#each dessin.textes as t, i (i)}
        <text x={t.x + marge} y={ean ? 58 : 54} text-anchor={t.ancre} font-size="10" font-family="ui-monospace, monospace" fill="#000">{t.texte}</text>
      {/each}
    </svg>
  {:else}
    <p class="chiffres">{code}</p>
  {/if}
</div>

<style>
  .tete {
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: var(--gris);
    font-size: 14px;
  }

  .bascule {
    display: inline-flex;
    border: 1px solid var(--trait-net);
    border-radius: var(--rayon);
    overflow: hidden;
  }

  .bascule button {
    min-height: 30px;
    padding: 0 10px;
    border: none;
    border-radius: 0;
    background: transparent;
    color: var(--gris);
    font-size: 13px;
    display: inline-flex;
    align-items: center;
  }

  .bascule button.actif {
    background: var(--accent-doux);
    color: var(--accent-sombre);
    font-weight: 600;
  }

  .dessin {
    display: block;
    width: 100%;
    margin-top: 10px;
    border-radius: 4px;
  }

  .chiffres {
    margin: 8px 0 0;
    font-family: ui-monospace, monospace;
    font-size: 18px;
    letter-spacing: 0.08em;
    word-break: break-all;
    color: var(--encre);
  }
</style>
