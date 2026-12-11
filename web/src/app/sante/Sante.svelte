<script lang="ts">
  import { ApiError } from '../../lib/api';
  import { barre } from '../../lib/barre.svelte';
  import Icone from '../../lib/Icone.svelte';
  import { api, session } from '../../lib/session.svelte';
  import {
    chargerProfil,
    chargerVue,
    moyenneDeLaSemaine,
    type ProfilSante,
    type QuelquunDuFoyer,
    type RappelSport,
    type VueDeQuelquun,
  } from '../../lib/sante';
  import Boire from './Boire.svelte';
  import Mesurer from './Mesurer.svelte';
  import Taille from './Taille.svelte';
  import { changerProfil } from '../../lib/sante';
  import EditeurRappel from './EditeurRappel.svelte';
  import ObjectifPoids from './ObjectifPoids.svelte';
  import Peser from './Peser.svelte';
  import Poids from './Poids.svelte';
  import QuiVoitQuoi from './QuiVoitQuoi.svelte';
  import ReglagesBoire from './ReglagesBoire.svelte';
  import Sport from './Sport.svelte';

  /**
   * Le plugin Santé : boire, poids, rappels de sport. Chacun voit les
   * siens ; ceux des autres seulement s'ils les partagent, ou pour un
   * enfant que l'on suit — en lecture seule.
   */
  type Onglet = 'boire' | 'poids' | 'taille' | 'sport';

  let onglet = $state<Onglet>(lireOnglet());
  let profil = $state<ProfilSante | null>(null);
  let vue = $state<VueDeQuelquun | null>(null);
  let personnes = $state<QuelquunDuFoyer[]>([]);
  let qui = $state<string | null>(null);
  let erreur = $state<string | null>(null);
  let maintenant = $state(new Date());
  let fenetre = $state<'reglages' | 'objectif' | 'peser' | 'mesurer' | 'confidentialite' | 'rappel' | null>(null);
  let rappelOuvert = $state<RappelSport | null>(null);

  const fuseau = $derived(session.foyer?.timezone ?? 'Europe/Paris');
  const moi = $derived(qui === null || qui === session.utilisateur?.id);
  /** Un enfant ne suit son poids que si un parent l'a activé. */
  const poidsPermis = $derived(!moi || !profil?.minor || !!profil?.followedBy?.weight);
  const onglets = $derived(
    (
      [
        { id: 'boire', libelle: 'Boire', ok: !!vue?.drinks },
        { id: 'poids', libelle: 'Poids', ok: !!vue?.weight && poidsPermis },
        // Le suivi de taille, une fois activé (Poids › réglages).
        { id: 'taille', libelle: 'Taille', ok: !!vue?.weight?.heightTracking && poidsPermis },
        { id: 'sport', libelle: 'Sport', ok: !!vue?.sport },
      ] as const
    ).filter((o) => o.ok),
  );
  const ongletVu = $derived(onglets.some((o) => o.id === onglet) ? onglet : (onglets[0]?.id ?? 'boire'));

  function lireOnglet(): Onglet {
    const o = new URLSearchParams(window.location.search).get('onglet');
    return o === 'poids' || o === 'taille' || o === 'sport' ? o : 'boire';
  }

  function choisir(o: Onglet) {
    onglet = o;
    window.history.replaceState({}, '', o === 'boire' ? '/sante' : `/sante?onglet=${o}`);
  }

  async function charger() {
    if (!session.utilisateur) return;
    try {
      maintenant = new Date();
      const [p, gens] = await Promise.all([chargerProfil(), api<QuelquunDuFoyer[]>('/sante/people')]);
      profil = p;
      personnes = gens;
      if (qui && !gens.some((g) => g.id === qui)) qui = null;
      vue = await chargerVue(qui ?? session.utilisateur.id);
      erreur = null;
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
    }
  }

  $effect(() => {
    void barre.rafraichir;
    void qui;
    void charger();
  });

  // L'heure avance : la jauge et le rythme suivent.
  $effect(() => {
    const t = setInterval(() => (maintenant = new Date()), 60_000);
    return () => clearInterval(t);
  });

  $effect(() => {
    barre.actions = moi ? actions : null;
    barre.ajouter =
      moi && ongletVu === 'sport'
        ? {
            libelle: 'Nouveau rappel',
            faire: () => {
              rappelOuvert = null;
              fenetre = 'rappel';
            },
          }
        : null;
    return () => {
      barre.actions = null;
      barre.ajouter = null;
    };
  });

  function fermer() {
    fenetre = null;
  }

  function fait() {
    fenetre = null;
    void charger();
  }
</script>

