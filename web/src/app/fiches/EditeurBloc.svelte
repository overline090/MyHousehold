<script lang="ts">
  import { ApiError } from '../../lib/api';
  import { DESSINS, nouvelId, type Bloc, type Contenu, type Symptome } from '../../lib/fiches/types';
  import { api } from '../../lib/session.svelte';
  import type { Article, Tableau } from '../stock/donnees';
  import { imageDeLArticle } from '../stock/donnees';
  import Vignette from '../stock/Vignette.svelte';

  /** Les réglages d'un bloc, au milieu de l'éditeur. Tout s'enregistre en tapant. */
  let {
    bloc = $bindable(),
    contenu,
    pageCourante,
    ficheId,
    images = $bindable(),
    tableaux,
    stock,
    onNouvellePage,
  }: {
    bloc: Bloc;
    contenu: Contenu;
    pageCourante: string;
    ficheId: string;
    images: Record<string, string>;
    tableaux: Tableau[];
    stock: boolean;
    /** Créer une page vers laquelle un bouton mène ; rend son identifiant. */
    onNouvellePage: (titre: string) => string;
  } = $props();

  // ── Les articles d'un tableau, pour les symptômes ───────────────────
  let articles = $state<Record<string, Article[]>>({});
  $effect(() => {
    const t = bloc.type === 'symptomes' ? bloc.tableau : null;
    if (!t || articles[t]) return;
    void api<Article[]>(`/stock/items?boardId=${t}`).then((liste) => (articles[t] = liste)).catch(() => {});
  });

  function article(id: string): Article | undefined {
    for (const liste of Object.values(articles)) {
      const a = liste.find((x) => x.id === id);
      if (a) return a;
    }
    return undefined;
  }

  let ouvert = $state<string | null>(null);
  let ajoutArticle = $state('');

  function ajouterSymptome() {
    if (bloc.type !== 'symptomes') return;
    const s: Symptome = { id: nouvelId(), nom: 'Nouveau symptôme', aSavoir: '', articles: [] };
    bloc.symptomes.push(s);
    ouvert = s.id;
  }

  function deplacer<T>(liste: T[], i: number, sens: -1 | 1) {
    const j = i + sens;
    if (j < 0 || j >= liste.length) return;
    [liste[i], liste[j]] = [liste[j], liste[i]];
  }

  // ── L'image ─────────────────────────────────────────────────────────
  let envoi = $state(false);
  let erreur = $state<string | null>(null);
  async function envoyerImage(e: Event) {
    const entree = e.currentTarget as HTMLInputElement;
    const fichier = entree.files?.[0];
    entree.value = '';
    if (!fichier || bloc.type !== 'image') return;
    envoi = true;
    erreur = null;
    try {
      const f = new FormData();
      f.append('file', fichier);
      const r = await api<{ image: string }>(`/fiches/${ficheId}/images`, { method: 'POST', body: f });
      images[r.image] = URL.createObjectURL(fichier);
      bloc.image = r.image;
    } catch (err) {
      erreur = err instanceof ApiError ? err.message : 'Le serveur ne répond pas.';
    } finally {
      envoi = false;
    }
  }

  let nouvellePage = $state('');
  const autresPages = $derived(contenu.pages.filter((p) => p.id !== pageCourante));
</script>

{#snippet dessin(nom: string, t = 16)}
  <svg viewBox="0 0 24 24" width={t} height={t} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html DESSINS[nom]}</svg>
{/snippet}

