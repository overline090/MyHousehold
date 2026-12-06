<script lang="ts">
  import { ApiError } from '../../lib/api';
  import ChoixCouleur from '../../lib/ChoixCouleur.svelte';
  import ChoixIcone from '../../lib/ChoixIcone.svelte';
  import Icone from '../../lib/Icone.svelte';
  import { ecrireIcone, lireIcone, texteValide, type SorteDIcone } from '../../lib/icones';
  import { api } from '../../lib/session.svelte';
  import { pluginActif } from '../../lib/plugins.svelte';
  import Vignette from '../stock/Vignette.svelte';
  import { COULEURS_FICHES, type Fiche } from './donnees';

  /** Créer une fiche, ou changer son nom, son icône, sa couleur ; la supprimer. */
  let {
    fiche,
    onFermer,
    onEnregistre,
    onSupprime,
  }: { fiche: Fiche | null; onFermer: () => void; onEnregistre: (f: Fiche) => void; onSupprime?: () => void } = $props();

  /* svelte-ignore state_referenced_locally */
  const depart = fiche;
  const lue = lireIcone(depart?.icone, 'medicament');
  let sorte = $state<SorteDIcone>(depart ? lue.sorte : 'icone');
  let icone = $state(lue.icone);
  let texte = $state(lue.texte);
  let couleur = $state(depart?.couleur ?? COULEURS_FICHES[0]);
  let nom = $state(depart?.nom ?? '');
  let modele = $state<'vide' | 'pharmacie'>('vide');
  let erreur = $state<string | null>(null);
  let envoi = $state(false);
  let confirmer = $state(false);

  async function enregistrer(e: SubmitEvent) {
    e.preventDefault();
    envoi = true;
    erreur = null;
    try {
      const corps = { nom: nom.trim(), icone: ecrireIcone(sorte, icone, texte), couleur, ...(depart ? {} : { modele }) };
      const f = await api<Fiche>(depart ? `/fiches/${depart.id}` : '/fiches', { method: depart ? 'PATCH' : 'POST', body: JSON.stringify(corps) });
      onEnregistre(f);
    } catch (err) {
      erreur = err instanceof ApiError ? err.message : 'Le serveur ne répond pas.';
    } finally {
      envoi = false;
    }
  }

  async function supprimer() {
    if (!depart) return;
    envoi = true;
    try {
      await api(`/fiches/${depart.id}`, { method: 'DELETE' });
      onSupprime?.();
    } catch (err) {
      erreur = err instanceof ApiError ? err.message : 'Le serveur ne répond pas.';
      envoi = false;
    }
  }
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onFermer()} />

<button class="voile" aria-label="Fermer" onclick={onFermer}></button>
<form class="panneau" onsubmit={enregistrer} aria-label={depart ? depart.nom : 'Nouvelle fiche'}>
  <div class="tete-panneau">
    <Vignette icon={ecrireIcone(sorte, icone, texte)} color={couleur} image={null} taille={44} />
    <h3>{depart ? 'Modifier la fiche' : 'Nouvelle fiche'}</h3>
    <button type="button" class="fermer" aria-label="Fermer" onclick={onFermer}><Icone nom="fermer" taille={18} /></button>
  </div>

  <div class="corps-panneau">
    <label>Nom<input bind:value={nom} required maxlength="60" placeholder="Pharmacie" /></label>

    <div class="champ">
      <span>Image</span>
      <ChoixIcone bind:sorte bind:icone bind:texte />
      <ChoixCouleur bind:valeur={couleur} couleurs={COULEURS_FICHES} />
    </div>

    {#if !depart}
      <fieldset>
        <legend>Pour commencer</legend>
        <label class="choix"><input type="radio" bind:group={modele} value="vide" /><span><b>Une page vide</b><span class="muet">Du texte, des numéros, une photo, le Wi-Fi…</span></span></label>
        <label class="choix"><input type="radio" bind:group={modele} value="pharmacie" /><span><b>La pharmacie</b><span class="muet">Scanner une boîte, chercher par symptôme, les numéros d’urgence.{pluginActif('stock') ? '' : ' Demande le plugin Gestion de stock.'}</span></span></label>
      </fieldset>
    {/if}

    {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
  </div>

  <div class="pied-panneau">
    {#if depart}
      {#if confirmer}
        <button type="button" class="danger" disabled={envoi} onclick={supprimer}>Supprimer pour de bon</button>
      {:else}
        <button type="button" class="danger" onclick={() => (confirmer = true)}>Supprimer</button>
      {/if}
    {/if}
    <span class="espace"></span>
    <button type="button" onclick={onFermer}>Annuler</button>
    <button type="submit" class="primaire" disabled={envoi || !nom.trim() || (sorte === 'perso' && !texteValide(texte.trim()))}>{depart ? 'Enregistrer' : 'Créer la fiche'}</button>
  </div>
</form>

<style>
  .voile {
    position: fixed;
    inset: 0;
    z-index: 20;
    border: none;
    border-radius: 0;
    background: var(--voile);
  }

  .panneau {
    position: fixed;
    z-index: 21;
    top: 0;
    right: 0;
    bottom: 0;
    width: min(420px, 100vw);
    background: var(--surface);
    border-left: 1px solid var(--trait);
    box-shadow: -12px 0 32px rgba(16, 23, 21, 0.12);
    display: flex;
    flex-direction: column;
  }

  .tete-panneau {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px 20px;
    border-bottom: 1px solid var(--trait);
  }

  .tete-panneau h3 {
    flex: 1;
    font-size: 17px;
  }

  .fermer {
    min-height: 36px;
    width: 36px;
    padding: 0;
    border: none;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .corps-panneau {
    flex: 1;
    overflow: auto;
    padding: 16px 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .pied-panneau {
    display: flex;
    gap: 10px;
    padding: 14px 20px;
    border-top: 1px solid var(--trait);
  }

  .espace {
    flex: 1;
  }

  .danger {
    color: var(--rouge);
  }

  label,
  .champ {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
    color: var(--encre-douce);
  }

  .choix {
    flex-direction: row;
    align-items: flex-start;
    gap: 10px;
    font-weight: 400;
    padding: 8px 0;
  }

  .choix > span {
    display: flex;
    flex-direction: column;
    gap: 2px;
    color: var(--encre);
    font-size: 14px;
  }
</style>
