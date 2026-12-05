<script lang="ts">
  import { ApiError } from '../../lib/api';
  import { barre } from '../../lib/barre.svelte';
  import Icone from '../../lib/Icone.svelte';
  import { aLeDroit, api, session } from '../../lib/session.svelte';
  import { jourDans } from '../accueil/donnees';
  import {
    etatDeLArticle,
    imageDeLArticle,
    imageDuTableau,
    moisEtAnnee,
    peremptionEnClair,
    type Article,
    type Groupe,
    type Tableau,
  } from './donnees';
  import FicheArticle from './FicheArticle.svelte';
  import FicheTableau from './FicheTableau.svelte';
  import GroupesDuTableau from './GroupesDuTableau.svelte';
  import LectureArticle from './LectureArticle.svelte';
  import Mouvement from './Mouvement.svelte';
  import Sortie from './Sortie.svelte';
  import Vignette from './Vignette.svelte';

  /**
   * Le plugin Gestion de stock : les tableaux à gauche, les articles du
   * tableau choisi rangés par groupe. Chaque entrée et chaque sortie se
   * déclare, avec sa quantité et, si on veut, sa raison.
   */
  const aujourdHui = $derived(jourDans(session.foyer?.timezone ?? 'Europe/Paris'));
  const peutGerer = $derived(aLeDroit('MANAGE_TASKS'));
  const peutFaire = $derived(aLeDroit('COMPLETE_TASKS'));

  let tableaux = $state<Tableau[]>([]);
  let articles = $state<Article[]>([]);
  let groupes = $state<Groupe[]>([]);
  let choisi = $state<string | null>(null);
  let filtre = $state<'tout' | 'racheter' | 'perime'>('tout');
  let erreur = $state<string | null>(null);

  /** Ce qui est ouvert : la fiche à lire, à modifier, une entrée ou une sortie… (par id, pour suivre les rechargements). */
  let lu = $state<string | null>(null);
  let edition = $state<{ article: Article | null } | null>(null);
  let mouvement = $state<{ id: string; sens: 'entree' | 'sortie' } | null>(null);
  let aSupprimer = $state<Article | null>(null);
  let ficheTableau = $state<{ tableau: Tableau | null } | null>(null);
  let gestionGroupes = $state(false);
  let sortie = $state(false);
  let reglages = $state(false);
  let lecture = $state(false);

  async function charger() {
    try {
      const [t, a, g] = await Promise.all([
        api<Tableau[]>('/stock/boards'),
        api<Article[]>('/stock/items'),
        api<Groupe[]>('/stock/groups').catch(() => [] as Groupe[]),
      ]);
      tableaux = t;
      articles = a;
      groupes = g;
      if (!choisi || !t.some((x) => x.id === choisi)) choisi = t[0]?.id ?? null;
      erreur = null;
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
    }
  }

  $effect(() => {
    void barre.rafraichir;
    void charger();
  });

  const tableau = $derived(tableaux.find((t) => t.id === choisi) ?? null);

  $effect(() => {
    barre.colonne = colonne;
    barre.titre = tableau ? titre : null;
    barre.actions = tableau ? boutons : null;
    barre.ajouter = peutGerer && choisi ? { libelle: 'Nouvel article', faire: () => (edition = { article: null }) } : null;
    return () => {
      barre.colonne = null;
      barre.titre = null;
      barre.actions = null;
      barre.ajouter = null;
    };
  });

  const duTableau = $derived(articles.filter((a) => a.boardId === choisi));
  const compte = $derived({
    tout: duTableau.length,
    racheter: duTableau.filter((a) => a.toBuy).length,
    perime: duTableau.filter((a) => a.expiresSoon).length,
  });
  const visibles = $derived(
    duTableau.filter((a) => (filtre === 'tout' ? true : filtre === 'racheter' ? a.toBuy : a.expiresSoon)),
  );
  const groupesDuTableau = $derived(groupes.filter((g) => g.boardId === choisi).sort((a, b) => a.position - b.position));
  /** Une section par groupe, puis « Sans groupe » ; sans aucun groupe, une seule section, sans titre. */
  const sections = $derived.by(() => {
    if (!groupesDuTableau.length) return [{ cle: 'tout', groupe: null as Groupe | null, articles: visibles }];
    const connus = new Set(groupesDuTableau.map((g) => g.id));
    return [
      ...groupesDuTableau.map((g) => ({ cle: g.id, groupe: g as Groupe | null, articles: visibles.filter((a) => a.groupId === g.id) })),
      { cle: 'sans', groupe: null, articles: visibles.filter((a) => !a.groupId || !connus.has(a.groupId)) },
    ].filter((x) => x.articles.length);
  });

  const articleLu = $derived(lu ? (articles.find((a) => a.id === lu) ?? null) : null);
  const articleEnMouvement = $derived(mouvement ? (articles.find((a) => a.id === mouvement!.id) ?? null) : null);

  let suppression = $state(false);
  async function supprimer() {
    if (!aSupprimer) return;
    suppression = true;
    try {
      await api(`/stock/items/${aSupprimer.id}`, { method: 'DELETE' });
      if (lu === aSupprimer.id) lu = null;
      aSupprimer = null;
      await charger();
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
      aSupprimer = null;
    } finally {
      suppression = false;
    }
  }

  // Lire un code : une douchette USB tape le code puis Entrée, comme un clavier.
  let code = $state('');
  let codeInconnu = $state(false);
  function chercherLeCode(e: SubmitEvent) {
    e.preventDefault();
    const voulu = code.trim();
    const trouve = articles.find((a) => a.barcode?.trim() === voulu);
    if (!trouve) {
      codeInconnu = true;
      return;
    }
    lecture = false;
    code = '';
    codeInconnu = false;
    choisi = trouve.boardId;
    mouvement = { id: trouve.id, sens: 'sortie' };
  }
