<script lang="ts">
  import { ApiError } from '../../lib/api';
  import { barre } from '../../lib/barre.svelte';
  import { DESSINS } from '../../lib/fiches/types';
  import { aller, route } from '../../lib/route.svelte';
  import { api } from '../../lib/session.svelte';
  import Vignette from '../stock/Vignette.svelte';
  import { blocsEnMots, dernierScanEnMots, type Fiche, type QrDeFiche, type ResumeFiche } from './donnees';
  import EditeurFiche from './EditeurFiche.svelte';
  import ParametresFiche from './ParametresFiche.svelte';
  import QrFiche from './QrFiche.svelte';

  /** /fiches : les fiches du foyer. /fiches/<id> : l'éditeur d'une fiche. */
  const ouverte = $derived(route.chemin.match(/^\/fiches\/([0-9a-f-]{36})$/)?.[1] ?? null);

  let fiches = $state<ResumeFiche[] | null>(null);
  let qrs = $state<Record<string, string>>({});
  let erreur = $state<string | null>(null);
  let creation = $state(false);
  let qrOuvert = $state<ResumeFiche | null>(null);

  async function charger() {
    try {
      fiches = await api<ResumeFiche[]>('/fiches');
      for (const f of fiches) {
        if (qrs[f.id]) continue;
        void api<QrDeFiche>(`/fiches/${f.id}/qr`).then((q) => (qrs[f.id] = q.svg)).catch(() => {});
      }
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
    }
  }

  $effect(() => {
    if (ouverte) return;
    void charger();
    barre.ajouter = { libelle: 'Nouvelle fiche', faire: () => (creation = true) };
    return () => {
      barre.ajouter = null;
    };
  });

  function cree(f: Fiche) {
    creation = false;
    aller(`/fiches/${f.id}`);
  }
</script>

{#if ouverte}
  {#key ouverte}
    <EditeurFiche id={ouverte} />
  {/key}
{:else}
  <div class="fiches">
    <p class="muet intro">
      Une fiche est une petite page qui s’ouvre en scannant son QR code : collé sur l’armoire à pharmacie, la porte d’entrée, la chambre d’amis. Le lien seul ne l’ouvre pas.
    </p>

    {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}

    {#if fiches && fiches.length === 0}
      <div class="carte vide">
        <p>Aucune fiche pour l’instant.</p>
        <button type="button" class="primaire" onclick={() => (creation = true)}>Créer une fiche</button>
      </div>
    {/if}

    <div class="grille">
      {#each fiches ?? [] as f (f.id)}
        <article class="carte-fiche">
          <div class="h">
            <Vignette icon={f.icone} color={f.couleur} image={null} taille={40} />
            <b>{f.nom}</b>
            {#if !f.publiee}
              <span class="etq neutre">Brouillon</span>
            {:else if f.modifiee}
              <span class="etq ambre">Modifiée</span>
            {:else}
              <span class="etq vert">Publiée</span>
            {/if}
          </div>
          <div class="corps">
            <div class="mini">{#if qrs[f.id]}{@html qrs[f.id]}{/if}</div>
            <div>
              <div>{f.pages} page{f.pages > 1 ? 's' : ''}</div>
              <div class="muet">{blocsEnMots(f.blocs)}</div>
              <div class="muet espace">{dernierScanEnMots(f)}</div>
            </div>
          </div>
          <div class="pied">
            <button type="button" class="plein" onclick={() => aller(`/fiches/${f.id}`)}>Modifier</button>
            <button type="button" onclick={() => (qrOuvert = f)}>
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html DESSINS.fiche}</svg>
              QR code
            </button>
          </div>
        </article>
      {/each}
    </div>
  </div>

  {#if creation}
    <ParametresFiche fiche={null} onFermer={() => (creation = false)} onEnregistre={cree} />
  {/if}
  {#if qrOuvert}
    <QrFiche fiche={qrOuvert} onFermer={() => (qrOuvert = null)} onNouveau={(svg) => qrOuvert && (qrs[qrOuvert.id] = svg)} />
  {/if}
{/if}

<style>
  .intro {
    max-width: 760px;
    margin: 0 0 18px;
    font-size: 14px;
  }

  .grille {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 16px;
  }

  .carte-fiche {
    border: 1px solid var(--trait);
    border-radius: 8px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    background: var(--surface);
  }

  .h {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .h b {
    font-size: 17px;
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .corps {
    display: flex;
    gap: 14px;
    font-size: 14px;
  }

  .mini {
    width: 76px;
    height: 76px;
    flex: none;
    border: 1px solid var(--trait);
    border-radius: 6px;
    padding: 5px;
    background: #fff;
  }

  .mini :global(svg) {
    width: 100%;
    height: 100%;
    display: block;
  }

  .espace {
    margin-top: 8px;
  }

  .pied {
    display: flex;
    gap: 8px;
    border-top: 1px solid var(--trait);
    padding-top: 12px;
  }

  .pied .plein {
    flex: 1;
  }

  .pied button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  .etq {
    padding: 2px 7px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
  }

  .etq.vert {
    background: var(--accent-doux);
    color: var(--accent);
  }

  .etq.ambre {
    background: var(--alerte-fond);
    color: var(--alerte);
  }

  .etq.neutre {
    background: var(--surface-douce);
    color: var(--encre-douce);
    border: 1px solid var(--trait);
  }

  .vide {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
    margin-bottom: 16px;
  }

  .vide p {
    margin: 0;
  }
</style>
