<script lang="ts">
  import Icone from '../../lib/Icone.svelte';
  import { api } from '../../lib/session.svelte';
  import CodeBarres from './CodeBarres.svelte';
  import { dateCourte, imageDeLArticle, peremptionEnClair, type Article, type Groupe, type Mouvement } from './donnees';
  import Vignette from './Vignette.svelte';

  /**
   * La fiche d'un article, à lire : le stock, les entrées et sorties, la
   * péremption, le code-barres, le lien pour racheter et le détail. Le
   * crayon ouvre la fiche à modifier.
   */
  let {
    article,
    tableau,
    groupe,
    aujourdHui,
    peutFaire,
    peutGerer,
    onFermer,
    onMouvement,
    onModifier,
    onSupprimer,
  }: {
    article: Article;
    tableau: string | null;
    groupe: Groupe | null;
    aujourdHui: string;
    peutFaire: boolean;
    peutGerer: boolean;
    onFermer: () => void;
    onMouvement: (sens: 'entree' | 'sortie') => void;
    onModifier: () => void;
    onSupprimer: () => void;
  } = $props();

  let historique = $state<Mouvement[] | null>(null);
  $effect(() => {
    // Se recharge après chaque entrée ou sortie : l'article change de date.
    void article.updatedAt;
    const id = article.id;
    let annule = false;
    void api<Mouvement[]>(`/stock/items/${id}/movements`)
      .then((m) => !annule && (historique = m))
      .catch(() => !annule && (historique = []));
    return () => {
      annule = true;
    };
  });

  const peremption = $derived(article.expiresOn ? peremptionEnClair(article.expiresOn, aujourdHui) : null);
  const site = $derived.by(() => {
    if (!article.link) return null;
    try {
      return new URL(article.link).hostname.replace(/^www\./, '');
    } catch {
      return article.link;
    }
  });

  function quand(iso: string): string {
    const d = new Date(iso);
    const jour = (x: Date) => x.toISOString().slice(0, 10);
    const hier = new Date(Date.now() - 86_400_000);
    if (jour(d) === jour(new Date())) return `aujourd’hui, ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
    if (jour(d) === jour(hier)) return 'hier';
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  }
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onFermer()} />

<button class="voile" aria-label="Fermer" onclick={onFermer}></button>
<aside class="volet" aria-label={article.name}>
  <div class="tete">
    <Vignette icon={article.icon} color={article.color} image={imageDeLArticle(article)} taille={56} />
    <div class="nom">
      <h2>{article.name}</h2>
      <span class="muet">{[tableau, groupe?.name].filter(Boolean).join(' · ')}</span>
    </div>
    <button class="fermer" aria-label="Fermer" onclick={onFermer}><Icone nom="fermer" taille={18} /></button>
  </div>

  <div class="corps">
    <div class="stock" class:rouge={article.toBuy}>
      <b>{article.quantity}</b><span>en stock</span>
      {#if article.minimum !== null}
        <span class="minimum">Minimum<b>{article.minimum}</b></span>
      {/if}
    </div>

    <div class="gestes">
      {#if peutFaire}
        <button class="primaire" onclick={() => onMouvement('entree')}><Icone nom="entree" taille={17} />Entrée…</button>
        <button class="contour" disabled={article.quantity === 0} onclick={() => onMouvement('sortie')}><Icone nom="sortie" taille={17} />Sortie…</button>
      {/if}
      {#if peutGerer}
        <button onclick={onModifier}><Icone nom="crayon" taille={16} />Modifier</button>
        <button class="danger-plein carre" aria-label="Supprimer l’article" title="Supprimer" onclick={onSupprimer}><Icone nom="poubelle" taille={17} /></button>
      {/if}
    </div>

    <dl>
      <div class="rangee">
        <dt>Péremption</dt>
        <dd>
          {#if article.expiresOn && peremption}
            {#if peremption.alerte}
              <span class="etiquette" class:rouge={article.expired}>{dateCourte(article.expiresOn)} · {peremption.texte.toLowerCase()}</span>
            {:else}{dateCourte(article.expiresOn)}{/if}
          {:else}<span class="muet">—</span>{/if}
        </dd>
      </div>
      {#if article.barcode}
        <div class="rangee bloc"><CodeBarres code={article.barcode} /></div>
      {/if}
      {#if article.link}
        <div class="rangee">
          <dt>Racheter</dt>
          <dd><a href={article.link} target="_blank" rel="noopener noreferrer"><Icone nom="lien" taille={15} />{site}</a></dd>
        </div>
      {/if}
    </dl>

    <section>
      <h3>Détail</h3>
      {#if article.detail}
        <p class="detail" style:border-left-color={article.color ?? 'var(--accent)'}>{article.detail}</p>
      {:else}
        <p class="muet">{peutGerer ? 'Rien pour l’instant — « Modifier » pour en écrire un.' : 'Rien pour l’instant.'}</p>
      {/if}
    </section>

    <section>
      <h3>Entrées et sorties</h3>
      {#if historique === null}
        <p class="muet">…</p>
      {:else if !historique.length}
        <p class="muet">Aucune pour l’instant.</p>
      {:else}
        <ul class="historique">
          {#each historique as m (m.id)}
            <li>
              <b class:sortie={m.delta < 0}>{m.delta > 0 ? `+${m.delta}` : `−${-m.delta}`}</b>
              <span>{[m.actor?.firstName ?? 'Quelqu’un', quand(m.createdAt), m.note ? `« ${m.note} »` : null].filter(Boolean).join(' · ')}</span>
            </li>
          {/each}
        </ul>
      {/if}
    </section>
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

  .volet {
    position: fixed;
    z-index: 21;
    top: 0;
    right: 0;
    bottom: 0;
    width: min(560px, 100vw);
    background: var(--surface);
    border-left: 1px solid var(--trait);
    box-shadow: -16px 0 40px rgba(0, 0, 0, 0.14);
    display: flex;
    flex-direction: column;
  }

  .tete {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 22px 26px;
    border-bottom: 1px solid var(--trait);
  }

  .nom {
    flex: 1;
    min-width: 0;
  }

  .nom h2 {
    margin: 0 0 2px;
    font-size: 22px;
    overflow-wrap: anywhere;
  }

  .fermer {
    width: 40px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .corps {
    flex: 1;
    overflow: auto;
    padding: 22px 26px 30px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .stock {
    display: flex;
    align-items: baseline;
    gap: 14px;
    border: 1px solid var(--trait);
    border-radius: 8px;
    padding: 18px 22px;
  }

  .stock > b {
    font-size: 40px;
    line-height: 1;
  }

  .stock.rouge > b {
    color: var(--rouge);
  }

  .stock > span {
    color: var(--encre-douce);
  }

  .stock .minimum {
    margin-left: auto;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;
    font-size: 14px;
    color: var(--gris);
  }

  .stock .minimum b {
    color: var(--encre);
    font-size: 17px;
  }

  .gestes {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
  }

  .gestes button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    flex: 1;
    white-space: nowrap;
  }

  .gestes button.carre {
    flex: 0 0 44px;
    padding: 0;
  }

  .gestes .contour {
    border-color: var(--accent);
    color: var(--accent);
    font-weight: 600;
  }

  dl {
    margin: 0;
  }

  .rangee {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 12px 0;
    border-bottom: 1px solid var(--trait);
  }

  .rangee.bloc {
    display: block;
  }

  dt {
    color: var(--gris);
    font-size: 14px;
  }

  dd {
    margin: 0;
    text-align: right;
  }

  dd a {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--accent);
    text-decoration: none;
    font-weight: 500;
  }

  .etiquette {
    display: inline-block;
    padding: 3px 9px;
    border-radius: 4px;
    background: var(--alerte-fond);
    color: var(--alerte);
    font-weight: 600;
    font-size: 14px;
  }

  .etiquette.rouge {
    background: var(--rouge-doux);
    color: var(--rouge);
  }

  h3 {
    margin: 0 0 10px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--gris);
  }

  .detail {
    margin: 0;
    padding: 12px 16px;
    background: var(--surface-douce);
    border-left: 3px solid var(--accent);
    border-radius: 0 var(--rayon) var(--rayon) 0;
    white-space: pre-line;
    line-height: 1.55;
  }

  .historique {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 9px;
  }

  .historique li {
    display: flex;
    gap: 12px;
    font-size: 14px;
    color: var(--encre-douce);
  }

  .historique b {
    flex: 0 0 30px;
    text-align: right;
    color: var(--accent);
  }

  .historique b.sortie {
    color: var(--rouge);
  }

  @media (max-width: 760px) {
    .tete,
    .corps {
      padding-left: 16px;
      padding-right: 16px;
    }
  }
</style>