{#snippet actions()}
  <button class="icone-seule" title="Qui voit quoi" aria-label="Qui voit quoi" onclick={() => (fenetre = 'confidentialite')}>
    <Icone nom="oeil" taille={20} />
  </button>
  {#if ongletVu !== 'sport'}
    <button
      class="icone-seule"
      title={ongletVu === 'boire' ? 'Réglages de Boire' : 'Poids, taille et objectif'}
      aria-label={ongletVu === 'boire' ? 'Réglages de Boire' : 'Poids, taille et objectif'}
      onclick={() => (fenetre = ongletVu === 'boire' ? 'reglages' : 'objectif')}
    >
      <Icone nom="reglage" taille={20} />
    </button>
  {/if}
{/snippet}

<div class="pile">
  {#if personnes.length}
    <div class="personnes" role="tablist" aria-label="Voir la santé de">
      <button class="puce" class:on={moi} role="tab" aria-selected={moi} onclick={() => (qui = null)}>Moi</button>
      {#each personnes as p (p.id)}
        <button class="puce" class:on={qui === p.id} role="tab" aria-selected={qui === p.id} onclick={() => (qui = p.id)}>
          {p.firstName}{p.minor && p.age !== null ? ` · ${p.age} ans` : ''}
        </button>
      {/each}
    </div>
  {/if}

  {#if onglets.length > 1}
    <div class="seg" role="tablist" aria-label="Santé">
      {#each onglets as o (o.id)}
        <button role="tab" class:on={ongletVu === o.id} aria-selected={ongletVu === o.id} onclick={() => choisir(o.id)}>{o.libelle}</button>
      {/each}
    </div>
  {/if}

  {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
  {#if !moi && vue}
    <p class="muet">Partagé par {vue.firstName} — en lecture seule.</p>
  {/if}

  {#if vue}
    {#if ongletVu === 'boire' && vue.drinks}
      <Boire vue={vue.drinks} {moi} {fuseau} {maintenant} onChange={charger} />
    {:else if ongletVu === 'poids' && vue.weight}
      <Poids
        vue={vue.weight}
        mineur={vue.minor}
        {moi}
        {maintenant}
        onPeser={() => (fenetre = 'peser')}
        onViser={async (kg) => {
          await changerProfil({ targetKg: kg }).catch(() => {});
          void charger();
        }}
      />
    {:else if ongletVu === 'taille' && vue.weight}
      <Taille vue={vue.weight} {moi} {maintenant} onMesurer={() => (fenetre = 'mesurer')} onChange={charger} />
    {:else if ongletVu === 'sport' && vue.sport}
      <Sport
        rappels={vue.sport}
        {moi}
        {fuseau}
        {maintenant}
        onChange={charger}
        onOuvrir={(r) => {
          rappelOuvert = r;
          fenetre = 'rappel';
        }}
      />
    {/if}
    {#if moi && profil?.minor && !poidsPermis && onglet === 'poids'}
      <p class="muet">Le suivi du poids n’est proposé avant 18 ans que si un parent l’active.</p>
    {/if}
  {/if}
</div>

{#if profil && fenetre === 'reglages'}
  <ReglagesBoire {profil} onFermer={fermer} onFait={fait} />
{:else if profil && fenetre === 'objectif'}
  <ObjectifPoids
    {profil}
    actuel={vue?.weight ? (moyenneDeLaSemaine(vue.weight.weighings, maintenant) ?? vue.weight.weighings.at(-1)?.kg ?? null) : null}
    {maintenant}
    onFermer={fermer}
    onFait={fait}
  />
{:else if fenetre === 'mesurer'}
  <Mesurer derniere={vue?.weight?.heights?.at(-1)?.cm ?? vue?.weight?.heightCm ?? null} onFermer={fermer} onFait={fait} />
{:else if fenetre === 'peser'}
  <Peser dernier={vue?.weight?.weighings.at(-1)?.kg ?? null} onFermer={fermer} onFait={fait} />
{:else if fenetre === 'rappel'}
  <EditeurRappel rappel={rappelOuvert} onFermer={fermer} onFait={fait} />
{:else if profil && fenetre === 'confidentialite'}
  <QuiVoitQuoi {profil} {fuseau} onFermer={fermer} onFait={() => void charger()} />
{/if}

<style>
  .personnes {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .puce {
    min-height: 34px;
    padding: 4px 14px;
    border-radius: 17px;
    font-size: 14px;
  }
  .puce.on {
    background: var(--accent-doux);
    border-color: var(--accent);
    color: var(--accent-sombre);
    font-weight: 600;
  }
  .seg {
    display: inline-flex;
    align-self: flex-start;
    border: 1px solid var(--trait-net);
    border-radius: var(--rayon);
    overflow: hidden;
  }
  .seg button {
    border: none;
    border-radius: 0;
    min-width: 96px;
  }
  /* Quatre onglets sur un téléphone : ils se partagent la largeur. */
  @media (max-width: 600px) {
    .seg {
      display: flex;
      align-self: stretch;
    }
    .seg button {
      flex: 1;
      min-width: 0;
      padding: 0 4px;
    }
  }
  .seg button + button {
    border-left: 1px solid var(--trait-net);
  }
  .seg button.on {
    background: var(--accent);
    color: var(--accent-encre);
    font-weight: 600;
  }
</style>
