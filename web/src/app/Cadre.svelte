<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icone, { type NomIcone } from '../lib/Icone.svelte';
  import { barre } from '../lib/barre.svelte';
  import { enregistrerPreferences, preferences } from '../lib/preferences.svelte';
  import { aller, route } from '../lib/route.svelte';
  import { pluginActif } from '../lib/plugins.svelte';
  import { aLeDroit, api, seDeconnecter, session } from '../lib/session.svelte';
  import AjoutRapide from './AjoutRapide.svelte';
  import Bandeau from './agendas/Bandeau.svelte';
  import Photo from './Photo.svelte';

  let { children }: { children: Snippet } = $props();

  interface Entree {
    chemin: string;
    libelle: string;
    icone: NomIcone;
  }

  const BASE: Entree[] = [
    { chemin: '/', libelle: 'Accueil', icone: 'accueil' },
    { chemin: '/taches', libelle: 'Tâches', icone: 'taches' },
    { chemin: '/agenda', libelle: 'Agenda', icone: 'agenda' },
    { chemin: '/foyer', libelle: 'Foyer', icone: 'foyer' },
  ];
  /** Les pages des plugins activés s'ajoutent après celles de base. */
  const PRINCIPALES = $derived<Entree[]>([
    ...BASE,
    ...(pluginActif('stock') ? [{ chemin: '/stock', libelle: 'Stock', icone: 'stock' as const }] : []),
    // Composer les fiches revient à qui gère les tâches, comme les tableaux du stock.
    ...(pluginActif('sante') ? [{ chemin: '/sante', libelle: 'Santé', icone: 'sante' as const }] : []),
    ...(pluginActif('fiches') && aLeDroit('MANAGE_TASKS') ? [{ chemin: '/fiches', libelle: 'Fiches', icone: 'fiches' as const }] : []),
  ]);
  const BAS: Entree[] = [
    { chemin: '/preferences', libelle: 'Préférences', icone: 'preferences' },
    { chemin: '/a-propos', libelle: 'À propos', icone: 'apropos' },
  ];

  /** L'administration n'apparaît qu'à qui a au moins un de ses droits : absente, pas grisée. */
  const administration = $derived(
    ['MANAGE_MEMBERS', 'MANAGE_STATUSES', 'MANAGE_SERVER'].some((d) => aLeDroit(d)),
  );
  /** Le titre de la page en cours, au-dessus de ses boutons. */
  const titrePage = $derived(
    [...PRINCIPALES, ...BAS, { chemin: '/administration', libelle: 'Administration' }, { chemin: '/profil', libelle: 'Mon profil' }, { chemin: '/appareils', libelle: 'Mes appareils' }, { chemin: '/agendas', libelle: 'Mes agendas' }].find((e) => estActive(e.chemin))
      ?.libelle ?? '',
  );

  // Sur téléphone, la page se comporte comme l'app : barre du bas, menu ☰.
  const requete = window.matchMedia('(max-width: 760px)');
  let telephone = $state(requete.matches);
  requete.addEventListener('change', (e) => (telephone = e.matches));

  let voletOuvert = $state(false);
  let menuCompte = $state(false);
  let majServeur = $state(false);

  // Le choix replié/déplié suit le compte ; localStorage évite seulement
  // que le menu saute à l'ouverture, avant que les préférences arrivent.
  let repliee = $state(lireRepliee());
  $effect(() => {
    if (preferences.chargees && preferences.valeurs.navigationRepliee !== undefined) {
      repliee = preferences.valeurs.navigationRepliee;
    }
  });

  function lireRepliee(): boolean {
    try {
      return window.localStorage.getItem('mh-navigation-repliee') === '1';
    } catch {
      return false;
    }
  }

  function basculerNavigation() {
    if (telephone) {
      voletOuvert = !voletOuvert;
      return;
    }
    repliee = !repliee;
    try {
      window.localStorage.setItem('mh-navigation-repliee', repliee ? '1' : '0');
    } catch {
      // Navigation privée : le choix vaudra pour cette visite seulement.
    }
    void enregistrerPreferences({ navigationRepliee: repliee }).catch(() => {});
  }

  function estActive(chemin: string): boolean {
    // « /agenda » n'est pas actif sur « /agendas » : on compare des segments entiers.
    return chemin === '/' ? route.chemin === '/' : route.chemin === chemin || route.chemin.startsWith(`${chemin}/`);
  }

  function basculerCompte() {
    menuCompte = !menuCompte;
  }

  function ouvrir(chemin: string) {
    voletOuvert = false;
    menuCompte = false;
    aller(chemin);
  }

  // La mise à jour du serveur n'intéresse que ceux qui l'administrent.
  $effect(() => {
    if (!aLeDroit('MANAGE_SERVER')) return;
    api<{ updateAvailable?: boolean }>('/admin/updates')
      .then((etat) => (majServeur = Boolean(etat.updateAvailable)))
      .catch(() => {});
  });
