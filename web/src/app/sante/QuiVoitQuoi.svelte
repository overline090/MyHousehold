<script lang="ts">
  import { ApiError } from '../../lib/api';
  import { api, session } from '../../lib/session.svelte';
  import { ageLe, changerProfil, dateLocale, estMineur, type Enfant, type ProfilSante } from '../../lib/sante';
  import Fenetre from './Fenetre.svelte';

  let { profil, fuseau, onFermer, onFait }: { profil: ProfilSante; fuseau: string; onFermer: () => void; onFait: () => void } =
    $props();

  interface Membre {
    id: string;
    firstName: string;
    lastName: string;
    birthDate: string | null;
  }

  // svelte-ignore state_referenced_locally
  let partages = $state({ shareDrinks: profil.shareDrinks, shareWeight: profil.shareWeight, shareSport: profil.shareSport });
  let enfants = $state<Enfant[]>([]);
  let adultes = $state<Membre[]>([]);
  let erreur = $state<string | null>(null);

  const LIGNES = [
    { cle: 'shareDrinks', libelle: 'Ce que je bois' },
    { cle: 'shareWeight', libelle: 'Mon poids et mon objectif' },
    { cle: 'shareSport', libelle: 'Mes rappels de sport' },
  ] as const;

  $effect(() => {
    void (async () => {
      try {
        const [e, m] = await Promise.all([api<Enfant[]>('/sante/children'), api<Membre[]>('/members')]);
        enfants = e;
        const jour = dateLocale(new Date(), fuseau);
        adultes = m.filter((x) => !estMineur(ageLe(x.birthDate, jour)));
      } catch {
        enfants = [];
      }
    })();
  });

  async function partager(cle: keyof typeof partages, oui: boolean) {
    partages[cle] = oui;
    try {
      await changerProfil({ [cle]: oui });
    } catch (err) {
      erreur = err instanceof ApiError ? err.message : 'Le serveur ne répond pas.';
    }
  }

  async function regler(enfant: Enfant, changement: Partial<{ followers: string[]; drinks: boolean; sport: boolean; weight: boolean }>) {
    try {
      const r = await api<Enfant>(`/sante/children/${enfant.id}`, { method: 'PUT', body: JSON.stringify(changement) });
      enfants = enfants.map((e) => (e.id === r.id ? r : e));
    } catch (err) {
      erreur = err instanceof ApiError ? err.message : 'Le serveur ne répond pas.';
    }
  }

  function basculerSuivi(enfant: Enfant, adulte: string) {
    const ids = enfant.followers.map((f) => f.id);
    void regler(enfant, { followers: ids.includes(adulte) ? ids.filter((i) => i !== adulte) : [...ids, adulte] });
  }
</script>

<Fenetre titre="Qui voit quoi" large onFermer={() => { onFait(); onFermer(); }}>
  <p class="muet">Tout est privé par défaut. Vous choisissez, catégorie par catégorie, ce que le foyer voit.</p>
  {#each LIGNES as l (l.cle)}
    <div class="partage">
      <span>{l.libelle}</span>
      <div class="seg" role="radiogroup" aria-label={l.libelle}>
        <button class:on={!partages[l.cle]} role="radio" aria-checked={!partages[l.cle]} onclick={() => partager(l.cle, false)}>Moi seulement</button>
        <button class:on={partages[l.cle]} role="radio" aria-checked={partages[l.cle]} onclick={() => partager(l.cle, true)}>Le foyer</button>
      </div>
    </div>
  {/each}

  {#if profil.followedBy}
    <div class="encadre douce">
      {#if profil.followedBy.followers.length}
        Suivi par : {profil.followedBy.followers.map((f) => f.firstName).join(', ')} —
        {[profil.followedBy.drinks && 'ce que je bois', profil.followedBy.sport && 'mes rappels de sport', profil.followedBy.weight && 'la courbe de mon poids'].filter(Boolean).join(', ') || 'rien pour l’instant'}.
      {:else}
        Aucun adulte ne suit votre santé pour l’instant.
      {/if}
    </div>
  {/if}

  {#if enfants.length}
    <h4>Les enfants</h4>
    {#each enfants as e (e.id)}
      <section class="enfant">
        <strong>{e.firstName}{e.age !== null ? ` · ${e.age} ans` : ''}</strong>
        <div class="muet">Suivi par : {e.followers.map((f) => f.firstName).join(', ') || 'personne'}</div>
        <div class="suivants">
          {#each adultes as a (a.id)}
            <button class="puce" class:on={e.followers.some((f) => f.id === a.id)} aria-pressed={e.followers.some((f) => f.id === a.id)} onclick={() => basculerSuivi(e, a.id)}>
              {a.id === session.utilisateur?.id ? 'Moi' : a.firstName}
            </button>
          {/each}
        </div>
        <label class="bascule"><span>Boire</span><input type="checkbox" checked={e.drinks} onchange={(ev) => regler(e, { drinks: (ev.target as HTMLInputElement).checked })} /></label>
        <label class="bascule"><span>Sport</span><input type="checkbox" checked={e.sport} onchange={(ev) => regler(e, { sport: (ev.target as HTMLInputElement).checked })} /></label>
        <label class="bascule"><span>Poids <small class="muet">(courbe seulement, sans IMC ni objectif)</small></span><input type="checkbox" checked={e.weight} onchange={(ev) => regler(e, { weight: (ev.target as HTMLInputElement).checked })} /></label>
      </section>
    {/each}
  {/if}

  <h4>Health Connect</h4>
  <p class="muet">
    Sur Android, l’app peut échanger avec Health Connect : hydratation (lire et écrire), poids (lire et écrire), taille (lire). Rien
    d’autre. Le tour de taille n’a pas d’équivalent dans Health Connect : il reste ici. Cela se règle dans l’app.
  </p>
  {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
  <div class="boutons"><button class="primaire" onclick={() => { onFait(); onFermer(); }}>Fermer</button></div>
</Fenetre>

<style>
  .partage {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }
  .seg {
    display: inline-flex;
    border: 1px solid var(--trait-net);
    border-radius: var(--rayon);
    overflow: hidden;
  }
  .seg button {
    border: none;
    border-radius: 0;
    min-height: 36px;
    padding: 6px 12px;
    font-size: 14px;
  }
  .seg button.on {
    background: var(--accent);
    color: var(--accent-encre);
    font-weight: 600;
  }
  h4 {
    margin: 4px 0 0;
    font-size: 15px;
  }
  .enfant {
    display: flex;
    flex-direction: column;
    gap: 8px;
    border: 1px solid var(--trait);
    border-radius: var(--rayon);
    padding: 12px 14px;
  }
  .suivants {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  .puce {
    min-height: 32px;
    padding: 4px 12px;
    border-radius: 16px;
    font-size: 14px;
  }
  .puce.on {
    background: var(--accent-doux);
    border-color: var(--accent);
    color: var(--accent-sombre);
    font-weight: 600;
  }
</style>
