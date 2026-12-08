<script lang="ts">
  import { ApiError } from '../../lib/api';
  import Icone from '../../lib/Icone.svelte';
  import { api } from '../../lib/session.svelte';
  import type { CompteAgenda } from './donnees';
  import Logo from './Logo.svelte';

  /**
   * Lier un agenda : Google (connexion chez Google, avec ou sans adresse
   * publique) ou CalDAV (adresse, identifiant, mot de passe d'application).
   * `reprendre` : reconnecter un compte en pause, sans tout refaire.
   */
  let {
    onFermer,
    onLie,
    reprendre = null,
  }: { onFermer: () => void; onLie: (c: CompteAgenda) => void; reprendre?: CompteAgenda | null } = $props();

  /* svelte-ignore state_referenced_locally */
  const compteAReprendre = reprendre;
  type Etape = 'choix' | 'caldav' | 'coller' | 'motdepasse';
  let etape = $state<Etape>(compteAReprendre ? (compteAReprendre.provider === 'GOOGLE' ? 'choix' : 'motdepasse') : 'choix');
  let choix = $state<'GOOGLE' | 'CALDAV'>('GOOGLE');
  let google = $state<{ configured: boolean; mode: 'web' | 'coller' } | null>(null);
  let erreur = $state<string | null>(null);
  let envoi = $state(false);

  const SERVICES = [
    { nom: 'Nextcloud', adresse: '', aide: 'L’adresse de votre Nextcloud suffit : le serveur trouve les agendas tout seul.', mdp: 'Dans Nextcloud : Paramètres › Sécurité › « Créer un mot de passe d’application ».' },
    { nom: 'iCloud', adresse: 'https://caldav.icloud.com', aide: 'L’identifiant est l’adresse de votre compte Apple.', mdp: 'Sur appleid.apple.com : Connexion et sécurité › Mots de passe pour app.' },
    { nom: 'Fastmail', adresse: 'https://caldav.fastmail.com', aide: 'L’identifiant est votre adresse Fastmail.', mdp: 'Dans Fastmail : Réglages › Confidentialité et sécurité › Intégrations › Nouveau mot de passe d’app, accès CalDAV.' },
    { nom: 'Autre', adresse: '', aide: 'L’adresse du serveur, ou celle d’un agenda : Baïkal, Radicale, SOGo…', mdp: 'Si votre service en propose, prenez un mot de passe d’application.' },
  ];
  let service = $state(0);
  let serveur = $state('');
  let identifiant = $state('');
  let motDePasse = $state('');
  let collee = $state('');
  let urlGoogle = $state<string | null>(null);

  const colleeReconnue = $derived(/[?&]state=[^&]+/.test(collee) && /[?&]code=[^&]+/.test(collee));

  $effect(() => {
    void api<{ configured: boolean; mode: 'web' | 'coller' }>('/users/me/calendars/google')
      .then((g) => (google = g))
      .catch(() => (google = { configured: false, mode: 'coller' }));
  });

  function message(e: unknown): string {
    return e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
  }

  async function continuerGoogle() {
    envoi = true;
    erreur = null;
    try {
      const r = await api<{ url: string; mode: 'web' | 'coller' }>('/users/me/calendars/google/start', {
        method: 'POST',
        body: JSON.stringify(compteAReprendre ? { accountId: compteAReprendre.id } : {}),
      });
      if (r.mode === 'web') {
        // Google revient sur ce serveur, qui ramène sur ses réglages.
        window.location.assign(r.url);
        return;
      }
      urlGoogle = r.url;
      window.open(r.url, '_blank', 'noopener');
      etape = 'coller';
    } catch (e) {
      erreur = message(e);
    } finally {
      envoi = false;
    }
  }

  async function finirGoogle(e: SubmitEvent) {
    e.preventDefault();
    envoi = true;
    erreur = null;
    try {
      onLie(await api<CompteAgenda>('/users/me/calendars/google/finish', { method: 'POST', body: JSON.stringify({ url: collee.trim() }) }));
    } catch (err) {
      erreur = message(err);
    } finally {
      envoi = false;
    }
  }

  async function lierCalDav(e: SubmitEvent) {
    e.preventDefault();
    envoi = true;
    erreur = null;
    try {
      const s = SERVICES[service];
      onLie(
        await api<CompteAgenda>('/users/me/calendars/caldav', {
          method: 'POST',
          body: JSON.stringify({
            server: serveur.trim(),
            username: identifiant.trim(),
            password: motDePasse,
            ...(s.nom !== 'Autre' ? { displayName: s.nom } : {}),
          }),
        }),
      );
    } catch (err) {
      erreur = message(err);
    } finally {
      envoi = false;
    }
  }

  async function nouveauMotDePasse(e: SubmitEvent) {
    e.preventDefault();
    if (!compteAReprendre) return;
    envoi = true;
    erreur = null;
    try {
      onLie(await api<CompteAgenda>(`/users/me/calendars/${compteAReprendre.id}/password`, { method: 'PUT', body: JSON.stringify({ password: motDePasse }) }));
    } catch (err) {
      erreur = message(err);
    } finally {
      envoi = false;
    }
  }

  function choisirService(i: number) {
    service = i;
    serveur = SERVICES[i].adresse;
  }
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onFermer()} />

