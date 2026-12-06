<script lang="ts">
  import { ApiError } from '../../lib/api';
  import Icone from '../../lib/Icone.svelte';
  import { DESSINS } from '../../lib/fiches/types';
  import { encreSur, ICONES, texteDeLIcone } from '../../lib/icones';
  import { api } from '../../lib/session.svelte';
  import type { QrDeFiche, ResumeFiche } from './donnees';

  /**
   * Le QR code d'une fiche, à imprimer : en étiquette, en carte A6 ou en
   * affiche A4. « Nouveau QR code » rend inutiles ceux déjà collés.
   */
  let { fiche, onFermer, onNouveau }: { fiche: ResumeFiche; onFermer: () => void; onNouveau?: (svg: string) => void } = $props();

  type Taille = 'etiquette' | 'a6' | 'a4';
  const TAILLES: { id: Taille; nom: string }[] = [
    { id: 'etiquette', nom: 'Étiquette 5 cm' },
    { id: 'a6', nom: 'Carte A6' },
    { id: 'a4', nom: 'Affiche A4' },
  ];

  let qr = $state<QrDeFiche | null>(null);
  let taille = $state<Taille>('a6');
  let erreur = $state<string | null>(null);
  let confirmer = $state(false);
  let envoi = $state(false);

  /* svelte-ignore state_referenced_locally */
  void api<QrDeFiche>(`/fiches/${fiche.id}/qr`)
    .then((q) => (qr = q))
    .catch((e) => (erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.'));

  async function nouveau() {
    envoi = true;
    try {
      qr = await api<QrDeFiche>(`/fiches/${fiche.id}/qr`, { method: 'POST' });
      onNouveau?.(qr.svg);
      confirmer = false;
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
    } finally {
      envoi = false;
    }
  }

  function imprimer() {
    document.body.classList.add('imprime-fiche');
    const fin = () => {
      document.body.classList.remove('imprime-fiche');
      window.removeEventListener('afterprint', fin);
    };
    window.addEventListener('afterprint', fin);
    window.print();
  }

  const couleur = $derived(fiche.couleur ?? '#0F766E');
</script>

{#snippet vignette(t: number)}
  <span class="vig" style:width="{t}px" style:height="{t}px" style:background={couleur} style:color={encreSur(couleur)}>
    {#if texteDeLIcone(fiche.icone)}
      <span style:font-size="{t * 0.5}px">{texteDeLIcone(fiche.icone)}</span>
    {:else}
      <svg viewBox="0 0 24 24" width={t * 0.58} height={t * 0.58} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html (fiche.icone && ICONES[fiche.icone]) || DESSINS.fiche}</svg>
    {/if}
  </span>
{/snippet}

<svelte:window onkeydown={(e) => e.key === 'Escape' && onFermer()} />

<button class="voile" aria-label="Fermer" onclick={onFermer}></button>
<div class="dialogue" role="dialog" aria-modal="true" aria-label="QR code et accès">
  <div class="tete"><h3>QR code et accès</h3><button type="button" class="fermer" aria-label="Fermer" onclick={onFermer}><Icone nom="fermer" taille={18} /></button></div>

  <div class="cols">
    <div class="carte-qr">
      <div class="nom">{@render vignette(26)}{fiche.nom}</div>
      <div class="qr">{#if qr}{@html qr.svg}{/if}</div>
      <div class="legende">Scannez avec l’appareil photo</div>
    </div>

    <div class="reglages">
      <div class="lib">Taille à l’impression</div>
      <div class="segment">
        {#each TAILLES as t (t.id)}
          <button type="button" class:actif={taille === t.id} onclick={() => (taille = t.id)}>{t.nom}</button>
        {/each}
      </div>

      <div class="lib">Adresse dans le QR code</div>
      <div class="champ">
        <span class="adresse">{qr?.base ?? '…'}</span>
        <span class="muet">{qr ? (qr.local ? 'réseau de la maison' : 'partout') : ''}</span>
      </div>
      {#if qr?.local}
        <p class="muet">
          Le QR code ouvre la fiche sur le Wi-Fi de la maison, sans rien à accepter ni à taper. Hors de la maison, il ne mène nulle part.
        </p>
      {:else if qr}
        <p class="muet">Le QR code ouvre la fiche partout, par l’adresse publique du serveur.</p>
      {/if}
      <p class="muet">Le lien seul ne suffit pas : la clé de la fiche est dans le QR code.</p>

      <div class="rotation">
        {#if confirmer}
          <button type="button" class="danger-plein" disabled={envoi} onclick={nouveau}>Oui, nouveau QR code</button>
          <button type="button" onclick={() => (confirmer = false)}>Annuler</button>
        {:else}
          <button type="button" class="danger" onclick={() => (confirmer = true)}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html DESSINS.tourner}</svg>
            Nouveau QR code
          </button>
        {/if}
        <span class="muet">Ceux déjà imprimés cesseront de marcher.</span>
      </div>
      {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
    </div>
  </div>

  <div class="pied">
    <button type="button" onclick={onFermer}>Fermer</button>
    <button type="button" class="primaire" disabled={!qr} onclick={imprimer}>
      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html DESSINS.imprimer}</svg>
      Imprimer
    </button>
  </div>
</div>

<!-- Ce qui sort de l'imprimante : rien d'autre de la page. -->
<div class="zone-impression {taille}" aria-hidden="true">
  {#if taille === 'etiquette'}
    <div class="qr-imp">{#if qr}{@html qr.svg}{/if}</div>
    <div class="nom-imp">{fiche.nom}</div>
  {:else}
    <div class="bandeau-imp" style:background={couleur} style:color={encreSur(couleur)}>{@render vignette(taille === 'a4' ? 64 : 34)}<span>{fiche.nom}</span></div>
    <div class="qr-imp">{#if qr}{@html qr.svg}{/if}</div>
    <div class="legende-imp">Scannez avec l’appareil photo du téléphone</div>
  {/if}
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
    width: min(820px, calc(100vw - 24px));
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
    font-size: 20px;
    margin: 0;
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

  .cols {
    display: flex;
    gap: 28px;
    margin-top: 14px;
    flex-wrap: wrap;
  }

  .carte-qr {
    width: 250px;
    flex: none;
    border: 1px solid var(--trait);
    border-radius: 8px;
    padding: 16px;
    text-align: center;
    background: #fff;
    color: #0d1211;
  }

  .nom {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-weight: 700;
    font-size: 17px;
  }

  .qr {
    width: 200px;
    height: 200px;
    margin: 12px auto 6px;
  }

  .qr :global(svg),
  .qr-imp :global(svg) {
    width: 100%;
    height: 100%;
    display: block;
  }

  .legende {
    font-size: 12px;
    color: #6b7773;
  }

  .reglages {
    flex: 1;
    min-width: 260px;
  }

  .lib {
    font-size: 13px;
    color: var(--encre-douce);
    font-weight: 600;
    margin: 12px 0 6px;
  }

  .lib:first-child {
    margin-top: 0;
  }

  .segment {
    display: inline-flex;
    border: 1px solid var(--trait-net);
    border-radius: 6px;
    overflow: hidden;
  }

  .segment button {
    border: none;
    border-radius: 0;
    min-height: 34px;
    font-size: 14px;
  }

  .segment button.actif {
    background: var(--accent-doux);
    color: var(--accent);
    font-weight: 600;
  }

  .champ {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    border: 1px solid var(--trait-net);
    border-radius: 6px;
    padding: 8px 10px;
    font-size: 14px;
  }

  .adresse {
    font-family: ui-monospace, monospace;
    word-break: break-all;
  }

  .reglages p {
    font-size: 13px;
    margin: 6px 0 0;
  }

  .rotation {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    margin-top: 16px;
    padding-top: 14px;
    border-top: 1px solid var(--trait);
  }

  .rotation .muet {
    flex: 1;
    font-size: 13px;
  }

  .danger {
    color: var(--rouge);
    border-color: var(--rouge-trait);
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  .pied {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 18px;
  }

  .pied button {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  .vig {
    flex: none;
    border-radius: 6px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .zone-impression {
    display: none;
  }

  @media print {
    :global(body.imprime-fiche *) {
      visibility: hidden;
    }

    :global(body.imprime-fiche) .zone-impression,
    :global(body.imprime-fiche) .zone-impression :global(*) {
      visibility: visible;
    }

    :global(body.imprime-fiche) .zone-impression {
      display: flex;
      position: fixed;
      left: 0;
      top: 0;
      flex-direction: column;
      align-items: center;
      color: #000;
      background: #fff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .etiquette {
      width: 50mm;
      padding: 3mm;
      border: 0.3mm dashed #999;
    }

    .etiquette .qr-imp {
      width: 40mm;
      height: 40mm;
    }

    .etiquette .nom-imp {
      font: 600 9pt system-ui, sans-serif;
      margin-top: 1.5mm;
      text-align: center;
    }

    .a6 {
      width: 105mm;
      height: 148mm;
      border: 0.3mm dashed #999;
    }

    .a6 .qr-imp {
      width: 72mm;
      height: 72mm;
      margin-top: 12mm;
    }

    .a4 {
      width: 190mm;
    }

    .a4 .qr-imp {
      width: 140mm;
      height: 140mm;
      margin-top: 18mm;
    }

    .bandeau-imp {
      align-self: stretch;
      display: flex;
      align-items: center;
      gap: 4mm;
      padding: 5mm 6mm;
      font: 700 16pt system-ui, sans-serif;
    }

    .a4 .bandeau-imp {
      font-size: 32pt;
      padding: 10mm;
    }

    .legende-imp {
      font: 11pt system-ui, sans-serif;
      color: #444;
      margin-top: 6mm;
    }

    .a4 .legende-imp {
      font-size: 18pt;
      margin-top: 12mm;
    }
  }
</style>
