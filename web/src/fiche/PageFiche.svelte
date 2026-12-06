<script lang="ts">
  import RenduFiche from '../lib/fiches/RenduFiche.svelte';
  import { DESSINS, type ArticleVisible, type Contenu, type Rendu } from '../lib/fiches/types';

  /**
   * L'adresse du QR code : /f/<slug>#<clé>. La clé reste dans le
   * fragment, que le navigateur n'envoie jamais : la page la transmet
   * elle-même pour lire la fiche. Sans elle, ou avec une mauvaise, la
   * même invitation à scanner le QR code.
   */
  const slug = window.location.pathname.match(/^\/f\/([a-z0-9]{6,20})\/?$/)?.[1] ?? null;
  const cle = decodeURIComponent(window.location.hash.slice(1));

  interface FicheLue extends Rendu {
    foyer: string;
    nom: string;
    icone: string | null;
    couleur: string | null;
    contenu: Contenu;
    images: Record<string, string>;
  }

  let etat = $state<'chargement' | 'sans-cle' | 'reseau' | 'prete'>('chargement');
  let fiche = $state<FicheLue | null>(null);

  async function lire<T>(chemin: string): Promise<T | null> {
    const r = await fetch(chemin, { headers: { 'x-cle-fiche': cle }, cache: 'no-store', referrerPolicy: 'no-referrer' });
    if (r.status === 404 || r.status === 403 || r.status === 400) return null;
    if (!r.ok) throw new Error(String(r.status));
    return (await r.json()) as T;
  }

  async function charger() {
    if (!slug || !cle) {
      etat = 'sans-cle';
      return;
    }
    try {
      fiche = await lire<FicheLue>(`/api/v1/public/fiches/${slug}`);
      etat = fiche ? 'prete' : 'sans-cle';
      if (fiche) document.title = fiche.nom;
    } catch {
      etat = 'reseau';
    }
  }

  async function chercher(bloc: { id: string }, code: string): Promise<ArticleVisible | null> {
    const r = await lire<{ article: ArticleVisible | null }>(
      `/api/v1/public/fiches/${slug}/scan?bloc=${encodeURIComponent(bloc.id)}&code=${encodeURIComponent(code)}`,
    );
    return r?.article ?? null;
  }

  // Une clé collée à la main dans l'adresse ouverte : on relit avec elle.
  window.addEventListener('hashchange', () => window.location.reload());

  void charger();
</script>

{#if etat === 'prete' && fiche}
  <RenduFiche
    entete={{ nom: fiche.nom, icone: fiche.icone, couleur: fiche.couleur, foyer: fiche.foyer }}
    contenu={fiche.contenu}
    rendu={fiche}
    images={fiche.images}
    {chercher}
    historique
  />
{:else if etat !== 'chargement'}
  <div class="vide">
    <span class="tuile">
      <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html DESSINS.fiche}</svg>
    </span>
    {#if etat === 'reseau'}
      <h1>Pas de réponse</h1>
      <p>Cette page vient du serveur de la maison. Connectez-vous à son Wi-Fi, puis réessayez.</p>
      <button type="button" class="primaire" onclick={() => { etat = 'chargement'; void charger(); }}>Réessayer</button>
    {:else}
      <h1>Scannez le QR code</h1>
      <p>Cette page s’ouvre en scannant le QR code collé à côté. Le lien seul ne suffit pas.</p>
    {/if}
  </div>
{/if}

<style>
  :global(html),
  :global(body),
  :global(#fiche) {
    height: 100%;
  }

  .vide {
    min-height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 24px;
    gap: 6px;
  }

  .tuile {
    width: 56px;
    height: 56px;
    border-radius: 12px;
    background: var(--accent);
    color: var(--accent-encre);
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 10px;
  }

  h1 {
    font-size: 20px;
    margin: 0;
  }

  p {
    color: var(--gris);
    max-width: 290px;
    margin: 0 0 10px;
  }
</style>