</script>

{#snippet navigation(classe: string)}
  <nav class="nav {classe}" aria-label="Navigation principale">
    <div class="tete-nav">
      {#if classe === 'repliee'}
        <button class="logo bouton-logo" aria-label="Déplier le menu" title="Déplier le menu" onclick={basculerNavigation}>
          <Icone nom="maison" taille={18} />
        </button>
      {:else}
        <a
          class="marque"
          href="/"
          onclick={(e) => {
            e.preventDefault();
            ouvrir('/');
          }}
        >
          <span class="logo"><Icone nom="maison" taille={18} /></span>
          <b>{session.foyer?.name ?? 'MyHousehold'}</b>
        </a>
        {#if !telephone}
          <button class="replier" aria-label="Replier le menu" title="Replier le menu" onclick={basculerNavigation}>
            <Icone nom="replier" taille={16} />
          </button>
        {/if}
      {/if}
    </div>
    {#each PRINCIPALES as entree (entree.chemin)}
      {@render lien(entree)}
    {/each}
    {#if administration}
      {@render lien({ chemin: '/administration', libelle: 'Administration', icone: 'administration' }, majServeur)}
    {/if}
    <div class="bas">
      {#each BAS as entree (entree.chemin)}
        {@render lien(entree)}
      {/each}
      {#if session.utilisateur}
        <button class="moi" aria-label="Mon compte" title={classe === 'repliee' ? 'Mon compte' : undefined} onclick={basculerCompte}>
          <Photo membre={session.utilisateur} taille={34} />
          <span class="libelle">
            <b>{session.utilisateur.firstName} {session.utilisateur.lastName}</b>
            <small>{session.utilisateur.status.name}</small>
          </span>
        </button>
      {/if}
    </div>
  </nav>
{/snippet}

{#snippet lien(entree: Entree, signal = false)}
  <a
    href={entree.chemin}
    class:actif={estActive(entree.chemin)}
    class:signal
    title={repliee && !telephone ? entree.libelle : undefined}
    onclick={(e) => {
      e.preventDefault();
      ouvrir(entree.chemin);
    }}
  >
    <Icone nom={entree.icone} taille={20} />
    <span class="libelle">{entree.libelle}</span>
    {#if signal}<span class="pastille" title="Une mise à jour du serveur est disponible">1</span>{/if}
  </a>
{/snippet}

<div class="cadre">
  {#if telephone}
    <header class="barre">
      <button class="icone" aria-label="Ouvrir le menu" onclick={basculerNavigation}>
        <Icone nom="menu" />
      </button>
      <a
        class="marque"
        href="/"
        onclick={(e) => {
          e.preventDefault();
          ouvrir('/');
        }}
      >
        <span class="logo"><Icone nom="maison" taille={18} /></span>
        <b>{session.foyer?.name ?? 'MyHousehold'}</b>
      </a>
      <button class="icone compte" aria-label="Mon compte" onclick={basculerCompte}>
        {#if session.utilisateur}<Photo membre={session.utilisateur} taille={34} />{/if}
      </button>
    </header>
  {/if}

  <div class="dessous">
    {#if !telephone}
      {@render navigation(repliee ? 'repliee' : '')}
      {#if barre.colonne}<aside class="colonne">{@render barre.colonne()}</aside>{/if}
    {/if}
    <main class="page">
      {#if telephone && barre.colonne}<div class="colonne-haut">{@render barre.colonne()}</div>{/if}
      <Bandeau />
      <!-- Le bouton d'ajout est dans la page, à côté de son titre. -->
      {#if titrePage || barre.titre}
        <div class="tete-page">
          <h1>{#if barre.titre}{@render barre.titre()}{:else}{titrePage}{/if}</h1>
          <div class="actions">
            {#if barre.actions}{@render barre.actions()}{/if}
            {#if barre.ajouter}
              <!-- Un « + » seul : son nom n'est que pour l'info-bulle et les lecteurs d'écran. -->
              <button
                class="primaire ajouter"
                aria-label={barre.ajouter.libelle}
                title={barre.ajouter.libelle}
                onclick={barre.ajouter.faire}
              >
                <Icone nom="plus" taille={20} />
              </button>
            {/if}
          </div>
        </div>
      {/if}
      {@render children()}
    </main>
  </div>

  {#if telephone}
    <nav class="onglets" aria-label="Onglets">
      {#each PRINCIPALES.slice(0, 3) as entree (entree.chemin)}
        <a
          href={entree.chemin}
          class:actif={estActive(entree.chemin)}
          onclick={(e) => {
            e.preventDefault();
            ouvrir(entree.chemin);
          }}><Icone nom={entree.icone} />{entree.libelle}</a
        >
      {/each}
    </nav>
    {#if voletOuvert}
      <button class="voile" aria-label="Fermer le menu" onclick={() => (voletOuvert = false)}></button>
      <div class="volet">{@render navigation('')}</div>
    {/if}
  {/if}

  {#if menuCompte && session.utilisateur}
    <button class="voile transparent" aria-label="Fermer" onclick={() => (menuCompte = false)}></button>
    <div class="menu" class:en-haut={telephone} class:replie={repliee && !telephone} role="menu">
      <div class="qui">
        <Photo membre={session.utilisateur} taille={42} />
        <div>
          <b>{session.utilisateur.firstName} {session.utilisateur.lastName}</b>
          <div class="muet">{session.utilisateur.username} · {session.utilisateur.status.name}</div>
        </div>
      </div>
      <button role="menuitem" onclick={() => ouvrir('/profil')}><Icone nom="profil" taille={20} />Mon profil</button>
      <button role="menuitem" onclick={() => ouvrir('/agendas')}><Icone nom="agenda" taille={20} />Mes agendas</button>
      <button role="menuitem" onclick={() => ouvrir('/appareils')}><Icone nom="appareils" taille={20} />Mes appareils</button>
      <button role="menuitem" onclick={() => ouvrir('/profil')}><Icone nom="cle" taille={20} />Changer mon mot de passe</button>
      <button
        role="menuitem"
        class="danger"
        onclick={() => {
          menuCompte = false;
          void seDeconnecter();
        }}><Icone nom="sortir" taille={20} />Se déconnecter</button
      >
    </div>
  {/if}

  {#if barre.ajoutRapide}
    <AjoutRapide onFermer={() => (barre.ajoutRapide = false)} />
  {/if}
</div>

<style>
  .cadre {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
  }

  .dessous {
    flex: 1;
    display: flex;
    min-height: 0;
  }

  .page {
    flex: 1;
    min-width: 0;
    padding: 22px 30px 40px;
  }

  .colonne {
    flex: 0 0 236px;
    position: sticky;
    top: 0;
    align-self: flex-start;
    height: 100vh;
    overflow: auto;
    background: var(--surface-douce);
    border-right: 1px solid var(--trait);
    padding: 22px 14px;
  }

  .colonne-haut {
    margin: -4px -14px 12px;
    padding: 0 14px;
    overflow-x: auto;
  }

  .tete-page {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 18px;
  }

  .tete-page h1 {
    flex: 1;
    margin: 0;
    font-size: 26px;
    letter-spacing: -0.01em;
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .actions :global(button) {
    min-height: 36px;
    padding: 0 14px;
    font-size: 14px;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  .actions :global(button.icone-seule) {
    width: 36px;
    padding: 0;
    justify-content: center;
  }

  .actions .ajouter {
    width: 36px;
    height: 36px;
    min-height: 36px;
    padding: 0;
    justify-content: center;
  }

  /* ── La navigation : un rail vert sombre, déplié ou replié sur ses icônes ── */
  .nav {
    position: sticky;
    top: 0;
    align-self: flex-start;
    height: 100vh;
    flex: none;
    width: 232px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 14px 12px;
    background: var(--rail);
    color: var(--rail-encre);
  }

  .tete-nav {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 16px;
    min-height: 34px;
  }

  .marque {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 14.5px;
    color: #fff;
    text-decoration: none;
  }

  .marque b {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .logo {
    flex: none;
    width: 34px;
    height: 34px;
    border-radius: var(--rayon);
    background: var(--accent);
    color: var(--accent-encre);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .bouton-logo {
    min-height: 34px;
    padding: 0;
    border: none;
  }

  .replier {
    flex: none;
    width: 30px;
    min-height: 30px;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: transparent;
    color: var(--rail-encre);
    border: 1px solid rgba(255, 255, 255, 0.14);
  }

  .replier:hover:not(:disabled) {
    color: #fff;
    border-color: rgba(255, 255, 255, 0.4);
  }

  .nav a {
    display: flex;
    align-items: center;
    gap: 12px;
    height: 42px;
    padding: 0 12px;
    border-radius: var(--rayon);
    color: var(--rail-encre);
    text-decoration: none;
    font-size: 14px;
    font-weight: 500;
    white-space: nowrap;
    position: relative;
  }

  .nav a:hover {
    background: rgba(255, 255, 255, 0.06);
    color: #fff;
  }

  .nav a.actif {
    background: var(--rail-actif);
    color: #fff;
    font-weight: 600;
    box-shadow: inset 3px 0 0 var(--accent);
  }

  .pastille {
    margin-left: auto;
    font-size: 11.5px;
    font-weight: 700;
    color: var(--rouge-encre);
    background: var(--rouge);
    border-radius: 5px;
    min-width: 20px;
    height: 20px;
    padding: 0 6px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .nav .bas {
    margin-top: auto;
    border-top: 1px solid rgba(255, 255, 255, 0.1);
    padding-top: 10px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .moi {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 8px;
    padding: 6px 8px;
    min-height: 0;
    border: none;
    background: transparent;
    color: #fff;
    text-align: left;
  }

  .moi:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.06);
  }

  .moi .libelle {
    display: flex;
    flex-direction: column;
    min-width: 0;
    font-size: 13.5px;
    line-height: 1.3;
  }

  .moi b,
  .moi small {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .moi small {
    color: var(--rail-encre);
    font-size: 12px;
  }

  .nav.repliee {
    width: 64px;
    padding: 14px 10px;
    align-items: center;
  }

  .nav.repliee .tete-nav {
    justify-content: center;
  }

  .nav.repliee .libelle,
  .nav.repliee .pastille {
    display: none;
  }

  .nav.repliee a {
    justify-content: center;
    padding: 0;
    width: 44px;
    height: 44px;
  }

  .nav.repliee .moi {
    padding: 4px;
    justify-content: center;
  }

  .nav.repliee a.signal::after {
    content: '';
    position: absolute;
    top: 8px;
    right: 8px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--rouge);
    border: 2px solid var(--rail);
  }

  /* ── Téléphone : une barre en haut, des onglets en bas, le rail dans un volet ── */
  .barre {
    position: sticky;
    top: 0;
    z-index: 5;
    height: 56px;
    flex: none;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 12px 0 8px;
    background: var(--rail);
  }

  .barre .marque {
    color: #fff;
  }

  button.icone {
    min-height: 40px;
    width: 40px;
    padding: 0;
    border: none;
    background: transparent;
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  button.compte {
    width: 44px;
  }

  .voile {
    position: fixed;
    inset: 56px 0 0 0;
    z-index: 6;
    border: none;
    border-radius: 0;
    background: var(--voile);
  }

  .voile.transparent {
    inset: 0;
    background: transparent;
  }

  .volet {
    position: fixed;
    top: 56px;
    bottom: 0;
    left: 0;
    z-index: 7;
  }

  .volet :global(.nav) {
    position: static;
    height: 100%;
    width: 280px;
  }

  .menu {
    position: fixed;
    left: 240px;
    bottom: 14px;
    z-index: 8;
    width: 280px;
    background: var(--surface);
    border: 1px solid var(--trait);
    border-radius: 8px;
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.2);
    padding: 8px;
    display: flex;
    flex-direction: column;
  }

  .menu.replie {
    left: 72px;
  }

  .menu.en-haut {
    left: auto;
    right: 12px;
    top: 52px;
    bottom: auto;
  }

  .menu .qui {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 10px 14px;
    border-bottom: 1px solid var(--trait);
    margin-bottom: 6px;
    font-size: 14px;
  }

  .menu button {
    display: flex;
    align-items: center;
    gap: 12px;
    border: none;
    background: transparent;
    min-height: 40px;
    padding: 0 10px;
    color: var(--encre-douce);
    text-align: left;
    font-size: 14px;
  }

  .menu button:hover {
    background: var(--surface-douce);
  }

  .menu button.danger {
    color: var(--rouge);
  }

  .onglets {
    position: sticky;
    bottom: 0;
    z-index: 4;
    display: flex;
    background: var(--surface);
    border-top: 1px solid var(--trait);
    padding: 8px 4px 12px;
  }

  .onglets a {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    font-size: 11px;
    color: var(--gris);
    text-decoration: none;
  }

  .onglets a.actif {
    color: var(--accent);
    font-weight: 600;
  }

  @media (max-width: 760px) {
    .page {
      padding: 14px 14px 90px;
    }

    .tete-page h1 {
      font-size: 22px;
    }
  }
</style>
