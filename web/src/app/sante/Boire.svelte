<script lang="ts">
  import { ApiError } from '../../lib/api';
  import Icone from '../../lib/Icone.svelte';
  import { api } from '../../lib/session.svelte';
  import {
    attenduA,
    cl,
    dateLocale,
    enRetard,
    heureDe,
    heureDeMinutes,
    litres,
    minuteDuJour,
    nouvelId,
    type VueDeQuelquun,
  } from '../../lib/sante';
  import Jauge from './Jauge.svelte';

  let {
    vue,
    moi,
    fuseau,
    maintenant,
    onChange,
  }: { vue: NonNullable<VueDeQuelquun['drinks']>; moi: boolean; fuseau: string; maintenant: Date; onChange: () => void } = $props();

  const RAPIDES = [
    { nom: 'Verre', ml: 250 },
    { nom: 'Tasse', ml: 200 },
    { nom: 'Bouteille', ml: 500 },
  ];

  let autre = $state<number | null>(null);
  let erreur = $state<string | null>(null);
  let envoi = $state(false);

  const aujourdhui = $derived(dateLocale(maintenant, fuseau));
  const objectif = $derived(vue.goals.find((g) => g.date === aujourdhui)?.goalMl ?? vue.goals.at(-1)?.goalMl ?? 1600);
  const duJour = $derived(vue.list.filter((b) => dateLocale(new Date(b.at), fuseau) === aujourdhui));
  const bu = $derived(duJour.reduce((s, b) => s + b.ml, 0));
  const minute = $derived(minuteDuJour(maintenant, fuseau));
  const dansLaJournee = $derived(minute > vue.dayStart && minute < vue.dayEnd);
  const attendu = $derived(dansLaJournee ? attenduA(objectif, minute, vue.dayStart, vue.dayEnd) : null);
  const retard = $derived(dansLaJournee && enRetard(bu, objectif, minute, vue.dayStart, vue.dayEnd));
  /** Les sept derniers jours, aujourd'hui compris. */
  const semaine = $derived(
    vue.goals.map((g) => {
      const ml = vue.list.filter((b) => dateLocale(new Date(b.at), fuseau) === g.date).reduce((s, b) => s + b.ml, 0);
      const d = new Date(`${g.date}T12:00:00Z`);
      const lettre = g.date === aujourdhui ? 'Auj.' : new Intl.DateTimeFormat('fr-FR', { weekday: 'short', timeZone: 'UTC' }).format(d).replace('.', '');
      return { ...g, ml, lettre, atteint: ml >= g.goalMl };
    }),
  );
  const passes = $derived(semaine.filter((j) => j.date !== aujourdhui));
  const atteints = $derived(passes.filter((j) => j.atteint).length);
  const plusHaut = $derived(Math.max(...semaine.map((j) => Math.max(j.ml, j.goalMl)), 1));
  const objectifs = $derived([...new Set(vue.goals.map((g) => g.goalMl))].sort((a, b) => a - b));

  async function ajouter(ml: number) {
    if (!Number.isInteger(ml) || ml < 10 || ml > 3000) return;
    envoi = true;
    erreur = null;
    try {
      await api('/sante/drinks', { method: 'POST', body: JSON.stringify({ id: nouvelId(), at: new Date().toISOString(), ml }) });
      autre = null;
      onChange();
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
    } finally {
      envoi = false;
    }
  }

  async function retirer(id: string) {
    try {
      await api(`/sante/drinks/${id}`, { method: 'DELETE' });
      onChange();
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
    }
  }
</script>

