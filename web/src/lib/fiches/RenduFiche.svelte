<script lang="ts">
  import { ICONES, encreSur, texteDeLIcone } from '../icones';
  import { lireCodeSurPhoto } from './lecture';
  import {
    DESSINS,
    disponibles,
    etatEnMots,
    type ArticleVisible,
    type Bloc,
    type Contenu,
    type EnTeteFiche,
    type Rendu,
    type Symptome,
  } from './types';

  /**
   * Une fiche telle que la voit le visiteur : la page d'accueil, les
   * pages qu'ouvrent ses boutons, la page de chaque symptôme. La page des
   * visiteurs et l'aperçu de l'éditeur dessinent la même chose.
   */
  let {
    entete,
    contenu,
    rendu,
    images,
    chercher,
    historique = false,
    pageDemandee = null,
  }: {
    entete: EnTeteFiche;
    contenu: Contenu;
    rendu: Rendu;
    images: Record<string, string>;
    /** Un code scanné dans un bloc « scanner » : l'article du tableau, ou rien. */
    chercher: (bloc: Extract<Bloc, { type: 'scanner' }>, code: string) => Promise<ArticleVisible | null>;
    /** Le bouton « retour » du téléphone revient à la page d'avant. */
    historique?: boolean;
    /** Dans l'éditeur : la page choisie à gauche, montrée dans l'aperçu. */
    pageDemandee?: string | null;
  } = $props();

  type Vue = { page: string; symptome?: { bloc: string; id: string } };
  let pile = $state<Vue[]>([]);

  const accueil = $derived(contenu.pages[0]?.id ?? '');
  const vue = $derived<Vue>(pile.at(-1) ?? { page: accueil });
  const page = $derived(contenu.pages.find((p) => p.id === vue.page) ?? contenu.pages[0]);
  const precedente = $derived.by(() => {
    const avant = pile.length >= 2 ? pile[pile.length - 2] : pile.length === 1 ? { page: accueil } : null;
    if (!avant) return null;
    if (avant.symptome) return symptomeDe(avant)?.nom ?? 'Retour';
    return contenu.pages.find((p) => p.id === avant.page)?.titre ?? 'Retour';
  });

  $effect(() => {
    if (pageDemandee === null) return;
    pile = pageDemandee === accueil ? [] : [{ page: pageDemandee }];
  });

  function ouvrir(v: Vue) {
    pile = [...pile, v];
    if (historique) {
      window.history.pushState({ fiche: pile.length }, '', window.location.href);
      window.scrollTo(0, 0);
    }
  }

  function retour() {
    if (historique) window.history.back();
    else pile = pile.slice(0, -1);
  }

  $effect(() => {
    if (!historique) return;
    const surRetour = () => {
      pile = pile.slice(0, -1);
    };
    window.addEventListener('popstate', surRetour);
    return () => window.removeEventListener('popstate', surRetour);
  });

  function symptomeDe(v: Vue): Symptome | null {
    if (!v.symptome) return null;
    for (const p of contenu.pages)
      for (const b of p.blocs) if (b.type === 'symptomes' && b.id === v.symptome.bloc) return b.symptomes.find((s) => s.id === v.symptome!.id) ?? null;
    return null;
  }

  /** L'icône d'un bouton : ce que contient la page qu'il ouvre. */
  function iconeDuBouton(cible: string | null): string {
    const blocs = contenu.pages.find((p) => p.id === cible)?.blocs ?? [];
    for (const [type, icone] of [
      ['scanner', 'scanner'],
      ['symptomes', 'thermometre'],
      ['wifi', 'wifi'],
      ['numeros', 'tel'],
    ] as const)
      if (blocs.some((b) => b.type === type)) return icone;
    return 'page';
  }

  /** Les symptômes de la fiche pour lesquels un article est proposé, et ce qu'on en a noté. */
  function pourQuoi(articleId: string): { symptomes: string[]; notes: string[] } {
    const symptomes: string[] = [];
    const notes = new Set<string>();
    for (const p of contenu.pages)
      for (const b of p.blocs)
        if (b.type === 'symptomes')
          for (const s of b.symptomes)
            for (const a of s.articles)
              if (a.article === articleId) {
                if (!symptomes.includes(s.nom)) symptomes.push(s.nom);
                if (a.note.trim()) notes.add(a.note.trim());
              }
    return { symptomes, notes: [...notes] };
  }

  // ── Le scanner ──────────────────────────────────────────────────────
  type EtatScan =
    | { etat: 'attente' }
    | { etat: 'lecture' }
    | { etat: 'illisible' }
    | { etat: 'absent'; code: string }
    | { etat: 'trouve'; article: ArticleVisible }
    | { etat: 'erreur'; message: string };
  let scans = $state<Record<string, EtatScan>>({});
  let saisies = $state<Record<string, string | null>>({});

  async function chercherCode(bloc: Extract<Bloc, { type: 'scanner' }>, code: string) {
    scans[bloc.id] = { etat: 'lecture' };
    try {
      const article = await chercher(bloc, code.trim());
      scans[bloc.id] = article ? { etat: 'trouve', article } : { etat: 'absent', code: code.trim() };
    } catch {
      scans[bloc.id] = { etat: 'erreur', message: 'Le serveur ne répond pas. Êtes-vous sur le Wi-Fi de la maison ?' };
    }
  }

  async function photo(bloc: Extract<Bloc, { type: 'scanner' }>, e: Event) {
    const entree = e.currentTarget as HTMLInputElement;
    const fichier = entree.files?.[0];
    entree.value = '';
    if (!fichier) return;
    scans[bloc.id] = { etat: 'lecture' };
    let code: string | null = null;
    try {
      code = await lireCodeSurPhoto(fichier);
    } catch {
      code = null;
    }
    if (!code) scans[bloc.id] = { etat: 'illisible' };
    else await chercherCode(bloc, code);
  }

  let copie = $state<string | null>(null);
  async function copier(id: string, texte: string) {
    try {
      await navigator.clipboard.writeText(texte);
      copie = id;
    } catch {
      copie = null;
    }
  }

  function telephone(numero: string): string {
    return `tel:${numero.replace(/[^0-9+]/g, '')}`;
  }
