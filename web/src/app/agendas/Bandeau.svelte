<script lang="ts">
  import Icone from '../../lib/Icone.svelte';
  import { route } from '../../lib/route.svelte';
  import { alertes, chargerAlertes, repondre } from './alertes.svelte';
  import { nomCourt } from './donnees';

  /** Le bandeau des suppressions en attente, en haut de toutes les pages. */
  let envoi = $state<string | null>(null);
  let erreur = $state<string | null>(null);

  $effect(() => {
    void route.chemin;
    void chargerAlertes();
  });

  async function choisir(id: string, reponse: 'CONFIRM' | 'KEEP') {
    envoi = id;
    erreur = null;
    try {
      await repondre(id, reponse);
    } catch {
      erreur = 'Le serveur ne répond pas : réessayez dans un instant.';
    } finally {
      envoi = null;
    }
  }
</script>

{#each alertes.comptes as c (c.id)}
  {@const n = c.pendingDeletions.length}
  <div class="bandeau" role="alert">
    <Icone nom="attention" taille={20} />
    <div class="texte">
      <b>{n} rendez-vous ont disparu d’un coup de « {c.pushCalendarName ?? c.householdName} », dans {nomCourt(c)}.</b>
      <span>Rien n’a bougé au foyer. Les supprimer aussi pour tout le foyer ?</span>
      <span class="muet">
        {c.pendingDeletions.slice(0, 4).map((x) => x.title).join(' · ')}{n > 4 ? ` · et ${n - 4} autre${n - 4 > 1 ? 's' : ''}` : ''}
      </span>
      <span class="muet">Les garder : ils reviennent dans {nomCourt(c)} à la prochaine synchronisation.</span>
      {#if erreur}<span class="erreur">{erreur}</span>{/if}
    </div>
    <div class="boutons">
      <button disabled={envoi === c.id} onclick={() => choisir(c.id, 'KEEP')}>Les garder</button>
      <button class="danger-plein" disabled={envoi === c.id} onclick={() => choisir(c.id, 'CONFIRM')}>Supprimer du foyer</button>
    </div>
  </div>
{/each}

<style>
  .bandeau {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 14px;
    margin-bottom: 16px;
    border: 1px solid var(--alerte-trait);
    background: var(--alerte-fond);
    color: var(--alerte-encre);
    border-radius: 8px;
    font-size: 14px;
  }

  .bandeau > :global(svg) {
    flex: none;
    color: var(--alerte);
  }

  .texte {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .texte b {
    font-size: 15px;
  }

  .muet {
    color: inherit;
    opacity: 0.8;
    font-size: 13px;
  }

  .erreur {
    color: var(--rouge);
  }

  .boutons {
    display: flex;
    gap: 8px;
    flex: none;
  }

  @media (max-width: 760px) {
    .bandeau {
      flex-direction: column;
      align-items: stretch;
    }
  }
</style>
