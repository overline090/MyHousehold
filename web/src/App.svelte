<script lang="ts">
  import Wizard from './setup/Wizard.svelte';
  import Cadre from './app/Cadre.svelte';
  import Connexion from './app/Connexion.svelte';
  import Accueil from './app/accueil/Accueil.svelte';
  import Taches from './app/taches/Taches.svelte';
  import Agenda from './app/agenda/Agenda.svelte';
  import Agendas from './app/agendas/Agendas.svelte';
  import Foyer from './app/foyer/Foyer.svelte';
  import Profil from './app/compte/Profil.svelte';
  import Appareils from './app/compte/Appareils.svelte';
  import Preferences from './app/compte/Preferences.svelte';
  import Administration from './app/admin/Administration.svelte';
  import AVenir from './app/AVenir.svelte';
  import Stock from './app/stock/Stock.svelte';
  import Fiches from './app/fiches/Fiches.svelte';
  import Sante from './app/sante/Sante.svelte';
  import APropos from './app/APropos.svelte';
  import { ApiError, setupApi } from './lib/api';
  import { appliquerApparence, chargerPreferences, preferences } from './lib/preferences.svelte';
  import { aller, route } from './lib/route.svelte';
  import { chargerPlugins, pluginActif } from './lib/plugins.svelte';
  import { aLeDroit, restaurer, session } from './lib/session.svelte';

  /** Les pages dont la maquette est validée mais pas encore écrite. */
  const A_VENIR: Record<string, string> = {
  };

  const surAssistant = $derived(route.chemin.startsWith('/setup'));
  let installe = $state<boolean | null>(null);

  // Tant que l'installation n'est pas faite, tout mène à l'assistant.
  $effect(() => {
    if (surAssistant) return;
    void (async () => {
      try {
        const etat = await setupApi.state();
        installe = etat.completed;
        if (!etat.completed) window.location.replace('/setup');
      } catch (e) {
        installe = e instanceof ApiError && e.code === 'SETUP_ALREADY_DONE';
      }
      if (installe) await restaurer();
    })();
  });

  $effect(() => {
    if (!session.utilisateur) return;
    void chargerPreferences()
      .then(() => {
        // La page choisie pour l'ouverture, quand on arrive sur la racine.
        const ouverture = preferences.valeurs.pageOuverture;
        if (route.chemin === '/' && ouverture && ouverture !== 'accueil') aller(`/${ouverture}`);
      })
      .catch(() => {});
  });

  $effect(() => {
    if (!session.utilisateur) return;
    void chargerPlugins().catch(() => {});
  });

  $effect(() => {
    appliquerApparence(preferences.valeurs.apparence);
  });

  const page = $derived(
    Object.entries(A_VENIR).find(([chemin]) => route.chemin.startsWith(chemin))?.[1] ?? null,
  );
</script>

{#if surAssistant}
  <Wizard />
{:else if installe === false}
  <div class="attente"><p class="muet">Le serveur n’est pas encore installé…</p></div>
{:else if installe === null || !session.prete}
  <div class="attente"><p class="muet">Chargement…</p></div>
{:else if !session.utilisateur}
  <Connexion nomDuFoyer={session.foyer?.name ?? null} />
{:else}
  <Cadre>
    {#if route.chemin === '/a-propos'}
      <APropos />
    {:else if route.chemin.startsWith('/taches')}
      <Taches />
    {:else if route.chemin === '/agendas' || route.chemin.startsWith('/agendas/')}
      <Agendas />
    {:else if route.chemin.startsWith('/agenda')}
      <Agenda />
    {:else if route.chemin.startsWith('/foyer')}
      <Foyer />
    {:else if route.chemin.startsWith('/profil')}
      <Profil />
    {:else if route.chemin.startsWith('/appareils')}
      <Appareils />
    {:else if route.chemin.startsWith('/preferences')}
      <Preferences />
    {:else if route.chemin.startsWith('/stock') && pluginActif('stock')}
      <Stock />
    {:else if route.chemin.startsWith('/sante') && pluginActif('sante')}
      <Sante />
    {:else if route.chemin.startsWith('/fiches') && pluginActif('fiches') && aLeDroit('MANAGE_TASKS')}
      <Fiches />
    {:else if route.chemin.startsWith('/administration')}
      <Administration />
    {:else if page}
      <AVenir nom={page} />
    {:else}
      <Accueil />
    {/if}
  </Cadre>
{/if}

<style>
  .attente {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
  }
</style>