</script>

{#snippet dessin(nom: string, taille = 20)}
  <svg viewBox="0 0 24 24" width={taille} height={taille} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html DESSINS[nom] ?? ICONES[nom] ?? ''}</svg>
{/snippet}

{#snippet vignette(icone: string | null, couleur: string | null, image: string | null, taille: number)}
  <span class="vig" style:width="{taille}px" style:height="{taille}px" style:background={image ? 'transparent' : (couleur ?? '#0F766E')} style:color={encreSur(couleur ?? '#0F766E')}>
    {#if image}
      <img src={image} alt="" />
    {:else if texteDeLIcone(icone)}
      <span style:font-size="{taille * 0.5}px">{texteDeLIcone(icone)}</span>
    {:else}
      {@render dessin(icone && ICONES[icone] ? icone : 'boite', Math.round(taille * 0.55))}
    {/if}
  </span>
{/snippet}

{#snippet ligneArticle(art: ArticleVisible | undefined, note: string)}
  {#if art}
    {@const e = etatEnMots(art)}
    <div class="med" class:rouge={e.ton === 'rouge'} class:ambre={e.ton === 'ambre'}>
      <div class="l1">
        {@render vignette(art.icone, art.couleur, art.image, 40)}
        <div>
          <div class="titre">{art.nom}</div>
          {#if e.ton === 'ok'}
            <div class="sous">{e.texte}</div>
          {:else}
            <span class="etq {e.ton}">{e.texte}</span>
          {/if}
        </div>
      </div>
      {#if note.trim()}<div class="note">{note}</div>{/if}
    </div>
  {/if}
{/snippet}

{#snippet blocs(liste: Bloc[])}
  {#each liste as b (b.id)}
    {#if b.type === 'texte'}
      {#if b.titre.trim() || b.texte.trim()}
        <div class="texte">
          {#if b.titre.trim()}<h2>{b.titre}</h2>{/if}
          {#if b.texte.trim()}<p>{b.texte}</p>{/if}
        </div>
      {/if}
    {:else if b.type === 'attention'}
      {#if b.texte.trim()}
        <div class="attention" class:rouge={b.niveau === 'rouge'}>{@render dessin('attention', 18)}<div>{b.texte}</div></div>
      {/if}
    {:else if b.type === 'numeros'}
      {#if b.numeros.some((n) => n.numero.trim())}
        {#if b.titre.trim()}<div class="section">{b.titre}</div>{/if}
        {#each b.numeros.filter((n) => n.numero.trim()) as n, i (i)}
          <a class="num" href={telephone(n.numero)}>
            <div class="plein"><div class="titre">{n.nom || n.numero}</div>{#if n.nom}<div class="sous">{n.numero}</div>{/if}</div>
            <span class="appel" aria-label="Appeler">{@render dessin('tel', 19)}</span>
          </a>
        {/each}
      {/if}
    {:else if b.type === 'image'}
      {#if b.image && images[b.image]}
        <figure><img src={images[b.image]} alt={b.legende} />{#if b.legende.trim()}<figcaption>{b.legende}</figcaption>{/if}</figure>
      {/if}
    {:else if b.type === 'bouton'}
      {#if b.page && contenu.pages.some((p) => p.id === b.page)}
        <button type="button" class="gros" onclick={() => ouvrir({ page: b.page! })}>
          <span class="tuile">{@render dessin(iconeDuBouton(b.page), 26)}</span>
          <span class="plein"><b>{b.texte || contenu.pages.find((p) => p.id === b.page)?.titre}</b>{#if b.sousTexte.trim()}<span class="sous">{b.sousTexte}</span>{/if}</span>
          {@render dessin('chevron', 18)}
        </button>
      {/if}
    {:else if b.type === 'lien'}
      {#if b.url}
        <a class="lien" href={b.url} target="_blank" rel="noopener noreferrer">{@render dessin('lien', 18)}<span class="plein">{b.texte || b.url}</span>{@render dessin('chevron', 16)}</a>
      {/if}
    {:else if b.type === 'scanner'}
      {@const s = scans[b.id] ?? { etat: 'attente' }}
      {#if !b.tableau}
        <p class="sous">Aucun tableau du stock n’est choisi pour ce scanner.</p>
      {:else}
        <div class="scanner">
          <label class="gros principal">
            <span class="tuile">{@render dessin('scanner', 26)}</span>
            <span class="plein"><b>Photographier le code-barres</b><span class="sous">De près, bien à plat, en entier</span></span>
            <input type="file" accept="image/*" capture="environment" onchange={(e) => photo(b, e)} />
          </label>
          {#if saisies[b.id] === undefined || saisies[b.id] === null}
            <button type="button" class="secondaire" onclick={() => (saisies[b.id] = '')}>{@render dessin('clavier', 17)}Saisir le code</button>
          {:else}
            <form class="saisie" onsubmit={(e) => { e.preventDefault(); if (saisies[b.id]?.trim()) void chercherCode(b, saisies[b.id]!); }}>
              <!-- svelte-ignore a11y_autofocus -->
              <input inputmode="numeric" autocomplete="off" placeholder="Les chiffres sous les barres" bind:value={saisies[b.id]} autofocus />
              <button type="submit" class="primaire">Chercher</button>
            </form>
          {/if}

          {#if s.etat === 'lecture'}
            <p class="sous centre">Lecture…</p>
          {:else if s.etat === 'illisible'}
            <div class="attention">{@render dessin('attention', 18)}<div>Aucun code-barres lu sur cette photo. Rapprochez-vous, à plat et sans reflet, ou saisissez les chiffres.</div></div>
          {:else if s.etat === 'absent'}
            <div class="attention">{@render dessin('attention', 18)}<div>Le code <b>{s.code}</b> n’est pas dans la réserve.</div></div>
          {:else if s.etat === 'erreur'}
            <div class="attention rouge">{@render dessin('attention', 18)}<div>{s.message}</div></div>
          {:else if s.etat === 'trouve'}
            {@const a = s.article}
            {@const e = etatEnMots(a)}
            {@const pour = pourQuoi(a.id)}
            <div class="resultat">
              <div class="l1">
                {@render vignette(a.icone, a.couleur, a.image, 46)}
                <div class="plein">
                  <div class="nom">{a.nom}</div>
                  <div class="sous">Dans la réserve : {a.quantite}</div>
                </div>
                {#if e.ton !== 'ok'}<span class="etq {e.ton}">{e.texte}</span>{/if}
              </div>
              {#if pour.symptomes.length}
                <div class="lib">Pour</div>
                <div class="etiquettes">{#each pour.symptomes as nom (nom)}<span class="etq neutre">{nom}</span>{/each}</div>
              {/if}
              {#if a.detail?.trim()}
                <div class="lib">Noté dans la réserve</div>
                <p class="detail">{a.detail}</p>
              {/if}
              {#each pour.notes as note (note)}
                <div class="attention">{@render dessin('attention', 18)}<div>{note}</div></div>
              {/each}
              {#if a.lien}<a class="lien" href={a.lien} target="_blank" rel="noopener noreferrer">{@render dessin('lien', 18)}<span class="plein">Notice, ou où le racheter</span></a>{/if}
            </div>
          {/if}
        </div>
      {/if}
    {:else if b.type === 'symptomes'}
      {#each b.symptomes as s (s.id)}
        {@const n = disponibles(s, rendu.articles)}
        <button type="button" class="ligne" onclick={() => ouvrir({ page: vue.page, symptome: { bloc: b.id, id: s.id } })}>
          <span class="plein">{s.nom}</span>
          {#if n > 0}
            <span class="sous">{n} dans la réserve</span>
          {:else if s.articles.length > 0}
            <span class="etq rouge">À racheter</span>
          {:else}
            <span class="sous">Rien dans la réserve</span>
          {/if}
          {@render dessin('chevron', 18)}
        </button>
      {:else}
        <p class="sous">Aucun symptôme pour l’instant.</p>
      {/each}
    {:else if b.type === 'wifi'}
      {#if b.reseau.trim()}
        <div class="wifi">
          <div class="l1"><span class="tuile petite">{@render dessin('wifi', 22)}</span><b class="plein">Wi-Fi</b></div>
          <div class="lib">Réseau</div>
          <div class="valeur">{b.reseau}</div>
          {#if b.securite !== 'nopass' && b.motDePasse}
            <div class="lib">Mot de passe</div>
            <div class="mdp">
              <span class="valeur plein">{b.motDePasse}</span>
              <button type="button" class="secondaire petit" onclick={() => copier(b.id, b.motDePasse)}>{@render dessin('copier', 15)}{copie === b.id ? 'Copié' : 'Copier'}</button>
            </div>
          {/if}
          {#if rendu.wifi[b.id]}
            <div class="qr-wifi" aria-label="QR code du Wi-Fi">{@html rendu.wifi[b.id]}</div>
            <p class="sous centre">Depuis un autre téléphone : scannez ce QR code pour rejoindre le réseau.</p>
          {/if}
        </div>
      {/if}
    {/if}
  {/each}
{/snippet}

<div class="fiche">
  {#if pile.length === 0}
    <header class="bandeau" style:background={entete.couleur ?? '#0F766E'} style:color={encreSur(entete.couleur ?? '#0F766E')}>
      <span class="v">
        {#if texteDeLIcone(entete.icone)}<span class="emoji">{texteDeLIcone(entete.icone)}</span>{:else}{@render dessin(entete.icone && ICONES[entete.icone] ? entete.icone : 'fiche', 26)}{/if}
      </span>
      <div><b>{entete.nom}</b><span>{entete.foyer}</span></div>
    </header>
  {:else}
    <header class="bandeau court" style:background={entete.couleur ?? '#0F766E'} style:color={encreSur(entete.couleur ?? '#0F766E')}>
      <button type="button" class="retour" onclick={retour}>{@render dessin('retour', 20)}{precedente}</button>
    </header>
  {/if}

  <main class="page">
    {#if vue.symptome}
      {@const s = symptomeDe(vue)}
      {#if s}
        <h1>{s.nom}</h1>
        {#if s.aSavoir.trim()}<div class="attention">{@render dessin('attention', 18)}<div>{s.aSavoir}</div></div>{/if}
        <div class="section">Dans la réserve</div>
        {#each s.articles as a (a.article)}
          {@render ligneArticle(rendu.articles[a.article], a.note)}
        {:else}
          <p class="sous">Rien de noté pour ce symptôme.</p>
        {/each}
      {/if}
    {:else if page}
      {#if pile.length > 0}<h1>{page.titre}</h1>{/if}
      {@render blocs(page.blocs)}
    {/if}

    {#if rendu.medicale}
      <div class="avert">Indications notées par le foyer : ce n’est pas un avis médical. Urgence : <b>15</b> ou <b>112</b>. Intoxication : centre antipoison.</div>
    {/if}
  </main>
</div>

<style>
  .fiche {
    min-height: 100%;
    display: flex;
    flex-direction: column;
    background: var(--fond);
    color: var(--encre);
    font-size: 15px;
    line-height: 1.4;
  }

  .bandeau {
    flex: none;
    padding: 16px 18px;
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .bandeau.court {
    padding: 8px 10px;
  }

  .bandeau .v {
    width: 46px;
    height: 46px;
    border-radius: 9px;
    background: rgba(255, 255, 255, 0.18);
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
  }

  .emoji {
    font-size: 24px;
  }

  .bandeau b {
    font-size: 22px;
    display: block;
    line-height: 1.2;
  }

  .bandeau span {
    font-size: 13px;
    opacity: 0.85;
  }

  .retour {
    background: transparent;
    border: none;
    color: inherit;
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 15px;
    min-height: 40px;
    padding: 0 8px;
  }

  .page {
    flex: 1;
    padding: 16px 18px 20px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  h1 {
    font-size: 22px;
    margin: 0 0 2px;
  }

  .texte h2 {
    font-size: 17px;
    margin: 0 0 4px;
  }

  .texte p {
    margin: 0;
    white-space: pre-wrap;
    color: var(--encre-douce);
  }

  .plein {
    flex: 1;
    min-width: 0;
  }

  .titre {
    font-weight: 600;
  }

  .sous {
    font-size: 13px;
    color: var(--gris);
    margin: 0;
  }

  .centre {
    text-align: center;
  }

  .section {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--gris);
    margin: 8px 0 -2px;
  }

  .lib {
    font-size: 13px;
    color: var(--encre-douce);
    font-weight: 600;
    margin-top: 10px;
  }

  .attention {
    display: flex;
    gap: 10px;
    background: var(--alerte-fond);
    color: var(--alerte-encre);
    border-radius: 6px;
    padding: 10px 12px;
    font-size: 14px;
    white-space: pre-wrap;
  }

  .attention :global(svg) {
    flex: none;
    color: var(--alerte);
    margin-top: 1px;
  }

  .attention.rouge {
    background: var(--rouge-doux);
    color: var(--rouge);
  }

  .attention.rouge :global(svg) {
    color: var(--rouge);
  }

  .gros {
    display: flex;
    align-items: center;
    gap: 14px;
    border: 1px solid var(--trait);
    border-radius: 8px;
    padding: 14px;
    background: var(--surface);
    color: var(--encre);
    text-align: left;
    width: 100%;
    font: inherit;
    cursor: pointer;
    min-height: 0;
  }

  .gros b {
    font-size: 17px;
    display: block;
  }

  .tuile {
    width: 48px;
    height: 48px;
    border-radius: 9px;
    background: var(--accent);
    color: var(--accent-encre);
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
  }

  .tuile.petite {
    width: 36px;
    height: 36px;
    border-radius: 7px;
  }

  .num {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 9px 0;
    border-bottom: 1px solid var(--trait);
    color: var(--encre);
    text-decoration: none;
  }

  .appel {
    width: 42px;
    height: 42px;
    border-radius: 6px;
    border: 1px solid var(--accent);
    color: var(--accent);
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
  }

  figure {
    margin: 0;
  }

  figure img {
    width: 100%;
    border-radius: 8px;
    display: block;
  }

  figcaption {
    font-size: 13px;
    color: var(--gris);
    margin-top: 4px;
  }

  .lien {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px;
    border: 1px solid var(--trait);
    border-radius: 8px;
    color: var(--accent);
    text-decoration: none;
    font-weight: 600;
  }

  .ligne {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 13px 4px;
    border: none;
    border-bottom: 1px solid var(--trait);
    border-radius: 0;
    background: transparent;
    color: var(--encre);
    font: inherit;
    font-size: 16px;
    text-align: left;
    width: 100%;
    min-height: 0;
  }

  .ligne :global(svg) {
    color: var(--gris);
    flex: none;
  }

  .med {
    padding: 12px 10px;
    border-bottom: 1px solid var(--trait);
  }

  .med.rouge {
    background: var(--ligne-rouge);
    box-shadow: inset 3px 0 0 var(--rouge);
  }

  .med.ambre {
    background: var(--ligne-ambre);
    box-shadow: inset 3px 0 0 var(--alerte);
  }

  .l1 {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .note {
    margin: 8px 0 0 52px;
    font-size: 14px;
    color: var(--encre-douce);
    background: var(--surface-douce);
    border: 1px solid var(--trait);
    border-radius: 6px;
    padding: 8px 10px;
    white-space: pre-wrap;
  }

  .etq {
    display: inline-block;
    padding: 2px 7px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    margin-top: 3px;
  }

  .etq.rouge {
    background: var(--rouge-doux);
    color: var(--rouge);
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

  .etiquettes {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .vig {
    flex: none;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }

  .vig img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .scanner {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .scanner label.gros {
    position: relative;
    border-color: var(--accent);
  }

  .scanner input[type='file'] {
    position: absolute;
    inset: 0;
    opacity: 0;
    cursor: pointer;
  }

  .secondaire {
    min-height: 44px;
    border: 1px solid var(--trait-net);
    border-radius: 6px;
    background: var(--surface);
    color: var(--encre);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font: inherit;
    font-weight: 500;
  }

  .secondaire.petit {
    min-height: 34px;
    padding: 0 10px;
    font-size: 13px;
  }

  .saisie {
    display: flex;
    gap: 8px;
  }

  .saisie input {
    flex: 1;
    min-width: 0;
    font-size: 17px;
    letter-spacing: 0.05em;
  }

  .resultat,
  .wifi {
    border: 1px solid var(--trait);
    border-radius: 8px;
    padding: 14px;
    background: var(--surface);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .resultat .nom {
    font-size: 19px;
    font-weight: 700;
  }

  .detail {
    margin: 0;
    font-size: 14px;
    white-space: pre-wrap;
  }

  .valeur {
    font-size: 17px;
    font-weight: 600;
    word-break: break-all;
  }

  .mdp {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .qr-wifi {
    width: 170px;
    margin: 10px auto 0;
    padding: 10px;
    background: #fff;
    border-radius: 6px;
  }

  .qr-wifi :global(svg) {
    width: 100%;
    height: auto;
    display: block;
  }

  .avert {
    margin-top: auto;
    font-size: 12px;
    color: var(--gris);
    border-top: 1px solid var(--trait);
    padding-top: 10px;
  }
</style>
