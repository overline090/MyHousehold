<script lang="ts">
  import type { GroupeDeTache } from './groupes.svelte';
  import PastilleGroupe from './PastilleGroupe.svelte';

  /** L'en-tête d'un groupe dans une liste de tâches rangée par groupe. */
  let { groupe, nombre }: { groupe: GroupeDeTache | null; nombre?: number } = $props();
</script>

<div class="titre-groupe" style:--couleur={groupe?.color ?? '#c9d3d0'}>
  <PastilleGroupe color={groupe?.color ?? '#c9d3d0'} icon={groupe?.icon ?? null} taille={18} />
  <span class="nom">{groupe?.name ?? 'Sans groupe'}</span>
  {#if nombre !== undefined}<span class="nombre">{nombre}</span>{/if}
</div>

<style>
  .titre-groupe {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 10px 0 4px;
    padding-bottom: 4px;
    border-bottom: 2px solid color-mix(in srgb, var(--couleur) 45%, transparent);
    font-size: 13px;
    font-weight: 700;
    color: var(--encre);
  }

  .titre-groupe:first-child {
    margin-top: 0;
  }

  .nom {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .nombre {
    font-size: 12px;
    font-weight: 600;
    color: var(--gris);
  }
</style>
