<script lang="ts">
  import { ApiError } from '../../lib/api';
  import { barre } from '../../lib/barre.svelte';
  import Icone from '../../lib/Icone.svelte';
  import { aller } from '../../lib/route.svelte';
  import { api, aLeDroit } from '../../lib/session.svelte';
  import { type CompteAgenda, type Essai, nomCourt, type Reglages, reglagesDe, sousTitre } from './donnees';
  import Logo from './Logo.svelte';

  /**
   * Choisir ce qui se partage, dans chaque sens ; puis l'essai à blanc,
   * qui montre ce que fera la synchronisation avant que rien ne s'écrive.
   */
  let { id, onReprendre }: { id: string; onReprendre: (c: CompteAgenda) => void } = $props();

  let compte = $state<CompteAgenda | null>(null);
  let r = $state<Reglages | null>(null);
  let erreur = $state<string | null>(null);
  let essai = $state<Essai | null>(null);
  let envoi = $state(false);
  let retrait = $state<{ distant: boolean } | null>(null);

  async function charger() {
    try {
      compte = await api<CompteAgenda>(`/users/me/calendars/${id}`);
      r = reglagesDe(compte);
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
    }
  }

  $effect(() => {
    void charger();
  });

  $effect(() => {
    if (!compte) return;
    barre.titre = titre;
    return () => {
      barre.titre = null;
    };
  });

  function basculer(agendaId: string) {
    if (!r) return;
    r.selected = r.selected.includes(agendaId) ? r.selected.filter((x) => x !== agendaId) : [...r.selected, agendaId];
  }

  async function voir() {
    if (!r) return;
    envoi = true;
    erreur = null;
    try {
      essai = await api<Essai>(`/users/me/calendars/${id}/trial`, { method: 'POST', body: JSON.stringify(r) });
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
    } finally {
      envoi = false;
    }
  }

  async function activer() {
    if (!r) return;
    envoi = true;
    erreur = null;
    try {
      await api<CompteAgenda>(`/users/me/calendars/${id}/settings`, { method: 'PUT', body: JSON.stringify(r) });
      aller('/agendas');
    } catch (e) {
      essai = null;
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
    } finally {
      envoi = false;
    }
  }

  async function retirer() {
    if (!retrait) return;
    envoi = true;
    try {
      await api(`/users/me/calendars/${id}${retrait.distant ? '?removeRemote=true' : ''}`, { method: 'DELETE' });
      aller('/agendas');
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
      envoi = false;
    }
  }

  function jourCourt(iso: string): string {
    return new Date(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' });
  }

  const nom = $derived(compte ? nomCourt(compte) : '');
  const peutCreer = aLeDroit('MANAGE_APPOINTMENTS');
</script>

{#snippet titre()}
  {#if compte}
    <span class="titre">
      <Logo provider={compte.provider} />
      {compte.displayName}
      <span class="sous">{sousTitre(compte)}</span>
    </span>
  {/if}
{/snippet}

<a
  class="fil"
  href="/agendas"
  onclick={(e) => {
    e.preventDefault();
    aller('/agendas');
  }}><Icone nom="replier" taille={16} />Mes agendas</a
>

{#if erreur}<div class="encadre alerte">{erreur}</div>{/if}

{#if compte && r}
  {#if !compte.isActive}
    <div class="encadre alerte bloc">
      <span>{compte.lastError ?? 'La synchronisation est en pause.'}</span>
      <button class="primaire" onclick={() => compte && onReprendre(compte)}>{compte.provider === 'GOOGLE' ? 'Se reconnecter' : 'Saisir le mot de passe'}</button>
    </div>
  {/if}

  <div class="cartes">
    <section class="carte">
      <h2><Icone nom="bas" taille={18} />Vers le foyer</h2>
      <p class="muet">Le foyer voit quand vous êtes pris. Ces événements y sont en lecture seule.</p>
      {#each compte.calendars as a (a.id)}
        <label class="case">
          <input type="checkbox" checked={r.selected.includes(a.id)} onchange={() => basculer(a.id)} />
          <span class="pastille" style="background: {a.color ?? 'var(--gris)'}"></span>{a.name}
        </label>
      {/each}

      <span class="lib">Ce que le foyer en voit</span>
      <label class="choix" class:actif={r.busyOnly}>
        <input type="radio" bind:group={r.busyOnly} value={true} />
        <span><b>Seulement mes créneaux</b><span class="muet">« Indisponible », de 14 h à 15 h. Ni titre, ni lieu.</span></span>
      </label>
      <label class="choix" class:actif={!r.busyOnly}>
        <input type="radio" bind:group={r.busyOnly} value={false} />
        <span><b>Le titre et le lieu</b><span class="muet">Sauf les événements marqués privés dans {nom} : ceux-là restent « Indisponible ».</span></span>
      </label>

      <span class="lib">Qui les voit</span>
      <div class="seg" role="radiogroup" aria-label="Qui voit ces créneaux">
        <button type="button" role="radio" aria-checked={r.defaultVisibility === 'HOUSEHOLD'} class:actif={r.defaultVisibility === 'HOUSEHOLD'} onclick={() => r && (r.defaultVisibility = 'HOUSEHOLD')}>Tout le foyer</button>
        <button type="button" role="radio" aria-checked={r.defaultVisibility === 'PRIVATE'} class:actif={r.defaultVisibility === 'PRIVATE'} onclick={() => r && (r.defaultVisibility = 'PRIVATE')}>Moi seulement</button>
      </div>
    </section>

    <section class="carte">
      <h2>
        <Icone nom="echange" taille={18} /><span class="flex">Avec le foyer, dans les deux sens</span>
        <label class="inter" title={r.pushEnabled ? 'Couper' : 'Activer'}>
          <input type="checkbox" bind:checked={r.pushEnabled} aria-label="Avec le foyer, dans les deux sens" />
          <span></span>
        </label>
      </h2>
      <p class="muet">
        MyHousehold crée dans votre compte un agenda à lui, « {compte.pushCalendarName ?? compte.householdName} ». Ce que vous y ajoutez, changez ou supprimez revient au foyer. Il ne touche à aucun autre agenda.
      </p>
      <fieldset disabled={!r.pushEnabled}>
        <span class="lib">Les rendez-vous du foyer qui y vont</span>
        <label class="choix" class:actif={r.pushScope === 'PARTICIPATING'}>
          <input type="radio" bind:group={r.pushScope} value="PARTICIPATING" />
          <span><b>Ceux où je participe</b><span class="muet">{compte.scopeCounts?.PARTICIPATING ?? '…'} rendez-vous à venir</span></span>
        </label>
        <label class="choix" class:actif={r.pushScope === 'ALL'}>
          <input type="radio" bind:group={r.pushScope} value="ALL" />
          <span><b>Tous ceux du foyer</b><span class="muet">{compte.scopeCounts?.ALL ?? '…'} rendez-vous à venir</span></span>
        </label>

        <span class="lib">Ce que j’y ajoute est</span>
        <div class="seg" role="radiogroup" aria-label="Ce que j’y ajoute est">
          <button type="button" role="radio" aria-checked={r.pushVisibility === 'HOUSEHOLD'} class:actif={r.pushVisibility === 'HOUSEHOLD'} onclick={() => r && (r.pushVisibility = 'HOUSEHOLD')}>Visible par le foyer</button>
          <button type="button" role="radio" aria-checked={r.pushVisibility === 'PRIVATE'} class:actif={r.pushVisibility === 'PRIVATE'} onclick={() => r && (r.pushVisibility = 'PRIVATE')}>Privé</button>
        </div>
      </fieldset>
      <p class="muet petit">
        Une fois d’une série, un rendez-vous importé, ou un changement que votre statut ne permet pas : {nom} est remis comme avant, et c’est noté dans « Derniers échanges ».
        {#if !peutCreer}Votre statut ne permet pas de créer ou changer des rendez-vous : l’agenda reçoit ceux du foyer, sans rien renvoyer.{/if}
      </p>
    </section>
  </div>

  <div class="pied">
    {#if retrait}
      <div class="retrait">
        <b>Retirer {compte.displayName} ?</b>
        <span class="muet">Ses créneaux quittent le foyer. Rien n’est effacé de {nom}.</span>
        {#if compte.pushCalendarName}
          <label class="case"><input type="checkbox" bind:checked={retrait.distant} />Supprimer aussi l’agenda « {compte.pushCalendarName} » de {nom}</label>
        {/if}
        <div class="ligne">
          <button onclick={() => (retrait = null)}>Annuler</button>
          <button class="danger-plein" disabled={envoi} onclick={retirer}>Retirer</button>
        </div>
      </div>
    {:else}
      <button class="lien-danger" onclick={() => (retrait = { distant: false })}>Retirer cet agenda</button>
    {/if}
    <span class="espace"></span>
    <button onclick={() => aller('/agendas')}>Annuler</button>
    <button class="primaire" disabled={envoi || !compte.isActive} onclick={voir}>{envoi && !essai ? 'Lecture…' : 'Voir ce qui va se passer'}</button>
  </div>
{:else if !erreur}
  <p class="muet">Chargement…</p>
{/if}

<svelte:window onkeydown={(e) => e.key === 'Escape' && (essai = null)} />

{#if essai && compte}
  <button class="voile" aria-label="Fermer" onclick={() => (essai = null)}></button>
  <div class="dialogue" role="dialog" aria-modal="true" aria-labelledby="titre-essai">
    <h2 id="titre-essai">Ce qui va se passer</h2>
    <p class="muet">Un essai à blanc : rien n’a encore été écrit, ni ici ni chez {essai.provider}. C’est ce que fera la {compte.activatedAt ? 'prochaine' : 'première'} synchronisation.</p>
    <div class="bilan">
      <div class="t"><Icone nom="bas" taille={18} />Vers le foyer : {essai.import.total} événement{essai.import.total > 1 ? 's' : ''}{essai.import.busyOnly ? ', en « Indisponible »' : ''}</div>
      <ul>
        {#if essai.import.calendars.length > 0}
          <li>{essai.import.calendars.map((x) => `${x.name} : ${x.count}`).join(' · ')}, sur les {essai.days} jours à venir</li>
        {:else}
          <li>Aucun agenda partagé avec le foyer</li>
        {/if}
        <li>Rien n’est modifié dans {essai.provider}</li>
      </ul>
    </div>
    {#if essai.push}
      <div class="bilan">
        <div class="t"><Icone nom="echange" taille={18} />Dans {essai.provider} : {essai.push.create ? `un nouvel agenda « ${essai.push.calendarName} »` : `l’agenda « ${essai.push.calendarName} »`}</div>
        <ul>
          <li>
            {essai.push.count} rendez-vous du foyer copiés{essai.push.examples.length > 0 ? ' : ' : ''}{essai.push.examples.map((x) => `${x.title} (${jourCourt(x.startAt)})`).join(', ')}{essai.push.count > essai.push.examples.length ? '…' : ''}
          </li>
          {#if essai.push.untouched.length > 0}<li>Aucun autre agenda touché : {essai.push.untouched.join(', ')} restent tels quels</li>{/if}
        </ul>
      </div>
    {/if}
    <div class="pied-dialogue">
      <button onclick={() => (essai = null)}>Retour</button>
      <button class="primaire" disabled={envoi} onclick={activer}>{envoi ? 'Synchronisation…' : compte.activatedAt ? 'Enregistrer' : 'Activer la synchronisation'}</button>
    </div>
  </div>
{/if}

<style>
  .titre {
    display: inline-flex;
    align-items: center;
    gap: 10px;
  }

  .sous {
    font-size: 15px;
    font-weight: 400;
    color: var(--gris);
  }

  .fil {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--gris);
    font-size: 14px;
    margin-bottom: 10px;
    text-decoration: none;
  }

  .bloc {
    display: flex;
    align-items: center;
    gap: 12px;
    justify-content: space-between;
    margin-bottom: 14px;
  }

  .cartes {
    display: flex;
    gap: 22px;
    align-items: flex-start;
  }

  .cartes > section {
    flex: 1;
    min-width: 0;
    padding: 16px 18px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  h2 {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 16px;
    margin: 0;
  }

  .flex {
    flex: 1;
  }

  fieldset {
    border: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  fieldset:disabled {
    opacity: 0.5;
  }

  .lib {
    font-size: 13px;
    font-weight: 600;
    color: var(--encre-douce);
    margin-top: 10px;
  }

  .case {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 5px 0;
    font-size: 14px;
  }

  .pastille {
    width: 12px;
    height: 12px;
    border-radius: 3px;
    flex: none;
  }

  .choix {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 10px 12px;
    border: 1px solid var(--trait);
    border-radius: 8px;
    cursor: pointer;
  }

  .choix.actif {
    border: 2px solid var(--accent);
    padding: 9px 11px;
    background: var(--accent-doux);
  }

  .choix > span {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 14px;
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

  .inter {
    position: relative;
    width: 40px;
    height: 24px;
    flex: none;
    cursor: pointer;
  }

  .inter input {
    position: absolute;
    opacity: 0;
    inset: 0;
    margin: 0;
    min-height: 0;
    width: 100%;
    height: 100%;
    padding: 0;
    cursor: pointer;
  }

  .inter span {
    position: absolute;
    inset: 0;
    border-radius: 12px;
    background: var(--trait-net);
    pointer-events: none;
  }

  .inter span::after {
    content: '';
    position: absolute;
    top: 3px;
    left: 3px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #fff;
    transition: left 0.15s;
  }

  .inter input:checked + span {
    background: var(--accent);
  }

  .inter input:checked + span::after {
    left: 19px;
  }

  .inter input:focus-visible + span {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .petit {
    font-size: 13px;
    margin-top: 8px;
  }

  .pied {
    display: flex;
    align-items: flex-end;
    gap: 10px;
    margin-top: 16px;
  }

  .espace {
    flex: 1;
  }

  .lien-danger {
    border: none;
    background: none;
    color: var(--rouge);
    padding: 0;
  }

  .retrait {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 12px 14px;
    border: 1px solid var(--rouge-trait);
    background: var(--rouge-doux);
    border-radius: 8px;
    max-width: 460px;
    font-size: 14px;
  }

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
    width: min(660px, calc(100vw - 24px));
    max-height: calc(100vh - 80px);
    overflow: auto;
    background: var(--surface);
    border-radius: 10px;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
    padding: 22px 24px;
  }

  .dialogue h2 {
    font-size: 21px;
    margin-bottom: 4px;
  }

  .bilan {
    border: 1px solid var(--trait);
    border-radius: 8px;
    padding: 12px 14px;
    margin-top: 12px;
  }

  .bilan .t {
    display: flex;
    align-items: center;
    gap: 10px;
    font-weight: 600;
  }

  .bilan ul {
    margin: 6px 0 0;
    padding-left: 20px;
    font-size: 14px;
    color: var(--encre-douce);
  }

  .bilan li {
    margin: 2px 0;
  }

  .pied-dialogue {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 18px;
  }

  @media (max-width: 860px) {
    .cartes {
      flex-direction: column;
      align-items: stretch;
    }

    .pied {
      flex-wrap: wrap;
    }
  }

  .case input,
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
