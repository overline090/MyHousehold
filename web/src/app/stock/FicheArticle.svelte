<script lang="ts">
  import { ApiError } from '../../lib/api';
  import Icone from '../../lib/Icone.svelte';
  import { api } from '../../lib/session.svelte';
  import { imageDeLArticle, type Article, type Groupe, type Tableau } from './donnees';
  import ChoixCouleur from '../../lib/ChoixCouleur.svelte';
  import ChoixIcone from '../../lib/ChoixIcone.svelte';
  import { ecrireIcone, lireIcone, texteValide, type SorteDIcone } from '../../lib/icones';
  import { COULEURS_STOCK } from './icones';
  import Vignette from './Vignette.svelte';

  /**
   * La fiche d'un article, à remplir : image, nom, minimum, péremption,
   * lien, code-barres, détail. La quantité ne s'y saisit qu'à la création :
   * ensuite, elle change par les entrées et les sorties déclarées.
   */
  let {
    article,
    tableaux,
    groupes,
    tableauId,
    onFermer,
    onEnregistre,
  }: {
    article: Article | null;
    tableaux: Tableau[];
    groupes: Groupe[];
    tableauId: string;
    onFermer: () => void;
    onEnregistre: () => void;
  } = $props();

  /* svelte-ignore state_referenced_locally */
  const depart = article;
  /* svelte-ignore state_referenced_locally */
  let tableau = $state(depart?.boardId ?? tableauId);
  let groupe = $state<string>(depart?.groupId ?? '');
  const groupesDuTableau = $derived(groupes.filter((g) => g.boardId === tableau));
  // Changer de tableau : le groupe de l'ancien ne vaut plus.
  $effect(() => {
    if (groupe && !groupesDuTableau.some((g) => g.id === groupe)) groupe = '';
  });

  const lue = lireIcone(depart?.icon, 'boite');
  let sorteImage = $state<SorteDIcone>(depart?.hasImage ? 'image' : depart ? lue.sorte : 'icone');
  let icone = $state(lue.icone);
  let texte = $state(lue.texte);
  let couleur = $state(depart?.color ?? COULEURS_STOCK[0]);
  let fichier = $state<File | null>(null);
  let entree = $state<HTMLInputElement>();
  let nom = $state(depart?.name ?? '');
  let code = $state(depart?.barcode ?? '');
  let quantite = $state(depart?.quantity ?? 1);
  let avecMinimum = $state(depart ? depart.minimum !== null : false);
  let minimum = $state(depart?.minimum ?? 1);
  let avecPeremption = $state(!!depart?.expiresOn);
  let peremption = $state(depart?.expiresOn ?? '');
  let avecLien = $state(!!depart?.link);
  let lien = $state(depart?.link ?? '');
  let detail = $state(depart?.detail ?? '');
  let erreur = $state<string | null>(null);
  let envoi = $state(false);

  async function enregistrer(e: SubmitEvent) {
    e.preventDefault();
    envoi = true;
    erreur = null;
    const corps = {
      boardId: tableau,
      groupId: groupe || null,
      barcode: code.trim() || null,
      name: nom.trim(),
      icon: ecrireIcone(sorteImage, icone, texte),
      color: couleur,
      ...(depart ? {} : { quantity: quantite }),
      minimum: avecMinimum ? minimum : null,
      expiresOn: avecPeremption && peremption ? peremption : null,
      link: avecLien && lien.trim() ? lien.trim() : null,
      detail: detail.trim() || null,
    };
    try {
      const a = await api<Article>(depart ? `/stock/items/${depart.id}` : '/stock/items', {
        method: depart ? 'PATCH' : 'POST',
        body: JSON.stringify(corps),
      });
      if (sorteImage === 'image' && fichier) {
        const f = new FormData();
        f.append('file', fichier);
        await api(`/stock/items/${a.id}/image`, { method: 'PUT', body: f });
      } else if (sorteImage !== 'image' && depart?.hasImage) {
        await api(`/stock/items/${a.id}/image`, { method: 'DELETE' });
      }
      onEnregistre();
    } catch (err) {
      erreur = err instanceof ApiError ? err.message : 'Le serveur ne répond pas.';
    } finally {
      envoi = false;
    }
  }

  const apercu = $derived(fichier ? URL.createObjectURL(fichier) : null);
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onFermer()} />

