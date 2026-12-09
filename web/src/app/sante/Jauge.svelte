<script lang="ts">
  /** Ce qui a été bu, sur l'objectif ; le trait marque ce qu'on prévoyait à cette heure-ci. */
  let { bu, objectif, attendu }: { bu: number; objectif: number; attendu: number | null } = $props();
  const part = $derived(Math.min(1, objectif ? bu / objectif : 0));
  const repere = $derived(attendu === null ? null : Math.min(1, objectif ? attendu / objectif : 0));
</script>

<div class="jauge" role="img" aria-label={`${Math.round(part * 100)} % de l’objectif`}>
  <span class="plein" style:width="{part * 100}%"></span>
  {#if repere !== null && repere > 0 && repere < 1}<span class="repere" style:left="{repere * 100}%"></span>{/if}
</div>

<style>
  .jauge {
    position: relative;
    height: 12px;
    border-radius: 6px;
    background: var(--eau-doux);
  }
  .plein {
    position: absolute;
    inset: 0 auto 0 0;
    border-radius: 6px;
    background: var(--eau);
  }
  .repere {
    position: absolute;
    top: -4px;
    bottom: -4px;
    width: 2px;
    margin-left: -1px;
    background: var(--encre);
    border-radius: 1px;
  }
</style>
