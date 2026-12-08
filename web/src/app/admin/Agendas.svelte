<script lang="ts">
  import { ApiError } from '../../lib/api';
  import Icone from '../../lib/Icone.svelte';
  import { api } from '../../lib/session.svelte';
  import Logo from '../agendas/Logo.svelte';

  /**
   * Administration › Agendas : les identifiants Google de ce serveur. Une
   * fois, un quart d'heure ; ensuite chacun lie son agenda depuis « Mes
   * agendas ». CalDAV n'a rien à configurer.
   */
  interface EtatGoogle {
    configured: boolean;
    source: 'env' | 'server' | null;
    clientId: string | null;
    mode: 'web' | 'coller';
    redirectUri: string | null;
  }

  let etat = $state<EtatGoogle | null>(null);
  let clientId = $state('');
  let secret = $state('');
  let erreur = $state<string | null>(null);
  let message = $state<string | null>(null);
  let envoi = $state(false);
  let copie = $state(false);

  async function charger() {
    try {
      etat = await api<EtatGoogle>('/admin/calendars/google');
      clientId = etat.clientId ?? '';
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
    }
  }

  $effect(() => {
    void charger();
  });

  async function enregistrer(e: SubmitEvent) {
    e.preventDefault();
    envoi = true;
    erreur = null;
    message = null;
    try {
      etat = await api<EtatGoogle>('/admin/calendars/google', { method: 'PUT', body: JSON.stringify({ clientId: clientId.trim(), clientSecret: secret.trim() }) });
      secret = '';
      message = 'Enregistré. Chacun peut maintenant lier son agenda Google depuis « Mes agendas ».';
    } catch (err) {
      erreur = err instanceof ApiError ? err.message : 'Le serveur ne répond pas.';
    } finally {
      envoi = false;
    }
  }

  async function oublier() {
    envoi = true;
    try {
      etat = await api<EtatGoogle>('/admin/calendars/google', { method: 'DELETE' });
      clientId = '';
      message = null;
    } finally {
      envoi = false;
    }
  }

  async function copier(texte: string) {
    try {
      await navigator.clipboard.writeText(texte);
      copie = true;
      setTimeout(() => (copie = false), 1500);
    } catch {
      // Sans presse-papiers (HTTP simple), l'adresse reste sélectionnable.
    }
  }
</script>