<button class="voile" aria-label="Fermer" onclick={onFermer}></button>
<div class="dialogue" role="dialog" aria-modal="true" aria-labelledby="titre-lier">
  {#if etape === 'choix'}
    <h2 id="titre-lier">{compteAReprendre ? 'Reconnecter Google' : 'Lier un agenda'}</h2>
    <p class="muet intro">
      {compteAReprendre ? 'Google a coupé l’accès : reconnectez-vous, les réglages restent tels quels.' : 'Il reste à vous : le foyer n’en voit que ce que vous choisissez à l’étape suivante.'}
    </p>
    {#if !compteAReprendre}
      <label class="choix" class:actif={choix === 'GOOGLE'}>
        <input type="radio" bind:group={choix} value="GOOGLE" />
        <Logo provider="GOOGLE" />
        <span><b>Google Agenda</b><span class="muet">Vous vous connectez chez Google ; MyHousehold ne voit jamais votre mot de passe.</span></span>
      </label>
      <label class="choix" class:actif={choix === 'CALDAV'}>
        <input type="radio" bind:group={choix} value="CALDAV" />
        <Logo provider="CALDAV" />
        <span><b>CalDAV</b><span class="muet">Nextcloud, iCloud, Fastmail, Baïkal, Radicale… avec un mot de passe d’application.</span></span>
      </label>
      <p class="muet note">Outlook et Microsoft 365 ne parlent pas CalDAV : ils ne peuvent pas encore être liés.</p>
    {/if}
    {#if choix === 'GOOGLE' && google && !google.configured}
      <div class="encadre alerte">Google n’est pas encore configuré sur ce serveur. Une personne qui administre le serveur le fait une fois, dans Administration › Agendas.</div>
    {/if}
    {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
    <div class="pied">
      <button onclick={onFermer}>Annuler</button>
      {#if choix === 'GOOGLE'}
        <button class="primaire" disabled={envoi || !google?.configured} onclick={continuerGoogle}><Icone nom="externe" taille={16} />Continuer chez Google</button>
      {:else}
        <button class="primaire" onclick={() => (etape = 'caldav')}>Continuer</button>
      {/if}
    </div>
  {:else if etape === 'caldav'}
    <form onsubmit={lierCalDav}>
      <h2 id="titre-lier">Lier un agenda CalDAV</h2>
      <span class="lib">Service</span>
      <div class="seg" role="radiogroup" aria-label="Service">
        {#each SERVICES as s, i (s.nom)}
          <button type="button" role="radio" aria-checked={service === i} class:actif={service === i} onclick={() => choisirService(i)}>{s.nom}</button>
        {/each}
      </div>
      <label>Adresse du serveur<input bind:value={serveur} required type="url" placeholder="https://cloud.exemple.fr" autocomplete="url" /></label>
      <p class="muet aide">{SERVICES[service].aide}</p>
      <div class="deux">
        <label>Identifiant<input bind:value={identifiant} required autocomplete="username" /></label>
        <label>Mot de passe d’application<input bind:value={motDePasse} required type="password" autocomplete="new-password" /></label>
      </div>
      <p class="muet aide">{SERVICES[service].mdp} Pas votre mot de passe habituel : celui-ci se révoque seul, sans tout changer.</p>
      <div class="encadre accent cadenas">
        <Icone nom="cadenas" taille={18} />
        <span>Chiffré sur le serveur. Personne ne peut le relire, pas même vous ni l’administrateur : pour le changer, on le saisit de nouveau.</span>
      </div>
      {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
      <div class="pied">
        <button type="button" onclick={() => (etape = 'choix')}>Retour</button>
        <button type="submit" class="primaire" disabled={envoi || !serveur || !identifiant || !motDePasse}>{envoi ? 'Vérification…' : 'Vérifier et continuer'}</button>
      </div>
    </form>
  {:else if etape === 'motdepasse' && compteAReprendre}
    <form onsubmit={nouveauMotDePasse}>
      <h2 id="titre-lier">Saisir le mot de passe</h2>
      <p class="muet intro">{compteAReprendre.displayName} a refusé l’ancien mot de passe. Créez-en un nouveau, d’application, et saisissez-le ici : les réglages restent tels quels.</p>
      <label>Identifiant<input value={compteAReprendre.accountLabel ?? ''} disabled /></label>
      <label>Nouveau mot de passe d’application<input bind:value={motDePasse} required type="password" autocomplete="new-password" /></label>
      {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
      <div class="pied">
        <button type="button" onclick={onFermer}>Annuler</button>
        <button type="submit" class="primaire" disabled={envoi || !motDePasse}>{envoi ? 'Vérification…' : 'Vérifier et reprendre'}</button>
      </div>
    </form>
  {:else if etape === 'coller'}
    <form onsubmit={finirGoogle}>
      <h2 id="titre-lier">Connexion à Google</h2>
      <p class="muet intro">Ce serveur n’a pas d’adresse sur Internet : Google ne peut pas y revenir tout seul. Une étape de plus, une seule fois.</p>
      <ol class="etapes">
        <li>
          <span class="n">1</span>
          <div>
            <span>Connectez-vous dans l’onglet que Google vient d’ouvrir, et acceptez.</span>
            <div><button type="button" onclick={() => urlGoogle && window.open(urlGoogle, '_blank', 'noopener')}><Icone nom="externe" taille={16} />Rouvrir Google</button></div>
          </div>
        </li>
        <li>
          <span class="n">2</span>
          <div><span>Google finit sur une page qui <b>ne s’ouvre pas</b> (« localhost… ») : c’est normal. Copiez l’adresse de cette page, dans la barre du navigateur.</span></div>
        </li>
        <li>
          <span class="n">3</span>
          <div class="pleine">
            <label>Collez-la ici :<input class="code-saisi" bind:value={collee} required placeholder="http://localhost/?state=…&code=…" /></label>
            {#if colleeReconnue}<span class="reconnue"><Icone nom="coche" taille={13} />Adresse reconnue</span>{/if}
          </div>
        </li>
      </ol>
      {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
      <div class="pied">
        <button type="button" onclick={onFermer}>Annuler</button>
        <button type="submit" class="primaire" disabled={envoi || !colleeReconnue}>Continuer</button>
      </div>
    </form>
  {/if}
</div>

<style>
  .voile {
    position: fixed;
    inset: 0;
    z-index: 20;
    border: none;
    border-radius: 0;
    background: var(--voile);
  }

  .dialogue {
    position: fixed;
    z-index: 21;
    top: 60px;
    left: 50%;
    transform: translateX(-50%);
    width: min(620px, calc(100vw - 24px));
    max-height: calc(100vh - 80px);
    overflow: auto;
    background: var(--surface);
    border-radius: 10px;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
    padding: 22px 24px;
  }

  h2 {
    margin: 0 0 4px;
    font-size: 21px;
  }

  form {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .intro {
    font-size: 14px;
    margin-bottom: 4px;
  }

  .choix {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 12px 14px;
    border: 1px solid var(--trait);
    border-radius: 8px;
    margin-top: 10px;
    cursor: pointer;
  }

  .choix.actif {
    border: 2px solid var(--accent);
    padding: 11px 13px;
    background: var(--accent-doux);
  }

  .choix > span:last-child {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .note {
    margin-top: 12px;
  }

  .encadre {
    margin-top: 12px;
  }

  .cadenas {
    display: flex;
    gap: 10px;
    align-items: flex-start;
  }

  .cadenas :global(svg) {
    flex: none;
  }

  .lib,
  label {
    font-size: 13px;
    font-weight: 600;
    color: var(--encre-douce);
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .aide {
    font-size: 13px;
    margin-top: -4px;
  }

  .deux {
    display: flex;
    gap: 12px;
  }

  .deux label {
    flex: 1;
  }

  .seg {
    display: inline-flex;
    align-self: flex-start;
    border: 1px solid var(--trait-net);
    border-radius: 6px;
    overflow: hidden;
  }

  .seg button {
    border: none;
    border-right: 1px solid var(--trait-net);
    border-radius: 0;
    min-height: 34px;
    padding: 0 14px;
    background: var(--surface);
  }

  .seg button:last-child {
    border-right: none;
  }

  .seg button.actif {
    background: var(--accent-doux);
    color: var(--accent-sombre);
    font-weight: 600;
  }

  .etapes {
    list-style: none;
    padding: 0;
    margin: 8px 0 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
    font-size: 14px;
  }

  .etapes li {
    display: flex;
    gap: 12px;
  }

  .etapes li > div {
    display: flex;
    flex-direction: column;
    gap: 6px;
    align-items: flex-start;
  }

  .etapes .pleine {
    flex: 1;
    align-items: stretch;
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

  .code-saisi {
    font-family: ui-monospace, Menlo, monospace;
    font-size: 13px;
  }

  .reconnue {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: var(--accent-sombre);
    font-size: 13px;
  }

  .pied {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 18px;
  }

  .etapes button,
  .pied button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  @media (max-width: 600px) {
    .dialogue {
      top: 12px;
      padding: 18px;
    }

    .deux {
      flex-direction: column;
    }
  }

  .choix input {
    width: 18px;
    height: 18px;
    min-height: 0;
    padding: 0;
    margin: 2px 0 0;
    flex: none;
  }

  .choix > span:last-child {
    flex: 1;
  }
</style>