</script>

{#snippet colonne()}
  <nav class="tableaux" aria-label="Tableaux">
    <h2>Tableaux</h2>
    <ul>
      {#each tableaux as t (t.id)}
        <li>
          <button class="tableau" class:actif={choisi === t.id} aria-current={choisi === t.id ? 'page' : undefined} onclick={() => ((choisi = t.id), (filtre = 'tout'))}>
            <Vignette icon={t.icon} color={t.color} image={imageDuTableau(t)} taille={30} />
            <span class="nom">{t.name}</span>
            <span class="nombre">{articles.filter((a) => a.boardId === t.id).length}</span>
          </button>
        </li>
      {/each}
    </ul>
    {#if peutGerer}
      <button class="nouveau" onclick={() => (ficheTableau = { tableau: null })}><Icone nom="plus" taille={18} />Nouveau tableau</button>
    {/if}
  </nav>
{/snippet}

{#snippet titre()}
  {#if tableau}
    <Vignette icon={tableau.icon} color={tableau.color} image={imageDuTableau(tableau)} taille={40} />
    <span class="titre">{tableau.name}</span>
  {/if}
{/snippet}

{#snippet boutons()}
  {#if peutFaire && articles.length}
    <button class="avec-icone" onclick={() => (sortie = true)}><Icone nom="sortie" taille={17} /><span class="libelle">Déclarer une sortie</span></button>
    <button class="carre" aria-label="Lire un code-barres" title="Lire un code-barres" onclick={() => (lecture = true)}><Icone nom="scanner" taille={19} /></button>
  {/if}
  {#if peutGerer}
    <span class="menu-reglages">
      <button class="carre" aria-label="Réglages du tableau" title="Réglages du tableau" aria-expanded={reglages} onclick={() => (reglages = !reglages)}><Icone nom="reglage" taille={19} /></button>
      {#if reglages}
        <button class="voile-transparent" aria-label="Fermer" onclick={() => (reglages = false)}></button>
        <div class="menu" role="menu">
          <button role="menuitem" onclick={() => ((reglages = false), (ficheTableau = { tableau }))}><Icone nom="crayon" taille={16} />Modifier le tableau</button>
          <button role="menuitem" onclick={() => ((reglages = false), (gestionGroupes = true))}><Icone nom="barres" taille={16} />Groupes du tableau</button>
        </div>
      {/if}
    </span>
  {/if}
{/snippet}

{#if erreur}<div class="encadre alerte">{erreur}</div>{/if}

{#if !tableaux.length}
  <div class="vide-tout">
    <p>Aucun tableau pour l’instant. Créez-en un — le garde-manger, la salle de bain, la cave…</p>
    {#if peutGerer}<button class="primaire" onclick={() => (ficheTableau = { tableau: null })}>Créer un tableau</button>{/if}
  </div>
{:else}
  <div class="compteurs" role="group" aria-label="Filtrer">
    <button class="compteur" class:actif={filtre === 'tout'} aria-pressed={filtre === 'tout'} onclick={() => (filtre = 'tout')}>
      <b>{compte.tout}</b>article{compte.tout > 1 ? 's' : ''}
    </button>
    <button class="compteur rouge" class:actif={filtre === 'racheter'} aria-pressed={filtre === 'racheter'} onclick={() => (filtre = filtre === 'racheter' ? 'tout' : 'racheter')}>
      <b>{compte.racheter}</b>à racheter
    </button>
    <button class="compteur ambre" class:actif={filtre === 'perime'} aria-pressed={filtre === 'perime'} onclick={() => (filtre = filtre === 'perime' ? 'tout' : 'perime')}>
      <b>{compte.perime}</b>bientôt périmé{compte.perime > 1 ? 's' : ''}
    </button>
  </div>

  <div class="liste" role="table" aria-label="Articles">
    {#each sections as section (section.cle)}
      {#if groupesDuTableau.length}
        <div class="titre-groupe" role="row">
          <i style:background={section.groupe?.color ?? 'var(--trait-net)'}></i>
          <b>{section.groupe?.name ?? 'Sans groupe'}</b>
          <span class="muet">{section.articles.length}</span>
        </div>
      {/if}
      {#each section.articles as a (a.id)}
        {@const etat = etatDeLArticle(a)}
        {@const p = a.expiresOn ? peremptionEnClair(a.expiresOn, aujourdHui) : null}
        <div class="rang {etat ?? ''}" role="row">
          <button class="article" onclick={() => (lu = a.id)}>
            <Vignette icon={a.icon} color={a.color} image={imageDeLArticle(a)} taille={40} />
            <span class="textes">
              <span class="nom">{a.name}</span>
              {#if a.detail}<span class="detail">{a.detail.split('\n')[0]}</span>{/if}
            </span>
          </button>
          <span class="quantite" class:rouge={a.toBuy}>
            <b>{a.quantity}</b>{#if a.minimum !== null}<span class="min">/ min {a.minimum}</span>{/if}
          </span>
          <span class="etat">
            {#if a.expired && p}<span class="etiquette rouge">{p.texte}</span>
            {:else if a.toBuy}<span class="etiquette rouge">À racheter</span>
            {:else if a.expiresSoon && p}<span class="etiquette ambre">{p.texte === 'Périme aujourd’hui' ? p.texte : `Périme ${p.texte.toLowerCase()}`}</span>
            {:else if a.expiresOn}{moisEtAnnee(a.expiresOn)}
            {:else}<span class="muet">—</span>{/if}
          </span>
          <span class="gestes">
            {#if peutFaire}
              <button class="entree" aria-label={`Entrée : ${a.name}`} onclick={() => (mouvement = { id: a.id, sens: 'entree' })}><Icone nom="entree" taille={16} /><span class="libelle">Entrée</span></button>
              <button aria-label={`Sortie : ${a.name}`} disabled={a.quantity === 0} onclick={() => (mouvement = { id: a.id, sens: 'sortie' })}><Icone nom="sortie" taille={16} /><span class="libelle">Sortie</span></button>
            {/if}
            {#if peutGerer}
              <button class="danger-plein poubelle" aria-label={`Supprimer : ${a.name}`} title="Supprimer" onclick={() => (aSupprimer = a)}><Icone nom="poubelle" taille={16} /></button>
            {/if}
          </span>
        </div>
      {/each}
    {:else}
      <p class="muet vide">{duTableau.length ? 'Rien dans ce filtre.' : 'Aucun article dans ce tableau.'}</p>
    {/each}
  </div>
{/if}

{#if articleLu}
  <LectureArticle
    article={articleLu}
    tableau={tableaux.find((t) => t.id === articleLu.boardId)?.name ?? null}
    groupe={groupes.find((g) => g.id === articleLu.groupId) ?? null}
    {aujourdHui}
    {peutFaire}
    {peutGerer}
    onFermer={() => (lu = null)}
    onMouvement={(sens) => (mouvement = { id: articleLu.id, sens })}
    onModifier={() => (edition = { article: articleLu })}
    onSupprimer={() => (aSupprimer = articleLu)}
  />
{/if}

{#if mouvement && articleEnMouvement}
  <Mouvement
    article={articleEnMouvement}
    sens={mouvement.sens}
    onFermer={() => (mouvement = null)}
    onFait={() => ((mouvement = null), void charger())}
  />
{/if}

{#if edition && choisi}
  <FicheArticle
    article={edition.article}
    {tableaux}
    {groupes}
    tableauId={choisi}
    onFermer={() => (edition = null)}
    onEnregistre={() => ((edition = null), void charger())}
  />
{/if}

{#if aSupprimer}
  <button class="voile" aria-label="Annuler" onclick={() => (aSupprimer = null)}></button>
  <div class="boite" role="alertdialog" aria-label="Supprimer l’article">
    <h3>Supprimer « {aSupprimer.name} » ?</h3>
    <p class="muet">L’article et ses entrées et sorties disparaissent. On ne peut pas revenir en arrière.</p>
    <div class="boutons">
      <button onclick={() => (aSupprimer = null)}>Annuler</button>
      <button class="danger-plein" disabled={suppression} onclick={supprimer}><Icone nom="poubelle" taille={16} />Supprimer</button>
    </div>
  </div>
{/if}

{#if lecture}
  <button class="voile" aria-label="Fermer" onclick={() => (lecture = false)}></button>
  <form class="boite" aria-label="Lire un code-barres" onsubmit={chercherLeCode}>
    <h3>Lire un code-barres</h3>
    <label class="champ">
      <span class="muet">Avec une douchette, ou à la main : l’article trouvé s’ouvre sur « Sortie ».</span>
      <!-- svelte-ignore a11y_autofocus -->
      <input bind:value={code} autofocus autocomplete="off" inputmode="numeric" placeholder="3400930000007" oninput={() => (codeInconnu = false)} />
    </label>
    {#if codeInconnu}<div class="encadre alerte">Aucun article n’a ce code. Ajoutez-le dans la fiche d’un article (« Modifier »).</div>{/if}
    <div class="boutons">
      <button type="button" onclick={() => (lecture = false)}>Fermer</button>
      <button type="submit" class="primaire" disabled={!code.trim()}>Chercher</button>
    </div>
  </form>
{/if}

{#if ficheTableau}
  <FicheTableau
    tableau={ficheTableau.tableau}
    onFermer={() => (ficheTableau = null)}
    onEnregistre={(id) => {
      ficheTableau = null;
      if (id) choisi = id;
      void charger();
    }}
  />
{/if}

{#if gestionGroupes && tableau}
  <GroupesDuTableau {tableau} {groupes} {articles} onFermer={() => (gestionGroupes = false)} onChange={charger} />
{/if}

{#if sortie}
  <Sortie {tableaux} {articles} tableauId={choisi} onFermer={() => (sortie = false)} onValide={() => ((sortie = false), void charger())} />
{/if}

<svelte:window onkeydown={(e) => e.key === 'Escape' && ((aSupprimer = null), (lecture = false), (reglages = false))} />

<style>
  /* La colonne des tableaux (rendue par le cadre, à gauche de la page). */
  .tableaux h2 {
    margin: 4px 10px 14px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--gris);
  }

  .tableaux ul {
    list-style: none;
    margin: 0 0 8px;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .tableau {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 48px;
    padding: 6px 10px;
    border: none;
    border-radius: var(--rayon);
    background: transparent;
    text-align: left;
    color: var(--encre);
    font-weight: 500;
  }

  .tableau:hover {
    background: var(--surface);
  }

  .tableau.actif {
    background: var(--surface);
    box-shadow: inset 3px 0 0 var(--accent);
    font-weight: 700;
  }

  .tableau .nom {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .tableau .nombre {
    color: var(--gris);
    font-size: 13px;
    font-weight: 500;
  }

  .nouveau {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    border: none;
    background: transparent;
    color: var(--accent);
    font-weight: 500;
    padding: 8px 10px;
  }

  .nouveau:hover {
    background: var(--accent-doux);
  }

  /* Le titre de la page : l'image du tableau et son nom. */
  .titre {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .avec-icone {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  .carre {
    width: 40px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .menu-reglages {
    position: relative;
  }

  .voile-transparent {
    position: fixed;
    inset: 0;
    z-index: 9;
    border: none;
    background: transparent;
    cursor: default;
  }

  .menu {
    position: absolute;
    right: 0;
    top: calc(100% + 6px);
    z-index: 10;
    min-width: 220px;
    background: var(--surface);
    border: 1px solid var(--trait);
    border-radius: 8px;
    box-shadow: 0 12px 30px rgba(0, 0, 0, 0.14);
    padding: 6px;
    display: flex;
    flex-direction: column;
  }

  .menu button {
    display: flex;
    align-items: center;
    gap: 10px;
    border: none;
    background: transparent;
    text-align: left;
    font-weight: 500;
  }

  .menu button:hover {
    background: var(--surface-douce);
  }

  /* Les compteurs, qui filtrent. */
  .compteurs {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 22px;
  }

  .compteur {
    display: inline-flex;
    align-items: baseline;
    gap: 10px;
    min-width: 170px;
    padding: 12px 18px;
    border: 1px solid var(--trait);
    border-radius: 8px;
    background: var(--surface);
    color: var(--encre-douce);
    font-size: 16px;
    font-weight: 400;
    text-align: left;
  }

  .compteur b {
    font-size: 28px;
    line-height: 1;
    color: var(--accent);
  }

  .compteur.rouge b {
    color: var(--rouge);
  }

  .compteur.ambre b {
    color: var(--alerte);
  }

  .compteur.actif {
    border: 2px solid var(--accent);
    padding: 11px 17px;
  }

  .compteur.rouge.actif {
    border-color: var(--rouge);
  }

  .compteur.ambre.actif {
    border-color: var(--alerte);
  }

  /* Les articles, par groupe : pas de fond aux groupes, une couleur aux lignes qui demandent quelque chose. */
  .titre-groupe {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 18px 0 8px;
    font-size: 15px;
  }

  .titre-groupe:first-child {
    margin-top: 0;
  }

  .titre-groupe i {
    width: 4px;
    height: 18px;
    border-radius: 2px;
  }

  .titre-groupe .muet {
    font-size: 14px;
  }

  .rang {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 10px 14px;
    border-bottom: 1px solid var(--trait);
    border-radius: 2px;
  }

  .rang.rouge {
    background: var(--ligne-rouge);
    box-shadow: inset 3px 0 0 var(--rouge);
  }

  .rang.ambre {
    background: var(--ligne-ambre);
    box-shadow: inset 3px 0 0 var(--alerte);
  }

  button.article {
    flex: 1;
    min-width: 0;
    min-height: 0;
    padding: 0;
    border: none;
    background: transparent;
    text-align: left;
    display: flex;
    align-items: center;
    gap: 14px;
    color: inherit;
    font: inherit;
  }

  button.article:hover .nom {
    color: var(--accent);
  }

  .textes {
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  .textes .nom {
    font-size: 16px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .textes .detail {
    font-size: 14px;
    color: var(--gris);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .quantite {
    flex: 0 0 120px;
    color: var(--gris);
    font-size: 14px;
  }

  .quantite b {
    font-size: 19px;
    color: var(--encre);
  }

  .quantite .min {
    margin-left: 5px;
  }

  .quantite.rouge b {
    color: var(--rouge);
  }

  .etat {
    flex: 0 0 210px;
    font-size: 15px;
  }

  .etiquette {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 4px;
    font-weight: 600;
    font-size: 14px;
  }

  .etiquette.rouge {
    background: var(--rouge-doux);
    color: var(--rouge);
  }

  .etiquette.ambre {
    background: var(--alerte-fond);
    color: var(--alerte);
  }

  .gestes {
    flex: none;
    display: flex;
    gap: 8px;
    justify-content: flex-end;
  }

  .gestes button {
    min-height: 36px;
    padding: 0 12px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 14px;
  }

  .gestes .entree {
    border-color: var(--accent);
    color: var(--accent);
  }

  .gestes .poubelle {
    width: 36px;
    padding: 0;
    justify-content: center;
    margin-left: 8px;
  }

  .vide {
    padding: 16px 4px;
  }

  .vide-tout {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
  }

  /* Les petites boîtes : supprimer, lire un code. */
  .voile {
    position: fixed;
    inset: 0;
    z-index: 30;
    border: none;
    border-radius: 0;
    background: var(--voile);
  }

  .boite {
    position: fixed;
    z-index: 31;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    width: min(440px, calc(100vw - 32px));
    background: var(--surface);
    border: 1px solid var(--trait);
    border-radius: 8px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.22);
    padding: 22px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .boite h3 {
    margin: 0;
    font-size: 19px;
    overflow-wrap: anywhere;
  }

  .boite p {
    margin: 0;
  }

  .champ {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .boutons {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
  }

  .boutons .danger-plein {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  @media (max-width: 1100px) {
    .etat {
      flex-basis: 170px;
    }

    .gestes .libelle {
      display: none;
    }

    .gestes button {
      width: 38px;
      padding: 0;
      justify-content: center;
    }

    .gestes .poubelle {
      margin-left: 0;
    }
  }

  @media (max-width: 760px) {
    /* Sur téléphone, les tableaux passent en haut, en une rangée qui défile. */
    .tableaux {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .tableaux h2 {
      display: none;
    }

    .tableaux ul {
      flex-direction: row;
      margin: 0;
      gap: 6px;
    }

    .tableau {
      width: auto;
      white-space: nowrap;
      border: 1px solid var(--trait);
      min-height: 42px;
      padding: 4px 12px 4px 5px;
    }

    .tableau.actif {
      border-color: var(--accent);
      box-shadow: none;
      background: var(--accent-doux);
    }

    .tableau .nombre {
      display: none;
    }

    .nouveau {
      width: auto;
      white-space: nowrap;
    }

    .avec-icone .libelle {
      display: none;
    }

    .avec-icone {
      width: 40px;
      padding: 0;
      justify-content: center;
    }

    .compteurs {
      gap: 8px;
      flex-wrap: nowrap;
    }

    .compteur {
      min-width: 0;
      flex: 1;
      flex-direction: column;
      gap: 2px;
      padding: 10px 12px;
      font-size: 13px;
    }

    .compteur.actif {
      padding: 9px 11px;
    }

    .compteur b {
      font-size: 22px;
    }

    .rang {
      flex-wrap: wrap;
      gap: 8px 12px;
      padding: 10px;
    }

    button.article {
      flex-basis: 100%;
    }

    .quantite {
      flex: 0 0 auto;
      margin-left: 54px;
    }

    .etat {
      flex: 1;
      font-size: 13px;
    }

    .etiquette {
      font-size: 12px;
    }
  }
</style>