{#if etat}
  <div class="colonnes">
    <form class="carte principale" onsubmit={enregistrer}>
      <h2>
        <Logo provider="GOOGLE" taille={20} />
        <span class="flex">Google Agenda</span>
        {#if etat.configured}<span class="etq ok">Configuré{etat.source === 'env' ? ' (variables d’environnement)' : ''}</span>{:else}<span class="etq ambre">Pas encore configuré</span>{/if}
      </h2>
      <p class="muet">
        Google demande que chaque serveur ait ses propres identifiants. Compter un quart d’heure, une seule fois : ensuite, chacun lie son agenda depuis « Mes agendas ».
      </p>
      <ol class="etapes">
        <li><span class="n">1</span><span>Sur <b>console.cloud.google.com</b>, créer un projet, puis activer « Google Calendar API ».</span></li>
        <li><span class="n">2</span><span>Écran de consentement : type <b>Externe</b>, puis le passer <b>« En production »</b>. En « Test », Google coupe les accès au bout de 7 jours.</span></li>
        {#if etat.mode === 'web'}
          <li><span class="n">3</span><span>Identifiants › Créer › ID client OAuth, type <b>Application Web</b>, avec l’adresse de retour ci-contre.</span></li>
        {:else}
          <li><span class="n">3</span><span>Identifiants › Créer › ID client OAuth, type <b>Application de bureau</b> : ce serveur n’a pas d’adresse sur Internet.</span></li>
        {/if}
        <li><span class="n">4</span><span>Coller ici l’ID client et le code secret.</span></li>
      </ol>
      {#if etat.source === 'env'}
        <div class="encadre douce">Les variables MH_GOOGLE_CLIENT_ID et MH_GOOGLE_CLIENT_SECRET de ce serveur passent avant ce qui est saisi ici.</div>
      {:else}
        <div class="deux">
          <label>ID client<input bind:value={clientId} required placeholder="8125….apps.googleusercontent.com" autocomplete="off" /></label>
          <label>Code secret du client<input bind:value={secret} required type="password" placeholder={etat.configured ? '•••••••• (inchangé)' : ''} autocomplete="new-password" /></label>
        </div>
        <div class="pied">
          {#if etat.configured}<button type="button" class="discret" disabled={envoi} onclick={oublier}>Oublier ces identifiants</button>{/if}
          <span class="flex"></span>
          <button type="submit" class="primaire" disabled={envoi || !clientId.trim() || !secret.trim()}>Enregistrer</button>
        </div>
      {/if}
      {#if message}<div class="encadre accent">{message}</div>{/if}
      {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
    </form>

    <div class="cote">
      <section class="carte">
        <b>Ce que Google affichera</b>
        <p class="muet">« Google n’a pas validé cette application » : c’est attendu, l’application est la vôtre. On passe par « Paramètres avancés › Accéder à … ».</p>
      </section>
      <section class="carte">
        <b>Ce que MyHousehold demande</b>
        <ul>
          <li>Voir les agendas (pour « Indisponible »)</li>
          <li>Créer un agenda à lui et le gérer : jamais les autres</li>
        </ul>
      </section>
      <section class="carte">
        <b>CalDAV</b>
        <p class="muet">Rien à configurer : chacun saisit son serveur et un mot de passe d’application.</p>
      </section>
      <section class="carte">
        {#if etat.mode === 'web' && etat.redirectUri}
          <b>Adresse de retour</b>
          <p class="muet">Ce serveur a une adresse sur Internet : type « Application Web », avec cette adresse de retour :</p>
          <div class="code-copie">
            <span>{etat.redirectUri}</span>
            <button type="button" class="discret" aria-label="Copier" title="Copier" onclick={() => etat?.redirectUri && copier(etat.redirectUri)}><Icone nom={copie ? 'coche' : 'copier'} taille={15} /></button>
          </div>
        {:else}
          <b>Si ce serveur a une adresse sur Internet</b>
          <p class="muet">Avec MH_PUBLIC_URL en HTTPS sous un vrai nom, Google revient tout seul : type « Application Web », adresse de retour <code>…/calendars/google/callback</code>. Sinon, chacun colle une adresse, une fois.</p>
        {/if}
      </section>
    </div>
  </div>
{:else if erreur}
  <div class="encadre alerte">{erreur}</div>
{:else}
  <p class="muet">Chargement…</p>
{/if}

<style>
  .colonnes {
    display: flex;
    gap: 22px;
    align-items: flex-start;
  }

  .principale {
    flex: 1.25;
    padding: 16px 18px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  h2 {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 17px;
    margin: 0;
  }

  .flex {
    flex: 1;
  }

  .etq {
    font-size: 12px;
    font-weight: 600;
    padding: 3px 8px;
    border-radius: 999px;
  }

  .etq.ambre {
    background: var(--alerte-fond);
    color: var(--alerte-encre);
  }

  .etq.ok {
    background: var(--accent-doux);
    color: var(--accent-sombre);
  }

  .etapes {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    font-size: 14px;
  }

  .etapes li {
    display: flex;
    gap: 12px;
  }

  .n {
    flex: none;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: var(--accent-doux);
    color: var(--accent-sombre);
    font-weight: 700;
    font-size: 13px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .deux {
    display: flex;
    gap: 12px;
  }

  label {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
    color: var(--encre-douce);
  }

  .pied {
    display: flex;
    gap: 10px;
  }

  .cote {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .cote .carte {
    padding: 14px 16px;
    font-size: 14px;
  }

  .cote p {
    margin: 4px 0 0;
  }

  .cote ul {
    margin: 6px 0 0;
    padding-left: 18px;
    color: var(--encre-douce);
  }

  .code-copie {
    margin-top: 6px;
    font-family: ui-monospace, Menlo, monospace;
    font-size: 13px;
    background: var(--surface-douce);
    border: 1px solid var(--trait);
    border-radius: 5px;
    padding: 4px 4px 4px 8px;
    display: flex;
    align-items: center;
    gap: 8px;
    word-break: break-all;
  }

  .code-copie span {
    flex: 1;
  }

  @media (max-width: 900px) {
    .colonnes,
    .deux {
      flex-direction: column;
      align-items: stretch;
    }
  }
</style>
