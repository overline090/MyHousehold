<script lang="ts">
  import { ApiError } from '../../lib/api';
  import Icone from '../../lib/Icone.svelte';
  import { aller } from '../../lib/route.svelte';
  import { session } from '../../lib/session.svelte';
  import { categorieImc, corpulenceEnClair } from '../../lib/imc';
  import JaugeImc from '../../lib/JaugeImc.svelte';
  import { changerProfil, imc, kg, poidsIdeal, poidsMaximum, poidsMinimum, semainesPourAtteindre, type ProfilSante } from '../../lib/sante';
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
  /** Le poids conseillé : la corpulence normale pour cette taille, et un poids selon Lorentz (il faut le sexe). */
  const conseil = $derived(
    !profil.minor && taille && taille >= 40
      ? { bas: poidsMinimum(taille), haut: poidsMaximum(taille), ideal: poidsIdeal(taille, profil.sex) }
      : null,
  );
  const nombre = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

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
      {#if conseil}
        <div class="conseil">
          <b>Poids conseillé</b>
          <p>
            Corpulence normale pour {taille} cm : <strong>{nombre(conseil.bas)} – {nombre(conseil.haut)} kg</strong>
            <span class="muet">(IMC de 18,5 à 24,9)</span>
          </p>
          {#if conseil.ideal !== null}
            <div class="ideal">
              <span>
                <strong>{kg(conseil.ideal)}</strong>
                <span class="muet">selon la formule de Lorentz, {profil.sex === 'HOMME' ? 'homme' : 'femme'}</span>
              </span>
              {#if vise !== conseil.ideal}
                <button type="button" onclick={() => (vise = conseil!.ideal)}>Prendre ce poids</button>
              {/if}
            </div>
          {:else if !profil.sex}
            <p class="muet">Indiquez votre sexe dans Mon compte pour un poids conseillé plus précis.</p>
          {/if}
        </div>
      {/if}
      <label class="champ">Poids visé (kg)
        <input type="number" min="20" max="300" step="0.1" bind:value={vise} />
        {#if imcVise !== null}
          {@const cat = categorieImc(imcVise)}
          <span class="imc-vise">
            IMC {nombre(imcVise)} —
            <span class="pastille-imc" style:--couleur={cat.couleur}>{corpulenceEnClair(imcVise).toLowerCase()}</span>
          </span>
          <JaugeImc valeur={imcVise} />
        {/if}
      </label>
      <fieldset class="pile">
        <legend>Rythme</legend>
        <label class="choix"><input type="radio" bind:group={rythme} value="DOUX" /><span>Doux — 0,25 kg/sem.<small>{date('DOUX')}</small></span></label>
        <label class="choix"><input type="radio" bind:group={rythme} value="REGULIER" /><span>Régulier — 0,5 kg/sem.<small>{date('REGULIER')}</small></span></label>
        <label class="choix"><input type="radio" bind:group={rythme} value="SANS_DATE" /><span>Sans date<small>La courbe, sans échéance.</small></span></label>
      </fieldset>
    {/if}
    <label class="bascule">
      <span>Je fais du sport régulièrement<br /><small class="muet">L’IMC ne distingue pas le muscle de la graisse : à lire avec prudence.</small></span>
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
  .conseil {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 12px;
    border-radius: 8px;
    border: 1px solid var(--trait);
    border-left: 4px solid var(--imc-normale);
    background: var(--surface-douce);
    font-size: 14px;
  }
  .conseil p {
    margin: 0;
  }
  .ideal {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }
  .ideal strong {
    font-size: 18px;
    margin-right: 4px;
  }
  .imc-vise {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 400;
    flex-wrap: wrap;
  }
  .pastille-imc {
    padding: 2px 8px;
    border-radius: 10px;
    font-size: 12px;
    font-weight: 600;
    color: var(--encre);
    background: color-mix(in srgb, var(--couleur) 16%, transparent);
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .pastille-imc::before {
    content: '';
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--couleur);
  }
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
