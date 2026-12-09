<script lang="ts">
  import { ApiError } from '../../lib/api';
  import { changerProfil, heureDeMinutes, litres, objectifSelonAge, repereEffectif, type ProfilSante } from '../../lib/sante';
  import Fenetre from './Fenetre.svelte';

  let { profil, onFermer, onFait }: { profil: ProfilSante; onFermer: () => void; onFait: () => void } = $props();

  // svelte-ignore state_referenced_locally
  let repere = $state<string>(repereEffectif(profil.waterReference, profil.age));
  // svelte-ignore state_referenced_locally
  let perso = $state(profil.waterGoalMl ?? 1800);
  // svelte-ignore state_referenced_locally
  let bonus = $state(profil.sportBoost);
  // svelte-ignore state_referenced_locally
  let rappels = $state(profil.waterReminders);
  // svelte-ignore state_referenced_locally
  let debut = $state(profil.dayStart);
  // svelte-ignore state_referenced_locally
  let fin = $state(profil.dayEnd);
  // svelte-ignore state_referenced_locally
  let ecart = $state(profil.reminderEvery);
  let erreur = $state<string | null>(null);

  const HEURES = Array.from({ length: 48 }, (_, i) => i * 30);

  async function enregistrer(e: SubmitEvent) {
    e.preventDefault();
    try {
      await changerProfil({
        waterReference: repere,
        waterGoalMl: repere === 'PERSO' ? perso : profil.waterGoalMl,
        sportBoost: bonus,
        waterReminders: rappels,
        dayStart: debut,
        dayEnd: fin,
        reminderEvery: ecart,
      });
      onFait();
    } catch (err) {
      erreur = err instanceof ApiError ? err.message : 'Le serveur ne répond pas.';
    }
  }
</script>

<Fenetre titre="Boire — réglages" {onFermer}>
  <form class="pile" onsubmit={enregistrer}>
    <fieldset class="pile">
      <legend>Mon objectif</legend>
      <label class="choix"><input type="radio" bind:group={repere} value="HOMME" /><span>Repère homme — 2,0 L</span></label>
      <label class="choix">
        <input type="radio" bind:group={repere} value="FEMME" />
        <span>Repère femme — 1,6 L<small>Boissons seulement : le reste vient des repas.</small></span>
      </label>
      <label class="choix">
        <input type="radio" bind:group={repere} value="AGE" />
        <span>Selon l’âge{profil.age !== null ? ` — ${litres(objectifSelonAge(profil.age))}` : ''}<small>Enfant : de 1,1 à 1,6 L.</small></span>
      </label>
      <label class="choix">
        <input type="radio" bind:group={repere} value="PERSO" />
        <span>
          Mon objectif
          {#if repere === 'PERSO'}
            <input type="number" min="500" max="5000" step="50" bind:value={perso} aria-label="Mon objectif en ml" /> ml
          {/if}
        </span>
      </label>
      <p class="muet">Repères de l’EFSA (autorité européenne de sécurité des aliments). Personne d’autre ne voit ce choix.</p>
    </fieldset>
    <label class="bascule">
      <span>Jours de sport : + 0,5 L<br /><small class="muet">Les jours où un rappel de sport est prévu.</small></span>
      <input type="checkbox" bind:checked={bonus} />
    </label>
    <fieldset class="pile">
      <legend>Rappels</legend>
      <label class="bascule">
        <span>Me rappeler de boire<br /><small class="muet">Seulement en retard sur le rythme, sur le téléphone.</small></span>
        <input type="checkbox" bind:checked={rappels} />
      </label>
      <div class="ligne">
        <label class="champ">Ma journée
          <select bind:value={debut}>{#each HEURES as h (h)}<option value={h}>{heureDeMinutes(h)}</option>{/each}</select>
        </label>
        <label class="champ">jusqu’à
          <select bind:value={fin}>{#each HEURES.slice(1) as h (h)}<option value={h}>{heureDeMinutes(h)}</option>{/each}<option value={1440}>minuit</option></select>
        </label>
      </div>
      <label class="champ">Au plus souvent
        <select bind:value={ecart}>
          {#each [60, 90, 120, 180] as m (m)}<option value={m}>toutes les {heureDeMinutes(m)}</option>{/each}
        </select>
      </label>
    </fieldset>
    {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
    <div class="boutons">
      <button type="button" onclick={onFermer}>Annuler</button>
      <button type="submit" class="primaire" disabled={fin <= debut}>Enregistrer</button>
    </div>
  </form>
</Fenetre>

<style>
  .choix input[type='number'] {
    width: 110px;
    display: inline-block;
    margin: 6px 6px 0 0;
  }
</style>
