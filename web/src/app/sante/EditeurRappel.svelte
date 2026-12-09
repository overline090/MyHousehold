<script lang="ts">
  import { ApiError } from '../../lib/api';
  import { api } from '../../lib/session.svelte';
  import { HEURE, JOURS, JOURS_COURTS, nouvelId, type RappelSport } from '../../lib/sante';
  import Fenetre from './Fenetre.svelte';

  let { rappel, onFermer, onFait }: { rappel: RappelSport | null; onFermer: () => void; onFait: () => void } = $props();

  // svelte-ignore state_referenced_locally
  let nom = $state(rappel?.name ?? '');
  // svelte-ignore state_referenced_locally
  let jours = $state(rappel?.days ?? 0b0010101);
  // svelte-ignore state_referenced_locally
  let meme = $state(rappel?.sameTime ?? true);
  // svelte-ignore state_referenced_locally
  let heures = $state<string[]>(rappel ? [...rappel.times] : Array(7).fill('18:30'));
  let erreur = $state<string | null>(null);

  const actifs = $derived([0, 1, 2, 3, 4, 5, 6].filter((j) => jours & (1 << j)));
  const valide = $derived(nom.trim().length > 0 && jours > 0 && heures.every((h) => HEURE.test(h)));

  function heureCommune(h: string) {
    heures = Array(7).fill(h);
  }

  async function enregistrer(e: SubmitEvent) {
    e.preventDefault();
    const times = meme ? Array(7).fill(heures[actifs[0] ?? 0]) : heures;
    const corps = { name: nom.trim(), days: jours, times, sameTime: meme };
    try {
      if (rappel) await api(`/sante/reminders/${rappel.id}`, { method: 'PATCH', body: JSON.stringify(corps) });
      else await api('/sante/reminders', { method: 'POST', body: JSON.stringify({ id: nouvelId(), ...corps }) });
      onFait();
    } catch (err) {
      erreur = err instanceof ApiError ? err.message : 'Le serveur ne répond pas.';
    }
  }

  async function supprimer() {
    if (!rappel || !confirm(`Supprimer le rappel « ${rappel.name} » ?`)) return;
    await api(`/sante/reminders/${rappel.id}`, { method: 'DELETE' }).catch(() => {});
    onFait();
  }
</script>

<Fenetre titre="Rappel de sport" {onFermer}>
  <form class="pile" onsubmit={enregistrer}>
    <label class="champ">Nom<input bind:value={nom} maxlength="60" placeholder="Course à pied" required /></label>
    <div class="champ">
      Les jours
      <div class="jours">
        {#each JOURS_COURTS as l, j (j)}
          <button type="button" class="j" class:on={jours & (1 << j)} aria-pressed={!!(jours & (1 << j))} aria-label={JOURS[j]} onclick={() => (jours ^= 1 << j)}>{l}</button>
        {/each}
      </div>
    </div>
    <fieldset class="pile">
      <legend>L’heure</legend>
      <label class="choix"><input type="radio" bind:group={meme} value={true} /><span>La même chaque jour</span></label>
      <label class="choix"><input type="radio" bind:group={meme} value={false} /><span>Une heure par jour</span></label>
      {#if meme}
        <input type="time" value={heures[actifs[0] ?? 0].padStart(5, '0')} oninput={(e) => heureCommune((e.target as HTMLInputElement).value.replace(/^0(\d)/, '$1'))} aria-label="Heure" />
      {:else}
        {#each actifs as j (j)}
          <label class="ligne heure-j"><span>{JOURS[j]}</span>
            <input type="time" value={heures[j].padStart(5, '0')} oninput={(e) => (heures[j] = (e.target as HTMLInputElement).value.replace(/^0(\d)/, '$1'))} />
          </label>
        {/each}
      {/if}
    </fieldset>
    {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
    <div class="boutons">
      {#if rappel}<button type="button" class="danger-plein" onclick={supprimer}>Supprimer</button>{/if}
      <button type="button" onclick={onFermer}>Annuler</button>
      <button type="submit" class="primaire" disabled={!valide}>Enregistrer</button>
    </div>
  </form>
</Fenetre>

<style>
  .jours {
    display: flex;
    gap: 6px;
  }
  .j {
    width: 40px;
    height: 40px;
    padding: 0;
    border-radius: 50%;
  }
  .j.on {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--accent-encre);
    font-weight: 600;
  }
  .heure-j span {
    width: 100px;
    text-transform: capitalize;
  }
  .heure-j input {
    width: 140px;
  }
</style>