<button class="voile" aria-label="Fermer" onclick={onFermer}></button>
<form class="panneau" onsubmit={enregistrer} aria-label={depart ? depart.name : 'Nouvel article'}>
  <div class="tete-panneau">
    {#if apercu}
      <img class="apercu" src={apercu} alt="" />
    {:else}
      <Vignette icon={ecrireIcone(sorteImage, icone, texte)} color={couleur} image={sorteImage === 'image' && depart ? imageDeLArticle(depart) : null} taille={44} />
    {/if}
    <h3>{depart ? nom || '…' : 'Nouvel article'}</h3>
    <button type="button" class="fermer" aria-label="Fermer" onclick={onFermer}><Icone nom="fermer" taille={18} /></button>
  </div>

  <div class="corps-panneau">
    <div class="champ">
      <span>Image</span>
      <ChoixIcone bind:sorte={sorteImage} bind:icone bind:texte onImporter={() => entree?.click()} />
      <input bind:this={entree} type="file" accept="image/*" hidden onchange={(e) => (fichier = (e.currentTarget as HTMLInputElement).files?.[0] ?? null)} />
      {#if sorteImage === 'icone' || sorteImage === 'perso'}
        <ChoixCouleur bind:valeur={couleur} couleurs={COULEURS_STOCK} />
      {/if}
    </div>

    <label>Nom<input bind:value={nom} required maxlength="80" placeholder="Café en grains" /></label>

    {#if tableaux.length > 1}
      <label>
        Tableau
        <select bind:value={tableau}>
          {#each tableaux as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
        </select>
      </label>
    {/if}

    <label>
      Code-barres ou QR code
      <input bind:value={code} maxlength="200" placeholder="Facultatif — 3401060145128" autocomplete="off" />
      <span class="aide">Scanné (dans l’app, ou avec une douchette sur le site), il ouvre « Sortie » pour cet article.</span>
    </label>

    {#if groupesDuTableau.length}
      <label>
        Groupe
        <select bind:value={groupe}>
          <option value="">Sans groupe</option>
          {#each groupesDuTableau as g (g.id)}<option value={g.id}>{g.name}</option>{/each}
        </select>
      </label>
    {/if}

    <div class="deux">
      {#if !depart}
        <label>
          Quantité de départ
          <input type="number" min="0" step="1" bind:value={quantite} />
        </label>
      {/if}
      <div class="champ">
        <label class="interrupteur"><input type="checkbox" bind:checked={avecMinimum} /> Minimum</label>
        {#if avecMinimum}<input type="number" min="0" bind:value={minimum} aria-label="Minimum" />{/if}
      </div>
    </div>

    <div class="champ">
      <label class="interrupteur"><input type="checkbox" bind:checked={avecPeremption} /> Date de péremption</label>
      {#if avecPeremption}<input type="date" bind:value={peremption} aria-label="Date de péremption" />{/if}
    </div>

    <div class="champ">
      <label class="interrupteur"><input type="checkbox" bind:checked={avecLien} /> Lien pour en racheter</label>
      {#if avecLien}<input type="url" bind:value={lien} placeholder="https://…" aria-label="Lien" />{/if}
    </div>

    <label>Détail<textarea bind:value={detail} rows="5" maxlength="500" placeholder="Facultatif — posologie, où le ranger, pour qui…"></textarea></label>

    {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
  </div>

  <div class="pied-panneau">
    <span class="espace"></span>
    <button type="button" onclick={onFermer}>Annuler</button>
    <button type="submit" class="primaire" disabled={envoi || !nom.trim() || (sorteImage === 'perso' && !texteValide(texte.trim()))}>Enregistrer</button>
  </div>
</form>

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
    padding: 14px 20px;
    border-bottom: 1px solid var(--trait);
  }

  .tete-panneau h3 {
    flex: 1;
    font-size: 17px;
  }

  .apercu {
    width: 44px;
    height: 44px;
    border-radius: 8px;
    object-fit: cover;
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
    gap: 14px;
    border: none;
    margin: 0;
    min-width: 0;
  }

  .pied-panneau {
    display: flex;
    gap: 10px;
    padding: 14px 20px;
    border-top: 1px solid var(--trait);
  }

  .espace {
    flex: 1;
  }

  label,
  .champ {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
    color: var(--encre-douce);
    flex: 1;
  }

  label.interrupteur {
    flex-direction: row;
    align-items: center;
    gap: 8px;
    flex: none;
  }

  label.interrupteur input {
    width: 18px;
    height: 18px;
    min-height: 0;
    accent-color: var(--accent);
  }

  .deux {
    display: flex;
    gap: 14px;
  }

  textarea {
    font: inherit;
    font-weight: 400;
  }
  .aide {
    font-size: 12px;
    font-weight: 400;
    color: var(--gris);
  }
</style>
