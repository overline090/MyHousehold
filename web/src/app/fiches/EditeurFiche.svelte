<script lang="ts">
  import { ApiError } from '../../lib/api';
  import { barre } from '../../lib/barre.svelte';
  import RenduFiche from '../../lib/fiches/RenduFiche.svelte';
  import { DESSINS, TYPES_DE_BLOCS, blocVide, imagesDuContenu, nouvelId, type ArticleVisible, type Bloc, type Contenu, type Rendu, type TypeDeBloc } from '../../lib/fiches/types';
  import { pluginActif } from '../../lib/plugins.svelte';
  import { aller } from '../../lib/route.svelte';
  import { api, imageProtegee, session } from '../../lib/session.svelte';
  import type { Tableau } from '../stock/donnees';
  import Vignette from '../stock/Vignette.svelte';
  import AjouterBloc from './AjouterBloc.svelte';
  import type { Fiche } from './donnees';
  import EditeurBloc from './EditeurBloc.svelte';
  import ParametresFiche from './ParametresFiche.svelte';
  import QrFiche from './QrFiche.svelte';

  /**
   * L'éditeur d'une fiche : ses pages et leurs blocs à gauche, le bloc
   * choisi au milieu, et à droite la fiche comme la verra le visiteur.
   * Le brouillon s'enregistre au fil de la frappe ; les visiteurs ne voient
   * rien changer avant « Publier ».
   */
  let { id }: { id: string } = $props();

  let fiche = $state<Fiche | null>(null);
  let contenu = $state<Contenu>({ avertissementSante: false, pages: [] });
  let pageId = $state('');
  let blocId = $state<string | null>(null);
  let mode = $state<'brouillon' | 'publie'>('brouillon');
  /** Rien tant que le stock dont parle la fiche n'est pas arrivé : l'aperçu dirait « À racheter ». */
  let rendu = $state<Rendu | null>(null);
  let images = $state<Record<string, string>>({});
  let tableaux = $state<Tableau[]>([]);
  let erreur = $state<string | null>(null);
  let sauvegarde = $state<'ok' | 'envoi' | 'erreur'>('ok');
  let dialogue = $state<'ajout' | 'qr' | 'parametres' | null>(null);
  let publication = $state(false);
  const stock = $derived(pluginActif('stock'));

  /* svelte-ignore state_referenced_locally */
  const ficheId = id;
  let envoye = '';

  async function charger() {
    try {
      const f = await api<Fiche>(`/fiches/${ficheId}`);
      fiche = f;
      contenu = f.brouillon;
      envoye = JSON.stringify(f.brouillon);
      pageId = f.brouillon.pages[0]?.id ?? '';
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
    }
    if (stock) tableaux = await api<Tableau[]>('/stock/boards').catch(() => []);
  }
  void charger();

  // ── Enregistrer le brouillon au fil de la frappe ────────────────────
  $effect(() => {
    if (!fiche) return;
    const texte = JSON.stringify(contenu);
    if (texte === envoye) return;
    const minuterie = setTimeout(async () => {
      sauvegarde = 'envoi';
      try {
        const f = await api<Fiche>(`/fiches/${ficheId}`, { method: 'PATCH', body: JSON.stringify({ brouillon: JSON.parse(texte) }) });
        envoye = texte;
        if (fiche) fiche = { ...fiche, modifiee: f.modifiee, publie: f.publie };
        sauvegarde = 'ok';
      } catch {
        sauvegarde = 'erreur';
      }
    }, 700);
    return () => clearTimeout(minuterie);
  });

  // ── L'aperçu : le stock dont parle la fiche, ses QR codes Wi-Fi ──────
  const montre = $derived<Contenu | null>(mode === 'publie' ? (fiche?.publie ?? null) : contenu.pages.length ? contenu : null);
  $effect(() => {
    if (!montre) return;
    const texte = JSON.stringify(montre);
    const minuterie = setTimeout(() => {
      void api<Rendu>('/fiches/apercu', { method: 'POST', body: JSON.stringify({ contenu: JSON.parse(texte) }) })
        .then((r) => (rendu = r))
        .catch(() => {});
    }, 350);
    return () => clearTimeout(minuterie);
  });

  $effect(() => {
    const noms = [...imagesDuContenu(contenu), ...(fiche?.publie ? imagesDuContenu(fiche.publie) : [])];
    for (const nom of noms)
      if (!(nom in images)) {
        images[nom] = '';
        void imageProtegee(`/api/v1/fiches/${ficheId}/images/${nom}`).then((u) => u && (images[nom] = u));
      }
  });

  async function chercher(bloc: Extract<Bloc, { type: 'scanner' }>, code: string): Promise<ArticleVisible | null> {
    if (!bloc.tableau) return null;
    const r = await api<{ article: ArticleVisible | null }>(`/fiches/scan?tableau=${bloc.tableau}&code=${encodeURIComponent(code)}`);
    return r.article;
  }

  async function publier() {
    publication = true;
    try {
      // Ce qui est tapé à l'instant part avec.
      const f0 = await api<Fiche>(`/fiches/${ficheId}`, { method: 'PATCH', body: JSON.stringify({ brouillon: contenu }) });
      envoye = JSON.stringify(f0.brouillon);
      const f = await api<Fiche>(`/fiches/${ficheId}/publier`, { method: 'POST' });
      if (fiche) fiche = { ...fiche, modifiee: f.modifiee, publiee: f.publiee, publie: f.publie, publieeLe: f.publieeLe };
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
    } finally {
      publication = false;
    }
  }

  // ── Pages et blocs ──────────────────────────────────────────────────
  const page = $derived(contenu.pages.find((p) => p.id === pageId) ?? contenu.pages[0]);
  const indexBloc = $derived(page ? page.blocs.findIndex((b) => b.id === blocId) : -1);

  function nouvellePage(titre = 'Nouvelle page'): string {
    const p = { id: nouvelId(), titre, blocs: [] };
    contenu.pages.push(p);
    return p.id;
  }

  function supprimerPage() {
    if (!page || contenu.pages[0]?.id === page.id) return;
    const i = contenu.pages.findIndex((p) => p.id === page.id);
    contenu.pages.splice(i, 1);
    pageId = contenu.pages[0].id;
    blocId = null;
  }

  function ajouter(type: TypeDeBloc) {
    dialogue = null;
    if (!page) return;
    const b = blocVide(type);
    if ((b.type === 'scanner' || b.type === 'choixMultiples') && tableaux.length === 1) b.tableau = tableaux[0].id;
    page.blocs.push(b);
    blocId = b.id;
  }

  function supprimerBloc() {
    if (!page || indexBloc < 0) return;
    page.blocs.splice(indexBloc, 1);
    blocId = null;
  }

  function deplacerBloc(de: number, vers: number) {
    if (!page || de === vers || vers < 0 || vers >= page.blocs.length) return;
    const [b] = page.blocs.splice(de, 1);
    page.blocs.splice(vers, 0, b);
  }

  let glisse = $state<number | null>(null);

  function nomDuType(t: string): string {
    return TYPES_DE_BLOCS.find((x) => x.type === t)?.nom ?? t;
  }

  function iconeDuType(t: string): string {
    return TYPES_DE_BLOCS.find((x) => x.type === t)?.icone ?? 'page';
  }

  function resume(b: Bloc): string {
    const court = (s: string) => (s.length > 40 ? `${s.slice(0, 40)}…` : s);
    const tableau = (t: string | null) => tableaux.find((x) => x.id === t)?.name ?? 'Aucun tableau';
    switch (b.type) {
      case 'texte':
        return court(b.titre || b.texte.split('\n')[0] || 'Vide');
      case 'attention':
        return court(b.texte || 'Vide');
      case 'numeros':
        return `${b.numeros.filter((n) => n.numero).length} numéro${b.numeros.filter((n) => n.numero).length > 1 ? 's' : ''}`;
      case 'image':
        return court(b.legende || (b.image ? 'Une photo' : 'Pas de photo'));
      case 'choixUnique':
        return court(b.question || `${b.choix.length} choix`);
      case 'lien':
        return court(b.texte || b.url || 'Vide');
      case 'scanner':
        return tableau(b.tableau);
      case 'choixMultiples':
        return `${b.choix.length} choix · ${b.resultats.length} résultat${b.resultats.length > 1 ? 's' : ''}`;
      case 'wifi':
        return b.reseau || 'Vide';
    }
  }

  // ── La tête de page ─────────────────────────────────────────────────
  $effect(() => {
    barre.titre = fiche ? titre : null;
    barre.actions = fiche ? boutons : null;
    return () => {
      barre.titre = null;
      barre.actions = null;
    };
  });
