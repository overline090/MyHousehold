<script lang="ts">
  import { api } from '../../lib/session.svelte';
  import { heuresEnClair, JOURS_COURTS, prochaineFois, type RappelSport } from '../../lib/sante';

  let {
    rappels,
    moi,
    fuseau,
    maintenant,
    onOuvrir,
    onChange,
  }: {
    rappels: RappelSport[];
    moi: boolean;
    fuseau: string;
    maintenant: Date;
    onOuvrir: (r: RappelSport) => void;
    onChange: () => void;
  } = $props();

  async function basculer(r: RappelSport) {
    await api(`/sante/reminders/${r.id}`, { method: 'PATCH', body: JSON.stringify({ active: !r.active }) }).catch(() => {});
    onChange();
  }
</script>

<section class="pile">
  <h2>Mes rappels</h2>
  {#if moi}<p class="muet">Ils sonnent sur le téléphone, avec l’app MyHousehold : « OK », « Dans 30 min » ou « Pas aujourd’hui ».</p>{/if}
  {#each rappels as r (r.id)}
    <article class="carte rappel" class:pause={!r.active}>
      <button class="ouvrir" disabled={!moi} onclick={() => onOuvrir(r)}>
        <strong>{r.name}</strong>
        <span class="muet">{heuresEnClair(r)}</span>
        <span class="jours">
          {#each JOURS_COURTS as l, j (j)}<span class="j" class:on={r.days & (1 << j)}>{l}</span>{/each}
        </span>
        <span class="prochain">{prochaineFois(r, maintenant, fuseau)}</span>
      </button>
      {#if moi}
        <label class="interrupteur" title={r.active ? 'Mettre en pause' : 'Réactiver'}>
          <input type="checkbox" checked={r.active} onchange={() => basculer(r)} aria-label={`${r.name} actif`} />
        </label>
      {/if}
    </article>
  {:else}
    <p class="muet">Aucun rappel. {moi ? 'Le bouton + en ajoute un : un nom, des jours, une heure.' : ''}</p>
  {/each}
</section>

<style>
  h2 {
    font-size: 16px;
  }
  .rappel {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 16px 18px;
  }
  .rappel.pause {
    opacity: 0.7;
  }
  .ouvrir {
    flex: 1;
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 6px 16px;
    text-align: left;
    border: none;
    padding: 0;
    background: transparent;
    min-height: 0;
  }
  .ouvrir:disabled {
    opacity: 1;
    cursor: default;
  }
  .prochain {
    grid-column: 2;
    grid-row: 1;
    color: var(--accent);
    font-size: 14px;
    font-weight: 600;
  }
  .pause .prochain {
    color: var(--gris);
  }
  .jours {
    display: flex;
    gap: 4px;
    grid-column: 1 / -1;
  }
  .j {
    width: 26px;
    height: 26px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    font-size: 12px;
    border: 1px solid var(--trait);
    color: var(--gris);
  }
  .j.on {
    background: var(--accent-doux);
    border-color: var(--accent-trait);
    color: var(--accent-sombre);
    font-weight: 600;
  }
  .interrupteur input {
    width: 22px;
    min-height: 22px;
  }
</style>
