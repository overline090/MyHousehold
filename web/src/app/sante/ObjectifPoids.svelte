<script lang="ts">
  import { ApiError } from '../../lib/api';
  import Icone from '../../lib/Icone.svelte';
  import { aller } from '../../lib/route.svelte';
  import { session } from '../../lib/session.svelte';
  import { changerProfil, corpulence, imc, kg, poidsMinimum, semainesPourAtteindre, type ProfilSante } from '../../lib/sante';
  import Fenetre from './Fenetre.svelte';

  let {
    profil,
    actuel,
    maintenant,
    onFermer,
    onFait,
  }: { profil: ProfilSante; actuel: number | null; maintenant: Date; onFermer: () => void; onFait: () => void } = $props();

  // svelte-ignore state_referenced_locally
  let taille = $state<number | null>(profil.heightCm);
  // svelte-ignore state_referenced_locally
  let vise = $state<number | null>(profil.targetKg);
  // svelte-ignore state_referenced_locally
  let rythme = $state(profil.pace);
  // svelte-ignore state_referenced_locally
  let sportif = $state(profil.sporty);
  // svelte-ignore state_referenced_locally
  let suivreTaille = $state(profil.heightTracking);
  /** Le suivi de taille demande le sexe et la taille déclarés. */
  const peutSuivre = $derived(!!profil.sex && !!taille);
  let erreur = $state<string | null>(null);

  const minimum = $derived(taille ? poidsMinimum(taille) : null);
  const tropBas = $derived(vise !== null && minimum !== null && vise < minimum);
  const imcVise = $derived(vise && taille ? imc(vise, taille) : null);

  function date(r: string): string {
    if (actuel === null || vise === null) return '';
    const s = semainesPourAtteindre(actuel, vise, r);
    if (s === null) return 'à votre rythme';
    const d = new Date(maintenant.getTime() + s * 7 * 86_400_000);
    return `vers ${d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`;
  }

  async function enregistrer(e: SubmitEvent) {
    e.preventDefault();
    try {
      const reglages = { heightCm: taille, sporty: sportif, heightTracking: suivreTaille && peutSuivre };
      await changerProfil(profil.minor ? reglages : { ...reglages, targetKg: vise, pace: rythme });
      // La taille est celle du compte : Mon compte la montre aussitôt.
      if (session.utilisateur) session.utilisateur.heightCm = taille;
      onFait();
    } catch (err) {
      erreur = err instanceof ApiError ? err.message : 'Le serveur ne répond pas.';
    }
  }
</script>

<Fenetre titre="Poids, taille et objectif" {onFermer}>
  <form class="pile" onsubmit={enregistrer}>
    <label class="champ">Taille (cm) <span class="muet">la même que dans Mon compte</span>
      <input type="number" min="40" max="250" step="1" bind:value={taille} />
    </label>
    <label class="bascule">
      <span>
        Suivre ma taille<br />
        <small class="muet">
          {peutSuivre
            ? 'Des mesures datées et leur courbe, dans un onglet Taille.'
            : `Indiquez d’abord votre ${!profil.sex ? 'sexe' : 'taille'} dans Mon compte.`}
        </small>
      </span>
      <input type="checkbox" bind:checked={suivreTaille} disabled={!peutSuivre} />
    </label>
    {#if !profil.sex}
      <button type="button" class="lien gauche" onclick={() => aller('/profil')}>Ouvrir Mon compte</button>
    {/if}
    {#if !profil.minor}
      <label class="champ">Poids visé (kg)
        <input type="number" min="20" max="300" step="0.1" bind:value={vise} />
        {#if imcVise !== null}<span class="muet">IMC {imcVise.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} — {corpulence(imcVise) === 'NORMALE' ? 'corpulence normale' : corpulence(imcVise) === 'SURPOIDS' ? 'surpoids' : corpulence(imcVise) === 'OBESITE' ? 'obésité' : 'insuffisance pondérale'}</span>{/if}
      </label>
      <fieldset class="pile">
        <legend>Rythme</legend>
        <label class="choix"><input type="radio" bind:group={rythme} value="DOUX" /><span>Doux — 0,25 kg/sem.<small>{date('DOUX')}</small></span></label>
        <label class="choix"><input type="radio" bind:group={rythme} value="REGULIER" /><span>Régulier — 0,5 kg/sem.<small>{date('REGULIER')}</small></span></label>
        <label class="choix"><input type="radio" bind:group={rythme} value="SANS_DATE" /><span>Sans date<small>La courbe, sans échéance.</small></span></label>
      </fieldset>
    {/if}
    <label class="bascule">
      <span>Je fais du sport régulièrement<br /><small class="muet">L’IMC est alors à lire avec le tour de taille.</small></span>
      <input type="checkbox" bind:checked={sportif} />
    </label>
    <div class="encadre douce verrou">
      <Icone nom="cadenas" taille={18} />
      <span>Un poids visé sous un IMC de 18,5{minimum !== null ? ` (${kg(minimum)})` : ''} n’est pas proposé. Pour les moins de 18 ans, ni objectif ni IMC d’adulte : seulement la courbe, si un parent l’active.</span>
    </div>
    {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
    <div class="boutons">
      <button type="button" onclick={onFermer}>Annuler</button>
      <button type="submit" class="primaire" disabled={tropBas}>Enregistrer</button>
    </div>
  </form>
</Fenetre>

<style>
  .lien {
    min-height: 0;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--accent);
    font-size: 13px;
    font-weight: 600;
  }
  .gauche {
    align-self: flex-start;
  }
  .verrou {
    display: flex;
    gap: 10px;
    font-size: 14px;
  }
</style>