{#snippet choixTableau()}
  {#if !stock}
    <div class="encadre alerte">Ce bloc lit le stock : activez le plugin Gestion de stock (Administration › Plugins).</div>
  {:else}
    <label>
      Tableau du stock
      <select value={'tableau' in bloc ? (bloc.tableau ?? '') : ''} onchange={(e) => 'tableau' in bloc && (bloc.tableau = (e.currentTarget as HTMLSelectElement).value || null)}>
        <option value="">Choisir…</option>
        {#each tableaux as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
      </select>
    </label>
  {/if}
{/snippet}

<div class="editeur-bloc">
  {#if bloc.type === 'texte'}
    <label><span>Titre <span class="muet">(facultatif)</span></span><input bind:value={bloc.titre} maxlength="120" /></label>
    <label>Texte<textarea bind:value={bloc.texte} maxlength="4000" rows="8" placeholder="Armoire de la salle de bain, étagère du haut."></textarea></label>
  {:else if bloc.type === 'attention'}
    <div class="champ">
      <span>Couleur</span>
      <div class="segment">
        <button type="button" class:actif={bloc.niveau === 'orange'} onclick={() => bloc.type === 'attention' && (bloc.niveau = 'orange')}>Orange</button>
        <button type="button" class:actif={bloc.niveau === 'rouge'} onclick={() => bloc.type === 'attention' && (bloc.niveau = 'rouge')}>Rouge</button>
      </div>
    </div>
    <label>Texte<textarea bind:value={bloc.texte} maxlength="1000" rows="4" placeholder="Ne rien donner aux enfants sans appeler le médecin."></textarea></label>
  {:else if bloc.type === 'numeros'}
    <label>Titre<input bind:value={bloc.titre} maxlength="80" /></label>
    <div class="champ">
      <span>Numéros</span>
      {#each bloc.numeros as n, i (i)}
        <div class="rang">
          <input class="plein" bind:value={n.nom} maxlength="80" placeholder="Dr Martin" aria-label="Nom" />
          <input class="numero" bind:value={n.numero} maxlength="40" inputmode="tel" placeholder="01 23 45 67 89" aria-label="Numéro" />
          <button type="button" class="carre" aria-label="Retirer" onclick={() => bloc.type === 'numeros' && bloc.numeros.splice(i, 1)}>{@render dessin('poubelle')}</button>
        </div>
      {/each}
      {#if bloc.numeros.length < 20}
        <button type="button" class="ajout" onclick={() => bloc.type === 'numeros' && bloc.numeros.push({ nom: '', numero: '' })}>+ Numéro</button>
      {/if}
    </div>
  {:else if bloc.type === 'image'}
    <div class="champ">
      <span>Photo</span>
      {#if bloc.image && images[bloc.image]}<img class="apercu-image" src={images[bloc.image]} alt="" />{/if}
      <label class="bouton-fichier">
        {@render dessin('image', 17)}{bloc.image ? 'Changer de photo' : 'Choisir une photo'}
        <input type="file" accept="image/*" disabled={envoi} onchange={envoyerImage} />
      </label>
      {#if envoi}<span class="muet">Envoi…</span>{/if}
      {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
    </div>
    <label><span>Légende <span class="muet">(facultatif)</span></span><input bind:value={bloc.legende} maxlength="200" /></label>
  {:else if bloc.type === 'bouton'}
    <label>
      Ouvre la page
      <select
        value={bloc.page ?? ''}
        onchange={(e) => {
          const v = (e.currentTarget as HTMLSelectElement).value;
          if (bloc.type === 'bouton') bloc.page = v || null;
        }}
      >
        <option value="">Choisir…</option>
        {#each autresPages as p (p.id)}<option value={p.id}>{p.titre}</option>{/each}
      </select>
    </label>
    <form class="rang" onsubmit={(e) => { e.preventDefault(); if (bloc.type === 'bouton' && nouvellePage.trim()) { bloc.page = onNouvellePage(nouvellePage.trim()); if (!bloc.texte) bloc.texte = nouvellePage.trim(); nouvellePage = ''; } }}>
      <input class="plein" bind:value={nouvellePage} maxlength="60" placeholder="Ou une nouvelle page : son titre" aria-label="Titre de la nouvelle page" />
      <button type="submit" disabled={!nouvellePage.trim()}>Créer</button>
    </form>
    <label><span>Texte du bouton <span class="muet">(sinon le titre de la page)</span></span><input bind:value={bloc.texte} maxlength="80" /></label>
    <label><span>Sous le texte <span class="muet">(facultatif)</span></span><input bind:value={bloc.sousTexte} maxlength="120" placeholder="Ce que la réserve propose" /></label>
  {:else if bloc.type === 'lien'}
    <label>Texte<input bind:value={bloc.texte} maxlength="80" placeholder="La notice du lave-linge" /></label>
    <label>Adresse<input bind:value={bloc.url} maxlength="500" type="url" placeholder="https://…" /></label>
    {#if bloc.url && !/^https?:\/\/\S+$/i.test(bloc.url)}<div class="encadre alerte">Une adresse qui commence par https:// ou http://.</div>{/if}
  {:else if bloc.type === 'scanner'}
    {@render choixTableau()}
    <p class="muet">Le visiteur photographie le code-barres d’une boîte : la fiche montre l’article de ce tableau qui porte ce code (quantité, péremption, ce que vous en avez noté), et les symptômes pour lesquels il est proposé. Les autres tableaux restent invisibles.</p>
  {:else if bloc.type === 'symptomes'}
    {@render choixTableau()}
    {#each bloc.symptomes as s, i (s.id)}
      <div class="sympt" class:ouvert={ouvert === s.id}>
        <div class="h">
          <button type="button" class="titre-sympt" onclick={() => (ouvert = ouvert === s.id ? null : s.id)}>
            <b>{s.nom || 'Sans nom'}</b>
            <span class="muet">{s.articles.length} article{s.articles.length > 1 ? 's' : ''}</span>
            {@render dessin(ouvert === s.id ? 'bas' : 'chevron')}
          </button>
          <button type="button" class="carre" aria-label="Monter" disabled={i === 0} onclick={() => bloc.type === 'symptomes' && deplacer(bloc.symptomes, i, -1)}>{@render dessin('haut')}</button>
          <button type="button" class="carre" aria-label="Descendre" disabled={i === bloc.symptomes.length - 1} onclick={() => bloc.type === 'symptomes' && deplacer(bloc.symptomes, i, 1)}>{@render dessin('bas')}</button>
        </div>
        {#if ouvert === s.id}
          <div class="c">
            <label>Nom<input bind:value={s.nom} maxlength="60" /></label>
            <label><span>À savoir avant tout <span class="muet">(en haut, en orange)</span></span><textarea bind:value={s.aSavoir} maxlength="500" rows="2" placeholder="Avant 3 mois, ou fièvre au-delà de 3 jours : appeler le médecin."></textarea></label>
            <div class="champ">
              <span>Dans la réserve, et ce qu’il faut savoir</span>
              {#each s.articles as a, j (a.article)}
                {@const art = article(a.article)}
                <div class="art">
                  {#if art}<Vignette icon={art.icon} color={art.color} image={imageDeLArticle(art)} taille={28} />{/if}
                  <span class="plein nom-art">{art?.name ?? 'Article retiré du stock'}</span>
                  <button type="button" class="carre" aria-label="Retirer" onclick={() => s.articles.splice(j, 1)}>{@render dessin('poubelle')}</button>
                </div>
                <input class="note" bind:value={a.note} maxlength="300" placeholder="Adulte : 1 g toutes les 6 h, 4 g par jour au plus." aria-label="Note" />
              {/each}
              {#if bloc.tableau}
                <select
                  bind:value={ajoutArticle}
                  onchange={() => {
                    if (ajoutArticle) s.articles.push({ article: ajoutArticle, note: '' });
                    ajoutArticle = '';
                  }}
                >
                  <option value="">+ Article de la réserve…</option>
                  {#each (articles[bloc.tableau] ?? []).filter((x) => !s.articles.some((a) => a.article === x.id)) as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
                </select>
              {/if}
            </div>
            <button type="button" class="danger" onclick={() => { if (bloc.type === 'symptomes') { bloc.symptomes.splice(i, 1); ouvert = null; } }}>Retirer ce symptôme</button>
          </div>
        {/if}
      </div>
    {/each}
    {#if bloc.symptomes.length < 40}<button type="button" class="ajout" onclick={ajouterSymptome}>+ Symptôme</button>{/if}
  {:else if bloc.type === 'wifi'}
    <label>Nom du réseau<input bind:value={bloc.reseau} maxlength="32" placeholder="Box-Dupont-Invités" /></label>
    <label>
      Sécurité
      <select bind:value={bloc.securite}>
        <option value="WPA">WPA, WPA2, WPA3 (le plus courant)</option>
        <option value="WEP">WEP</option>
        <option value="nopass">Aucun mot de passe</option>
      </select>
    </label>
    {#if bloc.securite !== 'nopass'}<label>Mot de passe<input bind:value={bloc.motDePasse} maxlength="63" autocomplete="off" /></label>{/if}
    <p class="muet">La fiche montre le mot de passe et un QR code que l’appareil photo d’un autre téléphone reconnaît pour rejoindre le réseau.</p>
  {/if}
</div>

<style>
  .editeur-bloc {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  label,
  .champ {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
    color: var(--encre-douce);
  }

  label .muet {
    font-weight: 400;
  }

  p.muet {
    margin: 0;
    font-size: 13px;
  }

  .rang {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .plein {
    flex: 1;
    min-width: 0;
  }

  .numero {
    width: 150px;
  }

  .carre {
    min-height: 34px;
    width: 34px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    color: var(--encre-douce);
  }

  .ajout {
    align-self: flex-start;
    border: none;
    background: transparent;
    color: var(--accent);
    font-weight: 600;
    padding: 4px 2px;
    min-height: 0;
  }

  .segment {
    display: inline-flex;
    align-self: flex-start;
    border: 1px solid var(--trait-net);
    border-radius: 6px;
    overflow: hidden;
  }

  .segment button {
    border: none;
    border-radius: 0;
    min-height: 34px;
  }

  .segment button.actif {
    background: var(--accent-doux);
    color: var(--accent);
    font-weight: 600;
  }

  .apercu-image {
    max-width: 260px;
    border-radius: 6px;
    border: 1px solid var(--trait);
  }

  .bouton-fichier {
    position: relative;
    flex-direction: row;
    align-items: center;
    gap: 8px;
    align-self: flex-start;
    border: 1px solid var(--trait-net);
    border-radius: 6px;
    padding: 0 14px;
    min-height: 40px;
    color: var(--encre);
    font-weight: 500;
    font-size: 14px;
    cursor: pointer;
  }

  .bouton-fichier input {
    position: absolute;
    inset: 0;
    opacity: 0;
    cursor: pointer;
  }

  .sympt {
    border: 1px solid var(--trait);
    border-radius: 6px;
  }

  .sympt .h {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px 4px 4px;
  }

  .sympt.ouvert .h {
    border-bottom: 1px solid var(--trait);
  }

  .titre-sympt {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 10px;
    border: none;
    background: transparent;
    text-align: left;
    min-height: 40px;
  }

  .titre-sympt b {
    flex: 1;
  }

  .sympt .c {
    padding: 10px 12px 12px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .art {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 6px;
  }

  .nom-art {
    font-size: 14px;
    color: var(--encre);
  }

  .note {
    margin-left: 38px;
    width: calc(100% - 38px);
    font-weight: 400;
  }

  .danger {
    align-self: flex-start;
    color: var(--rouge);
  }
</style>
