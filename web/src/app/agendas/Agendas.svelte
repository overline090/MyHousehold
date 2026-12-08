<script lang="ts">
  import { ApiError } from '../../lib/api';
  import { barre } from '../../lib/barre.svelte';
  import Icone from '../../lib/Icone.svelte';
  import { aller, route } from '../../lib/route.svelte';
  import { api } from '../../lib/session.svelte';
  import { chargerAlertes } from './alertes.svelte';
  import { type CompteAgenda, iconeDuJournal, ilYA, moment, nomCourt, sousTitre } from './donnees';
  import Lier from './Lier.svelte';
  import Logo from './Logo.svelte';
  import ReglagesAgenda from './ReglagesAgenda.svelte';

  /**
   * Mes agendas : ce qui est lié, dans quel sens, où en est chaque
   * compte, et les derniers échanges. Les réglages d'un compte ont leur
   * page, /agendas/<id>.
   */
  let comptes = $state<CompteAgenda[] | null>(null);
  let erreur = $state<string | null>(new URLSearchParams(window.location.search).get('erreur'));
  let lier = $state<{ reprendre: CompteAgenda | null } | null>(null);
  let enCours = $state<string | null>(null);

  const idOuvert = $derived(/^\/agendas\/([0-9a-f-]{36})/.exec(route.chemin)?.[1] ?? null);

  async function charger() {
    try {
      comptes = await api<CompteAgenda[]>('/users/me/calendars');
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
    }
  }

  $effect(() => {
    if (idOuvert) return;
    void barre.rafraichir;
    void charger();
  });

  $effect(() => {
    if (idOuvert) return;
    barre.ajouter = { libelle: 'Lier un agenda', faire: () => (lier = { reprendre: null }) };
    return () => {
      barre.ajouter = null;
    };
  });

  // Revenu de chez Google avec une erreur : on la montre une fois, puis l'adresse redevient propre.
  $effect(() => {
    if (window.location.search) window.history.replaceState({}, '', window.location.pathname);
  });

  async function synchroniser(c: CompteAgenda) {
    enCours = c.id;
    try {
      const frais = await api<CompteAgenda>(`/users/me/calendars/${c.id}/sync`, { method: 'POST' });
      comptes = (comptes ?? []).map((x) => (x.id === c.id ? frais : x));
      void chargerAlertes(true);
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
    } finally {
      enCours = null;
    }
  }

  function lie(c: CompteAgenda) {
    lier = null;
    // Un compte neuf se règle d'abord ; un compte repris revient à la liste.
    if (!c.activatedAt) aller(`/agendas/${c.id}`);
    else void charger();
  }

  const journal = $derived(
    (comptes ?? [])
      .flatMap((c) => c.journal)
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 12),
  );

  function etat(c: CompteAgenda): { texte: string; ambre: boolean } {
    if (!c.isActive) return { texte: c.lastErrorAt ? `En pause depuis ${depuis(c.lastErrorAt)}` : 'En pause', ambre: true };
    if (!c.activatedAt) return { texte: 'À régler', ambre: true };
    if (c.lastError) return { texte: `Nouvel essai bientôt · ${c.lastError}`, ambre: true };
    if (c.lastSyncAt) return { texte: `À jour · ${ilYA(c.lastSyncAt)}`, ambre: false };
    return { texte: 'Première synchronisation…', ambre: false };
  }

  function depuis(iso: string): string {
    const d = new Date(iso);
    if (d.toDateString() === new Date().toDateString()) return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    return `le ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;
  }

  function choisis(c: CompteAgenda) {
    return c.calendars.filter((x) => x.selected);
  }

  const telephoneAussi = $derived((comptes ?? []).some((c) => c.pushEnabled));
</script>

{#if idOuvert}
  {#key idOuvert}
    <ReglagesAgenda id={idOuvert} onReprendre={(c) => (lier = { reprendre: c })} />
  {/key}
{:else}
  <p class="muet intro">
    Vos agendas restent les vôtres : vous choisissez ce que le foyer en voit, et vous les retirez quand vous voulez. Le serveur les synchronise toutes les 15 minutes.
  </p>
  {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}

  <div class="deux-colonnes">
    <div class="comptes">
      {#each comptes ?? [] as c (c.id)}
        {@const e = etat(c)}
        <section class="carte compte" class:pause={!c.isActive} aria-label={c.displayName}>
          <div class="h">
            <Logo provider={c.provider} />
            <div class="nom">
              <b>{c.displayName}</b>
              <span class="muet">{sousTitre(c)}</span>
            </div>
            <span class="point" class:ambre={e.ambre}></span>
            <span class="muet etat">{e.texte}</span>
            {#if !c.isActive}
              <button class="primaire" onclick={() => (lier = { reprendre: c })}>{c.provider === 'GOOGLE' ? 'Se reconnecter' : 'Saisir le mot de passe'}</button>
            {:else}
              {#if c.activatedAt}
                <button class="carre" title="Synchroniser maintenant" aria-label="Synchroniser maintenant" disabled={enCours === c.id} onclick={() => synchroniser(c)}>
                  <span class:tourne={enCours === c.id}><Icone nom="tourner" taille={17} /></span>
                </button>
              {/if}
              <button class:primaire={!c.activatedAt} onclick={() => aller(`/agendas/${c.id}`)}>{c.activatedAt ? 'Réglages' : 'Régler et activer'}</button>
            {/if}
          </div>
          {#if !c.isActive}
            <div class="encadre alerte attention">
              <Icone nom="attention" taille={18} />
              <span>
                {c.provider === 'GOOGLE' ? 'Google a coupé l’accès : il a sans doute été retiré dans votre compte Google.' : `${c.displayName} refuse le mot de passe : il a sans doute été changé ou révoqué.`}
                La synchronisation attend ; les rendez-vous déjà importés restent affichés.
              </span>
            </div>
          {:else if c.activatedAt}
            <div class="sens">
              <div>
                <div class="t"><Icone nom="bas" taille={16} />Vers le foyer</div>
                {#if choisis(c).length === 0}
                  <span class="muet">Aucun agenda partagé.</span>
                {:else}
                  <span>
                    {#each choisis(c) as a, i (a.id)}{#if i > 0}{' · '}{/if}<span class="pastille" style="background: {a.color ?? 'var(--gris)'}"></span> {a.name}{/each}
                  </span>
                  <span class="muet petit">
                    {c.busyOnly ? 'Le foyer voit « Indisponible », sans titre ni lieu' : 'Le foyer voit le titre et le lieu'} · {c.importedCount} événement{c.importedCount > 1 ? 's' : ''}
                  </span>
                {/if}
              </div>
              <div>
                <div class="t"><Icone nom="echange" taille={16} />Avec le foyer, dans les deux sens</div>
                {#if c.pushEnabled}
                  <span><span class="pastille" style="background: var(--accent)"></span> Agenda « {c.pushCalendarName ?? c.householdName} » dans {nomCourt(c)}</span>
                  <span class="muet petit">
                    {c.pushScope === 'ALL' ? 'Tous les rendez-vous du foyer' : 'Les rendez-vous où je participe'} · {c.pushedCount} rendez-vous
                  </span>
                {:else}
                  <span class="muet">Coupé.</span>
                {/if}
              </div>
            </div>
          {/if}
        </section>
      {:else}
        {#if comptes}
          <section class="carte vide">
            <b>Aucun agenda lié.</b>
            <p class="muet">Liez votre agenda Google ou CalDAV : le foyer voit quand vous êtes pris, et les rendez-vous du foyer arrivent dans votre agenda.</p>
            <button class="primaire" onclick={() => (lier = { reprendre: null })}>Lier un agenda</button>
          </section>
        {:else}
          <p class="muet">Chargement…</p>
        {/if}
      {/each}
      {#if telephoneAussi}
        <p class="muet petit">
          Vous avez aussi lié l’agenda de votre téléphone dans l’app ? Le foyer y apparaîtrait deux fois (une fois par l’app, une fois par {nomCourt((comptes ?? []).find((c) => c.pushEnabled)!)}) : gardez l’un des deux.
        </p>
      {/if}
    </div>

    {#if journal.length > 0}
      <aside class="journal-col">
        <h2 class="section">Derniers échanges</h2>
        <div class="carte journal">
          {#each journal as e, i (i)}
            {@const ic = iconeDuJournal(e.kind)}
            <div class="e">
              <span class="i" class:att={ic.attention}><Icone nom={ic.nom} taille={14} /></span>
              <div><div>{e.text}</div><div class="muet petit">{moment(e.at)}</div></div>
            </div>
          {/each}
        </div>
      </aside>
    {/if}
  </div>
{/if}

{#if lier}
  <Lier reprendre={lier.reprendre} onFermer={() => (lier = null)} onLie={lie} />
{/if}

<style>
  .intro {
    font-size: 14px;
    max-width: 820px;
    margin: 0 0 14px;
  }

  .deux-colonnes {
    display: flex;
    gap: 22px;
    align-items: flex-start;
  }

  .comptes {
    flex: 1;
    min-width: 0;
  }

  .compte {
    padding: 16px 18px;
    margin-bottom: 14px;
  }

  .compte.pause {
    border-color: var(--alerte);
  }

  .h {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .nom {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  .nom b {
    font-size: 16px;
  }

  .etat {
    margin-right: 8px;
    font-size: 14px;
  }

  .point {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: #16a34a;
    box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.15);
    flex: none;
  }

  .point.ambre {
    background: var(--alerte);
    box-shadow: 0 0 0 3px rgba(180, 83, 9, 0.15);
  }

  .carre {
    width: 38px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .tourne {
    display: inline-flex;
    animation: tourne 1s linear infinite;
  }

  @keyframes tourne {
    to {
      transform: rotate(360deg);
    }
  }

  .attention {
    display: flex;
    gap: 10px;
    margin-top: 12px;
  }

  .attention :global(svg) {
    flex: none;
  }

  .sens {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
    margin-top: 14px;
  }

  .sens > div {
    border: 1px solid var(--trait);
    border-radius: 6px;
    padding: 10px 12px;
    background: var(--surface-douce);
    font-size: 14px;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .t {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 600;
    margin-bottom: 2px;
  }

  .pastille {
    width: 12px;
    height: 12px;
    border-radius: 3px;
    display: inline-block;
    vertical-align: -1px;
  }

  .petit {
    font-size: 13px;
  }

  .vide {
    padding: 22px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: flex-start;
  }

  .journal-col {
    width: 340px;
    flex: none;
  }

  .section {
    font-size: 12px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--gris);
    margin: 0 0 8px;
  }

  .journal {
    padding: 4px 14px;
  }

  .e {
    display: flex;
    gap: 10px;
    padding: 9px 0;
    border-bottom: 1px solid var(--trait);
    font-size: 14px;
  }

  .e:last-child {
    border-bottom: none;
  }

  .i {
    flex: none;
    width: 24px;
    height: 24px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--surface-douce);
    color: var(--encre-douce);
  }

  .i.att {
    background: var(--alerte-fond);
    color: var(--alerte);
  }

  @media (max-width: 1000px) {
    .deux-colonnes {
      flex-direction: column;
      align-items: stretch;
    }

    .journal-col {
      width: auto;
    }
  }

  @media (max-width: 640px) {
    .sens {
      grid-template-columns: 1fr;
    }

    .h {
      flex-wrap: wrap;
    }

    /* Le nom prend sa ligne ; l'état et les boutons passent dessous. */
    .nom {
      flex: 1 1 calc(100% - 64px);
    }

    .etat {
      flex: 1;
    }
  }
</style>
