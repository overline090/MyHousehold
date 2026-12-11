<script lang="ts">
  import { ApiError } from '../../lib/api';
  import Graphique, { type Serie } from '../../lib/Graphique.svelte';
  import Icone from '../../lib/Icone.svelte';
  import { api } from '../../lib/session.svelte';
  import type { MesureTaille, VueDeQuelquun } from '../../lib/sante';

  /**
   * Le suivi de taille : les mesures datées et leur courbe. Surtout utile
   * pour un enfant qui grandit ; les courbes de croissance en percentiles
   * viendront s'y ajouter.
   */
  let {
    vue,
    moi,
    maintenant,
    onMesurer,
    onChange,
  }: {
    vue: NonNullable<VueDeQuelquun['weight']>;
    moi: boolean;
    maintenant: Date;
    onMesurer: () => void;
    onChange: () => void;
  } = $props();

  const mesures = $derived<MesureTaille[]>([...(vue.heights ?? [])].sort((a, b) => a.at.localeCompare(b.at)));
  const derniere = $derived(mesures.at(-1) ?? null);
  const premiere = $derived(mesures[0] ?? null);
  const UN_AN = 365 * 86_400_000;
  // Au moins un an de large : une seule mesure ne fait pas une courbe illisible.
  const debut = $derived(Math.min(premiere ? Date.parse(premiere.at) - 15 * 86_400_000 : Infinity, maintenant.getTime() - UN_AN));
  const series = $derived<Serie[]>([
    { id: 'taille', libelle: 'Taille', trace: 'les-deux', points: mesures.map((m) => ({ x: Date.parse(m.at), y: m.cm })) },
  ]);

  let aSupprimer = $state<string | null>(null);
  let erreur = $state<string | null>(null);

  async function supprimer(id: string) {
    if (aSupprimer !== id) {
      aSupprimer = id;
      return;
    }
    try {
      await api(`/sante/heights/${id}`, { method: 'DELETE' });
      aSupprimer = null;
      onChange();
    } catch (e) {
      erreur = e instanceof ApiError ? e.message : 'Le serveur ne répond pas.';
    }
  }

  const cm = (v: number) => `${v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} cm`;
  const date = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
</script>

<div class="grille">
  <section class="carte">
    {#if derniere}
      <div class="chiffres">
        <div><span class="muet">Dernière mesure</span><strong>{cm(derniere.cm)}</strong></div>
        {#if premiere && premiere.id !== derniere.id}
          <div>
            <span class="muet">Depuis le {date(premiere.at)}</span>
            <strong>{derniere.cm - premiere.cm >= 0 ? '+ ' : '− '}{cm(Math.abs(derniere.cm - premiere.cm))}</strong>
          </div>
        {/if}
      </div>
      <Graphique titre="Courbe de la taille, en centimètres" {series} {debut} fin={maintenant.getTime()} unite="cm" />
    {:else}
      <p class="muet">Aucune mesure pour l’instant.{vue.heightCm ? ` Taille déclarée : ${cm(vue.heightCm)}.` : ''}</p>
    {/if}
    {#if moi}<button class="primaire mesurer" onclick={onMesurer}><Icone nom="plus" taille={17} /> Me mesurer</button>{/if}
  </section>

  <div class="colonne">
    {#if mesures.length}
      <section class="carte">
        <h2>Mesures</h2>
        {#if erreur}<div class="encadre alerte">{erreur}</div>{/if}
        <ul class="mesures">
          {#each [...mesures].reverse() as m (m.id)}
            <li>
              <span>{date(m.at)}</span>
              <b>{cm(m.cm)}</b>
              {#if moi}
                <button class="lien" class:confirmer={aSupprimer === m.id} onclick={() => supprimer(m.id)}>
                  {aSupprimer === m.id ? 'Supprimer pour de bon' : 'Supprimer'}
                </button>
              {/if}
            </li>
          {/each}
        </ul>
      </section>
    {/if}
    <section class="carte">
      <h2>Courbes de croissance</h2>
      <p class="muet">
        Bientôt : la courbe comparée aux repères de croissance (percentiles) selon l’âge et le sexe, pour suivre un enfant
        qui grandit.
      </p>
    </section>
  </div>
</div>

<style>
  .grille {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(240px, 1fr);
    gap: 16px;
    align-items: start;
  }
  @media (max-width: 900px) {
    .grille {
      grid-template-columns: 1fr;
    }
  }
  .colonne {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
  }
  .carte {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }
  h2 {
    font-size: 16px;
  }
  .chiffres {
    display: flex;
    gap: 28px;
    flex-wrap: wrap;
  }
  .chiffres div {
    display: flex;
    flex-direction: column;
  }
  .chiffres strong {
    font-size: 24px;
  }
  .mesurer {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .mesures {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
  }
  .mesures li {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 0;
    border-bottom: 1px solid var(--trait);
    font-size: 14px;
  }
  .mesures li span {
    flex: 1;
  }
  .lien {
    min-height: 0;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--gris);
    font-size: 13px;
  }
  .lien.confirmer {
    color: var(--rouge);
    font-weight: 600;
  }
</style>