</script>

{#snippet dessin(nom: string, t = 16)}
  <svg viewBox="0 0 24 24" width={t} height={t} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html DESSINS[nom]}</svg>
{/snippet}

{#snippet titre()}
  {#if fiche}
    <Vignette icon={fiche.icone} color={fiche.couleur} image={null} taille={38} />
    <span class="titre-fiche">{fiche.nom}</span>
    {#if !fiche.publiee}
      <span class="etq neutre">Pas encore publiée</span>
    {:else if fiche.modifiee}
      <span class="etq ambre">Modifications non publiées</span>
    {/if}
  {/if}
{/snippet}

{#snippet boutons()}
  <button type="button" class="icone-seule" aria-label="Nom, icône et couleur" title="Nom, icône et couleur" onclick={() => (dialogue = 'parametres')}>{@render dessin('crayon', 17)}</button>
  <button type="button" class="avec-icone" onclick={() => (dialogue = 'qr')}>{@render dessin('fiche', 17)}<span class="libelle">QR code et accès</span></button>
  <button type="button" class="primaire" disabled={publication || !fiche?.modifiee} onclick={publier}>{fiche?.publiee && !fiche.modifiee ? 'Publiée' : 'Publier'}</button>
{/snippet}

<div class="editeur">
  <button type="button" class="fil" onclick={() => aller('/fiches')}>{@render dessin('retour')}Fiches</button>

  {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}

  {#if fiche && page}
    <div class="cols">
      <div class="col-g">
        <div class="section">Pages</div>
        <div class="arbre">
          {#each contenu.pages as p, i (p.id)}
            <button type="button" class:actif={p.id === page.id && blocId === null} class:courante={p.id === page.id} class:n={i > 0} onclick={() => ((pageId = p.id), (blocId = null))}>
              {@render dessin('page')}<span>{p.titre || 'Sans titre'}</span>
            </button>
          {/each}
        </div>
        {#if contenu.pages.length < 20}
          <button type="button" class="ajout" onclick={() => ((pageId = nouvellePage()), (blocId = null))}>+ Page</button>
        {/if}

        <div class="section">Blocs de « {page.titre || 'Sans titre'} »</div>
        {#each page.blocs as b, i (b.id)}
          <div
            class="bloc"
            class:actif={b.id === blocId}
            class:survol={glisse !== null && glisse !== i}
            draggable="true"
            role="listitem"
            ondragstart={(e) => {
              glisse = i;
              e.dataTransfer?.setData('text/plain', b.id);
            }}
            ondragover={(e) => e.preventDefault()}
            ondrop={(e) => {
              e.preventDefault();
              if (glisse !== null) deplacerBloc(glisse, i);
              glisse = null;
            }}
            ondragend={() => (glisse = null)}
          >
            <span class="p" aria-hidden="true">{@render dessin('poignee')}</span>
            <button type="button" class="choisir" onclick={() => (blocId = b.id)}>
              <span class="t">{@render dessin(iconeDuType(b.type), 15)}</span>
              <span class="mots"><b>{nomDuType(b.type)}</b><span class="muet">{resume(b)}</span></span>
            </button>
          </div>
        {/each}
        {#if page.blocs.length < 40}
          <button type="button" class="ajout" onclick={() => (dialogue = 'ajout')}>+ Ajouter un bloc</button>
        {/if}
        <label class="avert-sante">
          <input type="checkbox" bind:checked={contenu.avertissementSante} />
          <span>Avertissement santé en bas de chaque page <span class="muet">« ce n’est pas un avis médical », 15, 112, centre antipoison</span></span>
        </label>
        <p class="etat-sauvegarde muet">
          {sauvegarde === 'envoi' ? 'Enregistrement…' : sauvegarde === 'erreur' ? 'Brouillon non enregistré : le serveur ne répond pas.' : 'Brouillon enregistré.'}
        </p>
      </div>

      <div class="col-m">
        {#if indexBloc >= 0}
          {@const b = page.blocs[indexBloc]}
          <div class="tete-bloc">
            <b>{nomDuType(b.type)}</b>
            <button type="button" class="carre" aria-label="Monter" disabled={indexBloc === 0} onclick={() => deplacerBloc(indexBloc, indexBloc - 1)}>{@render dessin('haut')}</button>
            <button type="button" class="carre" aria-label="Descendre" disabled={indexBloc === page.blocs.length - 1} onclick={() => deplacerBloc(indexBloc, indexBloc + 1)}>{@render dessin('bas')}</button>
            <button type="button" class="carre danger" aria-label="Retirer le bloc" title="Retirer le bloc" onclick={supprimerBloc}>{@render dessin('poubelle')}</button>
          </div>
          {#key b.id}
            <EditeurBloc bind:bloc={page.blocs[indexBloc]} bind:images {contenu} pageCourante={page.id} {ficheId} {tableaux} {stock} onNouvellePage={nouvellePage} />
          {/key}
        {:else}
          <div class="tete-bloc"><b>Page</b></div>
          <label class="champ">Titre<input bind:value={page.titre} maxlength="60" /></label>
          {#if contenu.pages[0]?.id === page.id}
            <p class="muet">La page qu’ouvre le QR code. Les autres pages s’ouvrent par un bloc « Choix unique », ou par un résultat d’un bloc « Choix multiples ».</p>
          {:else}
            <p class="muet">Elle s’ouvre par un bloc « Choix unique » (ou un résultat de « Choix multiples »), sur l’accueil ou une autre page.</p>
            <button type="button" class="danger" onclick={supprimerPage}>Supprimer cette page</button>
          {/if}
          {#if page.blocs.length === 0}
            <button type="button" class="primaire" onclick={() => (dialogue = 'ajout')}>Ajouter un bloc</button>
          {/if}
        {/if}
      </div>

      <div class="col-d">
        <div class="segment">
          <button type="button" class:actif={mode === 'brouillon'} onclick={() => (mode = 'brouillon')}>{@render dessin('oeil', 14)} Aperçu</button>
          <button type="button" class:actif={mode === 'publie'} disabled={!fiche.publie} onclick={() => (mode = 'publie')}>Ce que voient les visiteurs</button>
        </div>
        <div class="tel-cadre">
          {#if montre && rendu}
            {#key mode}
              <RenduFiche
                entete={{ nom: fiche.nom, icone: fiche.icone, couleur: fiche.couleur, foyer: session.foyer?.name ?? '' }}
                contenu={montre}
                {rendu}
                {images}
                {chercher}
                pageDemandee={mode === 'brouillon' ? page.id : null}
              />
            {/key}
          {/if}
        </div>
      </div>
    </div>
  {/if}
</div>

{#if dialogue === 'ajout' && page}
  <AjouterBloc page={page.titre} {stock} onChoisir={ajouter} onFermer={() => (dialogue = null)} />
{:else if dialogue === 'qr' && fiche}
  <QrFiche {fiche} onFermer={() => (dialogue = null)} />
{:else if dialogue === 'parametres' && fiche}
  <ParametresFiche
    {fiche}
    onFermer={() => (dialogue = null)}
    onEnregistre={(f) => {
      dialogue = null;
      if (fiche) fiche = { ...fiche, nom: f.nom, icone: f.icone, couleur: f.couleur };
    }}
    onSupprime={() => aller('/fiches')}
  />
{/if}

<style>
  .editeur {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }

  .fil {
    align-self: flex-start;
    display: flex;
    align-items: center;
    gap: 6px;
    border: none;
    background: transparent;
    color: var(--gris);
    font-size: 14px;
    padding: 0;
    min-height: 28px;
    margin-bottom: 6px;
  }

  .titre-fiche {
    font-size: 20px;
    font-weight: 700;
  }

  .etq {
    padding: 2px 7px;
    border-radius: 4px;
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
  }

  .etq.ambre {
    background: var(--alerte-fond);
    color: var(--alerte);
  }

  .etq.neutre {
    background: var(--surface-douce);
    color: var(--encre-douce);
    border: 1px solid var(--trait);
  }

  .avert-sante {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    font-size: 13px;
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px solid var(--trait);
  }

  .avert-sante input {
    margin: 2px 0 0;
    flex: none;
    width: 16px;
    height: 16px;
    min-height: 0;
    padding: 0;
  }

  .avert-sante > span {
    flex: 1;
    min-width: 0;
  }

  .avert-sante .muet {
    display: block;
  }

  .cols {
    display: flex;
    gap: 20px;
    align-items: flex-start;
    margin-top: 6px;
  }

  .col-g {
    width: 240px;
    flex: none;
  }

  .col-m {
    flex: 1;
    min-width: 0;
    border: 1px solid var(--trait);
    border-radius: 8px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .col-d {
    width: 300px;
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    position: sticky;
    top: 12px;
  }

  @media (max-width: 1100px) {
    .cols {
      flex-wrap: wrap;
    }

    .col-d {
      position: static;
      width: 100%;
    }
  }

  .section {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--gris);
    margin: 16px 0 8px;
  }

  .section:first-child {
    margin-top: 0;
  }

  .arbre button {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    min-height: 36px;
    padding: 0 10px;
    border: none;
    border-radius: 6px;
    background: transparent;
    font-size: 14px;
    text-align: left;
  }

  .arbre button span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .arbre button.n {
    padding-left: 28px;
  }

  .arbre button.courante {
    color: var(--accent);
  }

  .arbre button.actif {
    background: var(--accent-doux);
    font-weight: 600;
  }

  .bloc {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 4px 6px;
    border: 1px solid var(--trait);
    border-radius: 6px;
    margin-bottom: 6px;
    background: var(--surface);
  }

  .bloc.actif {
    border: 2px solid var(--accent);
    padding: 3px 5px;
  }

  .bloc.survol {
    border-style: dashed;
  }

  .bloc .p {
    color: var(--gris);
    cursor: grab;
    display: flex;
  }

  .choisir {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    border: none;
    background: transparent;
    padding: 2px;
    min-height: 0;
    text-align: left;
  }

  .choisir .t {
    width: 26px;
    height: 26px;
    border-radius: 5px;
    background: var(--surface-douce);
    color: var(--encre-douce);
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
  }

  .mots {
    display: flex;
    flex-direction: column;
    min-width: 0;
    font-size: 14px;
  }

  .mots .muet {
    font-size: 13px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .ajout {
    display: block;
    border: none;
    background: transparent;
    color: var(--accent);
    font-weight: 600;
    font-size: 14px;
    padding: 8px 4px;
    min-height: 0;
  }

  .etat-sauvegarde {
    font-size: 12px;
    margin-top: 12px;
  }

  .tete-bloc {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .tete-bloc b {
    flex: 1;
    font-size: 17px;
  }

  .carre {
    min-height: 34px;
    width: 34px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .danger {
    color: var(--rouge);
    align-self: flex-start;
  }

  .champ {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
    color: var(--encre-douce);
  }

  .col-m p {
    margin: 0;
    font-size: 13px;
  }

  .col-m .primaire {
    align-self: flex-start;
  }

  .segment {
    display: inline-flex;
    border: 1px solid var(--trait-net);
    border-radius: 6px;
    overflow: hidden;
    margin-bottom: 10px;
  }

  .segment button {
    border: none;
    border-radius: 0;
    min-height: 32px;
    font-size: 13px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .segment button.actif {
    background: var(--accent-doux);
    color: var(--accent);
    font-weight: 600;
  }

  .tel-cadre {
    width: 300px;
    height: 620px;
    border: 8px solid #1b1f1e;
    border-radius: 30px;
    overflow: auto;
    background: var(--fond);
  }
</style>
