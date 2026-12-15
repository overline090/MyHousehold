<script lang="ts">
  import { ApiError } from '../../lib/api';
  import { DESSINS, nouvelId, visible, type Bloc, type Choix, type ChoixVers, type Contenu, type Proposition, type Resultat } from '../../lib/fiches/types';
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
    /** Créer une page vers laquelle un choix mène ; rend son identifiant. */
    onNouvellePage: (titre: string) => string;
  } = $props();

  // ── Les articles d'un tableau, pour les propositions ─────────────────
  let articles = $state<Record<string, Article[]>>({});
  $effect(() => {
    const t = bloc.type === 'choixMultiples' ? bloc.tableau : null;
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

  // ── Les choix ───────────────────────────────────────────────────────
  function choixVide(): Choix {
    return { id: nouvelId(), image: null, titre: '', description: '', alt: '' };
  }

  function ajouterChoix() {
    if (bloc.type === 'choixUnique') bloc.choix.push({ ...choixVide(), vers: 'page', page: null, url: '' });
    else if (bloc.type === 'choixMultiples') bloc.choix.push(choixVide());
  }

  function retirerChoix(i: number) {
    if (bloc.type === 'choixUnique') bloc.choix.splice(i, 1);
    if (bloc.type === 'choixMultiples') {
      const [c] = bloc.choix.splice(i, 1);
      for (const r of bloc.resultats) r.quand = r.quand.filter((q) => q !== c.id);
    }
  }

  /** La cible choisie dans la liste : une page, une nouvelle page, ou un lien. */
  function choisirCible(cible: { page: string | null; vers: string }, valeur: string, titre: string) {
    if (valeur === '__lien') {
      cible.vers = 'lien';
    } else if (valeur === '__nouvelle') {
      cible.page = onNouvellePage(titre.trim() || 'Nouvelle page');
      cible.vers = 'page';
    } else {
      cible.page = valeur || null;
      cible.vers = 'page';
    }
  }

  function nomDuChoix(c: Choix, i: number): string {
    return c.titre.trim() || c.alt.trim() || `Choix ${i + 1}`;
  }

  function ajouterResultat() {
    if (bloc.type !== 'choixMultiples') return;
    const r: Resultat = { id: nouvelId(), quand: [], aSavoir: '', vers: 'propositions', page: null, url: '', propositions: [] };
    bloc.resultats.push(r);
  }

  function basculerQuand(r: Resultat, id: string) {
    r.quand = r.quand.includes(id) ? r.quand.filter((q) => q !== id) : r.quand.length < 10 ? [...r.quand, id] : r.quand;
  }

  function proposition(article: string | null): Proposition {
    return { id: nouvelId(), article, titre: '', note: '', image: null };
  }

  let ajoutArticle = $state<Record<string, string>>({});

  function deplacer<T>(liste: T[], i: number, sens: -1 | 1) {
    const j = i + sens;
    if (j < 0 || j >= liste.length) return;
    [liste[i], liste[j]] = [liste[j], liste[i]];
  }

  // ── Les images : celle d'un bloc image, d'un choix, d'une proposition ─
  let envoi = $state(false);
  let erreur = $state<string | null>(null);
  async function envoyerImage(e: Event, cible: { image: string | null }) {
    const entree = e.currentTarget as HTMLInputElement;
    const fichier = entree.files?.[0];
    entree.value = '';
    if (!fichier) return;
    envoi = true;
    erreur = null;
    try {
      const f = new FormData();
      f.append('file', fichier);
      const r = await api<{ image: string }>(`/fiches/${ficheId}/images`, { method: 'POST', body: f });
      images[r.image] = URL.createObjectURL(fichier);
      cible.image = r.image;
    } catch (err) {
      erreur = err instanceof ApiError ? err.message : 'Le serveur ne répond pas.';
    } finally {
      envoi = false;
    }
  }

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

{#snippet petiteImage(cible: { image: string | null }, taille: number)}
  {#if cible.image}
    <span class="petite-image" style:width="{taille}px" style:height="{taille}px">
      {#if images[cible.image]}<img src={images[cible.image]} alt="" />{/if}
      <button type="button" class="retirer-image" aria-label="Retirer l’image" onclick={() => (cible.image = null)}>×</button>
    </span>
  {:else}
    <label class="ajout-image" style:width="{taille}px" style:height="{taille}px" title="Ajouter une image">
      {@render dessin('image', 16)}<span>Image</span>
      <input type="file" accept="image/*" disabled={envoi} onchange={(e) => envoyerImage(e, cible)} />
    </label>
  {/if}
{/snippet}

{#snippet ordre(liste: unknown[], i: number, retirer: () => void)}
  <span class="ordre">
    <button type="button" class="carre" aria-label="Monter" disabled={i === 0} onclick={() => deplacer(liste, i, -1)}>{@render dessin('haut')}</button>
    <button type="button" class="carre" aria-label="Descendre" disabled={i === liste.length - 1} onclick={() => deplacer(liste, i, 1)}>{@render dessin('bas')}</button>
    <button type="button" class="carre" aria-label="Retirer" onclick={retirer}>{@render dessin('poubelle')}</button>
  </span>
{/snippet}

{#snippet champsDuChoix(c: Choix)}
  <div class="champs">
    <input bind:value={c.titre} maxlength="80" placeholder="Titre (facultatif)" aria-label="Titre" />
    <input bind:value={c.description} maxlength="300" placeholder="Description (facultatif)" aria-label="Description" />
    {#if c.image && !c.titre.trim()}
      <input bind:value={c.alt} maxlength="200" placeholder="Ce que montre l’image, pour les lecteurs d’écran" aria-label="Texte de l’image" />
    {/if}
    {#if !visible(c)}<span class="muet">Sans image ni titre, ce choix ne s’affiche pas.</span>{/if}
  </div>
{/snippet}

{#snippet cible(c: { page: string | null; vers: string; url: string }, titre: string, avecLien: boolean)}
  <div class="rang">
    <span class="muet">Ouvre</span>
    <select
      class="plein"
      value={c.vers === 'lien' ? '__lien' : (c.page ?? '')}
      onchange={(e) => choisirCible(c, (e.currentTarget as HTMLSelectElement).value, titre)}
    >
      <option value="">Choisir une page…</option>
      {#each autresPages as p (p.id)}<option value={p.id}>{p.titre || 'Sans titre'}</option>{/each}
      {#if contenu.pages.length < 20}<option value="__nouvelle">+ Nouvelle page{titre.trim() ? ` « ${titre.trim()} »` : ''}</option>{/if}
      {#if avecLien}<option value="__lien">Un lien vers un site…</option>{/if}
    </select>
  </div>
  {#if c.vers === 'lien'}
    <input bind:value={c.url} maxlength="500" type="url" placeholder="https://…" aria-label="Adresse du lien" />
    {#if c.url && !/^https?:\/\/\S+$/i.test(c.url)}<div class="encadre alerte">Une adresse qui commence par https:// ou http://.</div>{/if}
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
        <input type="file" accept="image/*" disabled={envoi} onchange={(e) => bloc.type === 'image' && envoyerImage(e, bloc)} />
      </label>
      {#if envoi}<span class="muet">Envoi…</span>{/if}
      {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
    </div>
    <label><span>Légende <span class="muet">(facultatif)</span></span><input bind:value={bloc.legende} maxlength="200" /></label>
  {:else if bloc.type === 'lien'}
    <label>Texte<input bind:value={bloc.texte} maxlength="80" placeholder="La notice du lave-linge" /></label>
    <label>Adresse<input bind:value={bloc.url} maxlength="500" type="url" placeholder="https://…" /></label>
    {#if bloc.url && !/^https?:\/\/\S+$/i.test(bloc.url)}<div class="encadre alerte">Une adresse qui commence par https:// ou http://.</div>{/if}
  {:else if bloc.type === 'scanner'}
    {@render choixTableau()}
    <p class="muet">Le visiteur photographie le code-barres d’un article : la fiche montre l’article de ce tableau qui porte ce code (quantité, péremption, ce que vous en avez noté), et les choix pour lesquels un bloc « Choix multiples » le propose. Les autres tableaux restent invisibles.</p>
  {:else if bloc.type === 'choixUnique'}
    <label><span>Question <span class="muet">(facultatif)</span></span><input bind:value={bloc.question} maxlength="160" placeholder="Un souci ?" /></label>
    <div class="champ">
      <span>Les choix <span class="muet">— chacun ouvre sa page ou son lien</span></span>
      {#each bloc.choix as c, i (c.id)}
        <div class="carte-choix">
          <div class="rang haut">
            {@render petiteImage(c, 56)}
            {@render champsDuChoix(c)}
            {@render ordre(bloc.choix, i, () => retirerChoix(i))}
          </div>
          {@render cible(c as ChoixVers, c.titre, true)}
        </div>
      {/each}
      {#if bloc.choix.length < 30}<button type="button" class="ajout" onclick={ajouterChoix}>+ Choix</button>{/if}
    </div>
    {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
  {:else if bloc.type === 'choixMultiples'}
    {@const choix = bloc.choix}
    <label><span>Question <span class="muet">(facultatif)</span></span><input bind:value={bloc.question} maxlength="160" placeholder="Qu’est-ce qui ne va pas ?" /></label>
    <div class="champ">
      <span>Tous les choix <span class="muet">— image, titre, description : chacun facultatif</span></span>
      {#each bloc.choix as c, i (c.id)}
        <div class="carte-choix">
          <div class="rang haut">
            {@render petiteImage(c, 48)}
            {@render champsDuChoix(c)}
            {@render ordre(bloc.choix, i, () => retirerChoix(i))}
          </div>
        </div>
      {/each}
      {#if bloc.choix.length < 40}<button type="button" class="ajout" onclick={ajouterChoix}>+ Choix</button>{/if}
    </div>

    <div class="champ">
      <span>Ce que donnent les choix</span>
      <span class="muet">Un résultat s’affiche quand tous ses choix sont touchés ; les combinaisons les plus précises d’abord.</span>
      {#each bloc.resultats as r, i (r.id)}
        <div class="carte-choix">
          <div class="rang haut">
            <div class="plein quand">
              <span class="muet">Quand</span>
              {#each choix as c, j (c.id)}
                <button type="button" class="puce" class:oui={r.quand.includes(c.id)} aria-pressed={r.quand.includes(c.id)} onclick={() => basculerQuand(r, c.id)}>{nomDuChoix(c, j)}</button>
              {:else}
                <span class="muet">ajoutez d’abord des choix</span>
              {/each}
            </div>
            {#if bloc.type === 'choixMultiples'}{@render ordre(bloc.resultats, i, () => bloc.type === 'choixMultiples' && bloc.resultats.splice(i, 1))}{/if}
          </div>
          {#if r.quand.length === 0 && choix.length}<span class="muet">Touchez les choix de cette combinaison.</span>{/if}
          <div class="segment">
            <button type="button" class:actif={r.vers === 'propositions'} onclick={() => (r.vers = 'propositions')}>Propositions</button>
            <button type="button" class:actif={r.vers === 'page'} onclick={() => (r.vers = 'page')}>Page</button>
            <button type="button" class:actif={r.vers === 'lien'} onclick={() => (r.vers = 'lien')}>Lien</button>
          </div>
          {#if r.vers === 'propositions'}
            {#each r.propositions as x, k (x.id)}
              {@const art = x.article ? article(x.article) : undefined}
              <div class="art">
                {#if x.article}
                  {#if art}<Vignette icon={art.icon} color={art.color} image={imageDeLArticle(art)} taille={28} />{/if}
                  <span class="plein nom-art">{art?.name ?? (articles[bloc.tableau ?? ''] ? 'Article retiré du stock' : 'Article du stock')}</span>
                {:else}
                  {@render petiteImage(x, 32)}
                  <input class="plein" bind:value={x.titre} maxlength="80" placeholder="Une proposition : « Se reposer »" aria-label="Proposition" />
                {/if}
                <button type="button" class="carre" aria-label="Retirer" onclick={() => r.propositions.splice(k, 1)}>{@render dessin('poubelle')}</button>
              </div>
              <input class="note" bind:value={x.note} maxlength="300" placeholder="Note (facultatif) : « Adulte : 1 g toutes les 6 h »" aria-label="Note" />
            {/each}
            {#if r.propositions.length < 20}
              <div class="rang">
                {#if stock && bloc.tableau}
                  <select
                    class="plein"
                    bind:value={ajoutArticle[r.id]}
                    onchange={() => {
                      if (ajoutArticle[r.id]) r.propositions.push(proposition(ajoutArticle[r.id]));
                      ajoutArticle[r.id] = '';
                    }}
                  >
                    <option value="">+ Article du stock…</option>
                    {#each (articles[bloc.tableau] ?? []).filter((a) => !r.propositions.some((x) => x.article === a.id)) as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
                  </select>
                {/if}
                <button type="button" onclick={() => r.propositions.push(proposition(null))}>+ Proposition libre</button>
              </div>
            {/if}
          {:else}
            {@render cible(r, r.quand.map((q) => choix.find((c) => c.id === q)?.titre ?? '').filter(Boolean).join(' + '), r.vers === 'lien')}
          {/if}
          <input bind:value={r.aSavoir} maxlength="500" placeholder="À savoir (facultatif), en orange : « Avant 3 mois : appeler le médecin »" aria-label="À savoir" />
        </div>
      {/each}
      {#if bloc.resultats.length < 60}<button type="button" class="ajout" onclick={ajouterResultat}>+ Résultat</button>{/if}
    </div>
    {#if stock}
      <label>
        <span>Tableau du stock <span class="muet">(pour proposer des articles)</span></span>
        <select value={bloc.tableau ?? ''} onchange={(e) => bloc.type === 'choixMultiples' && (bloc.tableau = (e.currentTarget as HTMLSelectElement).value || null)}>
          <option value="">Aucun</option>
          {#each tableaux as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
        </select>
      </label>
    {/if}
    {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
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

  .carte-choix {
    border: 1px solid var(--trait);
    border-radius: 6px;
    padding: 8px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-weight: 400;
  }

  .rang.haut {
    align-items: flex-start;
  }

  .champs {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .ordre {
    display: flex;
    gap: 4px;
    flex: none;
  }

  .petite-image,
  .ajout-image {
    flex: none;
    border-radius: 6px;
    overflow: hidden;
    position: relative;
  }

  .petite-image img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .retirer-image {
    position: absolute;
    top: 2px;
    right: 2px;
    width: 20px;
    height: 20px;
    min-height: 0;
    padding: 0;
    border-radius: 50%;
    border: none;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    font-size: 14px;
    line-height: 1;
  }

  .ajout-image {
    border: 1px dashed var(--trait-net);
    color: var(--gris);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0;
    font-size: 10px;
    font-weight: 500;
    cursor: pointer;
  }

  .ajout-image input {
    position: absolute;
    inset: 0;
    opacity: 0;
    cursor: pointer;
  }

  .quand {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .puce {
    min-height: 28px;
    padding: 0 10px;
    border-radius: 14px;
    font-size: 13px;
    font-weight: 500;
  }

  .puce.oui {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--accent-encre);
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
</style>
