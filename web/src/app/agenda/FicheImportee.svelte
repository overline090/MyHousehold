<script lang="ts">
  import { ApiError } from '../../lib/api';
  import Icone from '../../lib/Icone.svelte';
  import { api, session } from '../../lib/session.svelte';
  import { jourDans } from '../accueil/donnees';
  import { heureLocale, jourEnClair } from './calendrier';

  /**
   * Un rendez-vous venu d'un agenda externe (Google, CalDAV, adresse iCal),
   * en détail et en lecture seule : il se modifie dans son agenda d'origine,
   * sans quoi la prochaine synchronisation effacerait le changement.
   */
  let { id, onFermer }: { id: string; onFermer: () => void } = $props();

  interface Importe {
    id: string;
    title: string;
    description: string | null;
    location: string | null;
    startAt: string;
    endAt: string;
    isAllDay: boolean;
    rrule: string | null;
    visibility: 'HOUSEHOLD' | 'PRIVATE';
    updatedAt: string;
    attendees: { id: string; firstName: string; lastName: string; response: string }[];
    calendar: {
      provider: 'GOOGLE' | 'CALDAV' | 'ICS_URL';
      name: string;
      accountLabel: string | null;
      lastSyncAt: string | null;
      owner: { id: string; firstName: string };
      /** La page de l'événement chez le fournisseur : seulement pour le propriétaire du compte. */
      eventUrl?: string | null;
    } | null;
  }

  const FOURNISSEURS = { GOOGLE: 'Google Agenda', CALDAV: 'CalDAV', ICS_URL: 'Adresse iCal' } as const;
  const REPONSES: Record<string, string> = { ACCEPTED: 'oui', DECLINED: 'non', TENTATIVE: 'peut-être' };

  const fuseau = $derived(session.foyer?.timezone ?? 'Europe/Paris');
  let r = $state<Importe | null>(null);
  let erreur = $state<string | null>(null);

  $effect(() => {
    void (async () => {
      try {
        r = await api<Importe>(`/appointments/${id}`);
      } catch (e) {
        erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
      }
    })();
  });

  /** « Mardi 16 décembre, 14:00 – 15:30 », sur plusieurs jours, ou toute la journée. */
  const quand = $derived.by(() => {
    if (!r) return '';
    const debut = jourDans(fuseau, new Date(r.startAt));
    // Une journée entière finit à minuit le lendemain : le dernier jour est la veille.
    const fin = jourDans(fuseau, new Date(new Date(r.endAt).getTime() - (r.isAllDay ? 1 : 0)));
    const majuscule = (t: string) => t.replace(/^./, (c) => c.toUpperCase());
    if (r.isAllDay) {
      return debut === fin
        ? `${majuscule(jourEnClair(debut))}, toute la journée`
        : `Du ${jourEnClair(debut)} au ${jourEnClair(fin)}, toute la journée`;
    }
    const h1 = heureLocale(r.startAt, fuseau);
    const h2 = heureLocale(r.endAt, fuseau);
    return debut === fin
      ? `${majuscule(jourEnClair(debut))}, ${h1} – ${h2}`
      : `Du ${jourEnClair(debut)} à ${h1} au ${jourEnClair(fin)} à ${h2}`;
  });

  const duree = $derived.by(() => {
    if (!r || r.isAllDay) return null;
    const minutes = Math.round((Date.parse(r.endAt) - Date.parse(r.startAt)) / 60_000);
    if (minutes <= 0) return null;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return h ? `${h} h${m ? ` ${String(m).padStart(2, '0')}` : ''}` : `${m} min`;
  });

  /** La règle de répétition iCalendar, dite simplement quand elle est simple. */
  function repetitionEnClair(rrule: string): string {
    const p = Object.fromEntries(rrule.split(';').map((x) => x.split('=')));
    const n = Number(p.INTERVAL ?? 1);
    const base =
      {
        DAILY: n > 1 ? `Tous les ${n} jours` : 'Chaque jour',
        WEEKLY: n > 1 ? `Toutes les ${n} semaines` : 'Chaque semaine',
        MONTHLY: n > 1 ? `Tous les ${n} mois` : 'Chaque mois',
        YEARLY: n > 1 ? `Tous les ${n} ans` : 'Chaque année',
      }[p.FREQ as string] ?? 'Se répète';
    const jours: Record<string, string> = { MO: 'lundi', TU: 'mardi', WE: 'mercredi', TH: 'jeudi', FR: 'vendredi', SA: 'samedi', SU: 'dimanche' };
    const le = p.BYDAY ? ` (${String(p.BYDAY).split(',').map((j) => jours[j.slice(-2)] ?? j).join(', ')})` : '';
    const jusque = p.UNTIL
      ? `, jusqu’au ${jourEnClair(`${p.UNTIL.slice(0, 4)}-${p.UNTIL.slice(4, 6)}-${p.UNTIL.slice(6, 8)}`)}`
      : p.COUNT
        ? `, ${p.COUNT} fois`
        : '';
    return base + le + jusque;
  }

  /**
   * La description telle que l'agenda d'origine l'a écrite : du texte, parfois
   * un peu de HTML (Google). Jamais injectée telle quelle : on n'en garde que
   * le texte, et les liens deviennent cliquables.
   */
  const morceaux = $derived.by(() => {
    if (!r?.description) return [];
    const texte = r.description
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return texte.split(/(https?:\/\/[^\s<>"]+)/g).map((m) => ({ texte: m, lien: /^https?:\/\//.test(m) }));
  });

  function depuis(iso: string): string {
    return new Date(iso).toLocaleString('fr-FR', { timeZone: fuseau, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  }
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onFermer()} />

<button class="voile" aria-label="Fermer" onclick={onFermer}></button>
<aside class="panneau" aria-label={r?.title ?? 'Rendez-vous importé'}>
  <div class="tete-panneau">
    <h3>{r?.title ?? '…'}</h3>
    <button type="button" class="fermer" aria-label="Fermer" onclick={onFermer}><Icone nom="fermer" taille={18} /></button>
  </div>

  <div class="corps-panneau">
    {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
    {#if r}
      <div class="ligne">
        <Icone nom="agenda" taille={18} />
        <div>
          <b>{quand}</b>
          {#if duree}<span class="muet">Durée : {duree}</span>{/if}
          {#if r.rrule}<span class="muet">{repetitionEnClair(r.rrule)}</span>{/if}
        </div>
      </div>

      {#if r.location}
        <div class="ligne">
          <Icone nom="maison" taille={18} />
          <div>
            <b>{r.location}</b>
            <a href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(r.location)}`} target="_blank" rel="noopener noreferrer">
              Voir sur une carte
            </a>
          </div>
        </div>
      {/if}

      {#if r.attendees.length}
        <div class="ligne">
          <Icone nom="foyer" taille={18} />
          <div>
            <span class="muet">Avec</span>
            <span>{r.attendees.map((a) => `${a.firstName}${REPONSES[a.response] ? ` (${REPONSES[a.response]})` : ''}`).join(', ')}</span>
          </div>
        </div>
      {/if}

      {#if morceaux.length}
        <div class="champ">
          <span>Description</span>
          <p class="description">
            {#each morceaux as m, i (i)}{#if m.lien}<a href={m.texte} target="_blank" rel="noopener noreferrer">{m.texte}</a>{:else}{m.texte}{/if}{/each}
          </p>
        </div>
      {/if}

      <div class="origine">
        <Icone nom="externe" taille={16} />
        <div>
          {#if r.calendar}
            <b>{FOURNISSEURS[r.calendar.provider]} · {r.calendar.name}</b>
            <span class="muet">
              Agenda de {r.calendar.owner.firstName}{r.calendar.accountLabel ? ` (${r.calendar.accountLabel})` : ''}{r.visibility === 'PRIVATE' ? ' · privé' : ''}
            </span>
            {#if r.calendar.lastSyncAt}<span class="muet">Synchronisé le {depuis(r.calendar.lastSyncAt)}</span>{/if}
          {:else}
            <b>Importé d’un agenda externe</b>
          {/if}
          <span class="muet">Lecture seule : pour le changer, modifiez-le dans cet agenda.</span>
        </div>
      </div>
    {:else if !erreur}
      <p class="muet">Chargement…</p>
    {/if}
  </div>

  <div class="pied-panneau">
    {#if r?.calendar?.eventUrl}
      <a class="bouton" href={r.calendar.eventUrl} target="_blank" rel="noopener noreferrer">
        Ouvrir dans {FOURNISSEURS[r.calendar.provider]} ↗
      </a>
    {/if}
    <span class="espace"></span>
    <button onclick={onFermer}>Fermer</button>
  </div>
</aside>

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
    width: min(460px, 100vw);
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
    padding: 16px 20px;
    border-bottom: 1px solid var(--trait);
  }

  .tete-panneau h3 {
    flex: 1;
    font-size: 17px;
    overflow-wrap: anywhere;
  }

  .fermer {
    min-height: 36px;
    width: 36px;
    padding: 0;
    border: none;
    border-radius: var(--rayon);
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
    gap: 16px;
  }

  .pied-panneau {
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 14px 20px;
    border-top: 1px solid var(--trait);
  }

  .espace {
    flex: 1;
  }

  .ligne,
  a.bouton {
    display: inline-flex;
    align-items: center;
    min-height: 40px;
    padding: 8px 16px;
    border-radius: var(--rayon);
    background: var(--accent);
    color: var(--accent-encre);
    font-weight: 600;
    text-decoration: none;
  }
  a.bouton:hover {
    background: var(--accent-sombre);
  }
  .origine {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    color: var(--encre);
  }

  .ligne :global(svg),
  .origine :global(svg) {
    flex: none;
    margin-top: 2px;
    color: var(--gris);
  }

  .ligne div,
  .origine div {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 14px;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .origine {
    padding: 10px 12px;
    border-radius: 8px;
    border: 1px solid var(--trait);
    background: var(--surface-douce);
  }

  .origine .muet,
  .ligne .muet {
    font-size: 13px;
  }

  .champ {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
    color: var(--encre-douce);
  }

  .description {
    margin: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font-size: 14px;
    font-weight: 400;
    color: var(--encre);
  }
</style>