<div class="grille">
  <section class="carte resume">
    <p class="grand"><strong>{litres(bu)}</strong> <span class="muet">sur {litres(objectif)} aujourd’hui</span></p>
    <Jauge {bu} {objectif} {attendu} />
    {#if attendu !== null}
      <p class="muet">Vers {heureDeMinutes(Math.floor(minute / 60) * 60)}, on prévoyait {litres(Math.round(attendu / 50) * 50)}.</p>
    {:else if bu >= objectif}
      <p class="muet">Objectif atteint.</p>
    {/if}
    {#if retard && moi}
      <div class="encadre eau">Un peu en retard sur le rythme : un verre maintenant, et c’est rattrapé.</div>
    {/if}
  </section>

  {#if moi}
    <section class="carte">
      <h2>Ajouter</h2>
      <div class="rapides">
        {#each RAPIDES as r (r.nom)}
          <button disabled={envoi} onclick={() => ajouter(r.ml)}><strong>{r.nom}</strong><span>{cl(r.ml)}</span></button>
        {/each}
        <button disabled={envoi} onclick={() => (autre = autre === null ? 330 : null)}><strong>Autre</strong><span>…</span></button>
      </div>
      {#if autre !== null}
        <form
          class="ligne"
          onsubmit={(e) => {
            e.preventDefault();
            void ajouter(autre ?? 0);
          }}
        >
          <label class="champ-cl"><input type="number" min="10" max="3000" step="10" bind:value={autre} aria-label="Quantité en ml" /> ml</label>
          <button type="submit" class="primaire" disabled={envoi}>Ajouter</button>
        </form>
      {/if}
      {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
    </section>
  {/if}

  <section class="carte">
    <h2>Aujourd’hui</h2>
    {#each [...duJour].reverse() as b (b.id)}
      <div class="boisson">
        <span class="heure">{heureDe(b.at, fuseau)}</span>
        <span>{cl(b.ml)}</span>
        {#if moi}
          <button class="discret retirer" aria-label={`Retirer ${cl(b.ml)} de ${heureDe(b.at, fuseau)}`} onclick={() => retirer(b.id)}>
            <Icone nom="fermer" taille={16} />
          </button>
        {/if}
      </div>
    {:else}
      <p class="muet">Rien encore aujourd’hui.</p>
    {/each}
  </section>

  <section class="carte">
    <h2>Les 7 derniers jours</h2>
    <div class="barres" role="img" aria-label={`Objectif atteint ${atteints} jours sur ${passes.length}`}>
      {#each semaine as j (j.date)}
        <div class="jour">
          <div class="colonne">
            <span class="objectif" style:bottom="{(j.goalMl / plusHaut) * 100}%"></span>
            <span class="barre" class:atteint={j.atteint} style:height="{(j.ml / plusHaut) * 100}%"></span>
          </div>
          <span class="muet">{j.lettre}</span>
        </div>
      {/each}
    </div>
    <p class="muet">
      Objectif atteint {atteints} jour{atteints > 1 ? 's' : ''} sur {passes.length}.{#if objectifs.length > 1}
        Les jours de sport, il passe de {litres(objectifs[0])} à {litres(objectifs.at(-1)!)}.{/if}
    </p>
  </section>
</div>

<style>
  .grille {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 16px;
  }
  .carte {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  h2 {
    font-size: 16px;
  }
  .grand strong {
    font-size: 34px;
    color: var(--eau);
  }
  .encadre.eau {
    background: var(--eau-doux);
    border: 1px solid var(--eau);
    font-size: 14px;
  }
  .rapides {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
  }
  .rapides button {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 10px 4px;
    font-size: 14px;
  }
  .rapides span {
    color: var(--gris);
    font-size: 13px;
  }
  .champ-cl {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 160px;
  }
  .boisson {
    display: flex;
    align-items: center;
    gap: 16px;
    border-bottom: 1px solid var(--trait);
    padding-bottom: 6px;
  }
  .boisson .heure {
    width: 56px;
    font-variant-numeric: tabular-nums;
    color: var(--gris);
  }
  .retirer {
    margin-left: auto;
    min-height: 32px;
    padding: 4px 8px;
  }
  .barres {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 8px;
    height: 140px;
  }
  .jour {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
  }
  .colonne {
    position: relative;
    flex: 1;
    width: 100%;
    max-width: 34px;
  }
  .barre {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    border-radius: 4px 4px 0 0;
    background: var(--eau-doux);
  }
  .barre.atteint {
    background: var(--eau);
  }
  .objectif {
    position: absolute;
    left: -3px;
    right: -3px;
    border-top: 2px dashed var(--gris);
  }
</style>
