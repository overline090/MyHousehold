<script lang="ts">
  import Graphique, { type Bande, type Repere, type Serie } from '../../lib/Graphique.svelte';
  import Icone from '../../lib/Icone.svelte';
  import { aller } from '../../lib/route.svelte';
  import {
    corpulence,
    imc,
    kg,
    moyenneDeLaSemaine,
    moyenneGlissante,
    poidsIdeal,
    poidsMaximum,
    poidsMinimum,
    type VueDeQuelquun,
  } from '../../lib/sante';

  let {
    vue,
    mineur,
    moi,
    maintenant,
    onPeser,
    onViser,
  }: {
    vue: NonNullable<VueDeQuelquun['weight']>;
    mineur: boolean;
    moi: boolean;
    maintenant: Date;
    onPeser: () => void;
    /** Choisir un poids visé depuis le poids de forme proposé. */
    onViser?: (kg: number) => void;
  } = $props();

  const CATEGORIES = {
    INSUFFISANCE: 'Insuffisance pondérale',
    NORMALE: 'Corpulence normale',
    SURPOIDS: 'Surpoids',
    OBESITE: 'Obésité',
  } as const;

  const TROIS_MOIS = 91 * 86_400_000;
  const pesees = $derived([...vue.weighings].sort((a, b) => a.at.localeCompare(b.at)));
  const recentes = $derived(pesees.filter((p) => maintenant.getTime() - new Date(p.at).getTime() <= TROIS_MOIS));
  const derniere = $derived(pesees.at(-1) ?? null);
  const semaine = $derived(moyenneDeLaSemaine(pesees, maintenant) ?? derniere?.kg ?? null);
  const evolution = $derived(recentes.length > 1 && semaine !== null ? semaine - recentes[0].kg : null);
  const tailles = $derived(pesees.filter((p) => p.waistCm !== null));
  const tourDeTaille = $derived(tailles.at(-1) ?? null);
  const ecartTaille = $derived(tailles.length > 1 && tourDeTaille ? tourDeTaille.waistCm! - tailles[0].waistCm! : null);

  /** L'IMC, le poids de forme : il faut avoir déclaré son sexe et sa taille, et être adulte. */
  const declare = $derived(!!vue.heightCm && !!vue.sex);
  const taille = $derived(vue.heightCm ?? null);
  const valeurImc = $derived(!mineur && declare && semaine !== null ? imc(semaine, taille!) : null);
  const forme = $derived(
    !mineur && declare
      ? { bas: poidsMinimum(taille!), haut: poidsMaximum(taille!), ideal: poidsIdeal(taille!, vue.sex ?? null) }
      : null,
  );

  /** La taille au moment d'une pesée : la mesure la plus récente avant, sinon celle du compte. */
  function tailleLe(iso: string): number | null {
    const avant = (vue.heights ?? []).filter((m) => m.at <= iso).at(-1);
    return avant?.cm ?? taille;
  }

  const debut = $derived(maintenant.getTime() - TROIS_MOIS);
  const lisse = $derived(moyenneGlissante(recentes));

  const seriesPoids = $derived<Serie[]>([
    { id: 'pesees', libelle: 'Pesées', trace: 'points', points: recentes.map((p) => ({ x: Date.parse(p.at), y: p.kg })) },
    ...(lisse.length > 1
      ? [{ id: 'moyenne', libelle: 'Moyenne sur 4 pesées', trace: 'ligne' as const, points: recentes.map((p, i) => ({ x: Date.parse(p.at), y: lisse[i] })) }]
      : []),
  ]);
  const reperesPoids = $derived<Repere[]>(vue.targetKg && !mineur ? [{ y: vue.targetKg, libelle: `Objectif ${kg(vue.targetKg, 1)}` }] : []);
  const bandesPoids = $derived<Bande[]>(forme ? [{ de: forme.bas, a: forme.haut, libelle: 'Poids de forme' }] : []);

  /** L'IMC de chaque pesée récente, sur la moyenne des quatre dernières. */
  const seriesImc = $derived.by((): Serie[] => {
    if (valeurImc === null) return [];
    const points = recentes.flatMap((p, i) => {
      const t = tailleLe(p.at);
      return t ? [{ x: Date.parse(p.at), y: Math.round(imc(lisse[i], t) * 10) / 10 }] : [];
    });
    return points.length ? [{ id: 'imc', libelle: 'IMC', trace: 'les-deux', points }] : [];
  });
  const bornesImc = $derived.by(() => {
    const v = seriesImc[0]?.points.map((p) => p.y) ?? [];
    return { bas: Math.min(17, ...v.map((x) => Math.floor(x - 1))), haut: Math.max(31, ...v.map((x) => Math.ceil(x + 1))) };
  });

  function quand(iso: string): string {
    const jours = Math.floor((maintenant.getTime() - new Date(iso).getTime()) / 86_400_000);
    if (jours === 0) return new Date(iso).getHours() < 12 ? 'ce matin' : 'aujourd’hui';
    if (jours === 1) return 'hier';
    return `le ${new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`;
  }

  const nombre = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
</script>

<div class="grille">
  <section class="carte">
    {#if semaine !== null}
      <div class="chiffres">
        <div><span class="muet">Moyenne de la semaine</span><strong>{kg(semaine)}</strong></div>
        {#if vue.targetKg && !mineur}<div><span class="muet">Objectif</span><strong>{kg(vue.targetKg, 1)}</strong></div>{/if}
        {#if evolution !== null}
          <div><span class="muet">En 3 mois</span><strong>{evolution > 0 ? '+ ' : evolution < 0 ? '− ' : ''}{kg(Math.abs(evolution))}</strong></div>
        {/if}
      </div>
      <Graphique
        titre="Courbe du poids sur trois mois, en kilos"
        series={seriesPoids}
        {debut}
        fin={maintenant.getTime()}
        unite="kg"
        reperes={reperesPoids}
        bandes={bandesPoids}
      />
      <p class="muet legende">
        <span class="pt"></span> pesées <span class="tr"></span> moyenne sur 4 pesées
        {#if forme}<span class="zone"></span> poids de forme{/if}
      </p>
      {#if derniere}
        <p class="muet">Dernière : {kg(derniere.kg)} {quand(derniere.at)}{derniere.source === 'HEALTH_CONNECT' ? ', par Health Connect' : ''}</p>
      {/if}
    {:else}
      <p class="muet">Aucune pesée pour l’instant.</p>
    {/if}
    {#if moi}<button class="primaire peser" onclick={onPeser}><Icone nom="plus" taille={17} /> Me peser</button>{/if}
  </section>

  <div class="colonne">
    {#if valeurImc !== null}
      <section class="carte">
        <h2>IMC</h2>
        <p><strong class="imc">{nombre(valeurImc)}</strong> {CATEGORIES[corpulence(valeurImc)]}</p>
        <p class="muet">{kg(semaine!)} pour {(taille! / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2 })} m</p>
        {#if vue.sporty}
          <div class="encadre douce">Avec du sport régulier, l’IMC ne distingue pas le muscle de la graisse : le tour de taille en dit plus.</div>
        {/if}
        {#if tourDeTaille}
          <p>Tour de taille : <strong>{tourDeTaille.waistCm} cm</strong>{#if ecartTaille}&nbsp;<span class="muet">({ecartTaille > 0 ? '+' : '−'} {Math.abs(ecartTaille)} cm)</span>{/if}</p>
        {/if}
      </section>
    {/if}

    {#if forme}
      <section class="carte">
        <h2>Poids de forme</h2>
        <p><strong class="fourchette">{nombre(forme.bas)} – {nombre(forme.haut)} kg</strong></p>
        <p class="muet">Une corpulence normale (IMC de 18,5 à 24,9) pour {taille} cm.</p>
        {#if forme.ideal !== null}
          <p>
            Poids conseillé : <strong>{kg(forme.ideal)}</strong>
            <span class="muet">— formule de Lorentz, {vue.sex === 'HOMME' ? 'homme' : 'femme'}</span>
          </p>
          {#if moi && onViser && vue.targetKg !== forme.ideal}
            <button class="gauche" onclick={() => onViser!(forme!.ideal!)}>Viser {kg(forme.ideal)}</button>
          {/if}
        {/if}
        {#if semaine !== null}
          <p class="muet">
            {semaine < forme.bas
              ? `${kg(forme.bas - semaine)} sous le poids de forme.`
              : semaine > forme.haut
                ? `${kg(semaine - forme.haut)} au-dessus du poids de forme.`
                : 'Vous êtes dans votre poids de forme.'}
          </p>
        {/if}
        <p class="muet petit">Des repères pour un adulte, pas un avis médical.</p>
      </section>
    {/if}

    {#if mineur}
      <section class="carte">
        <h2>Avant 18 ans</h2>
        <p class="muet">Ni objectif ni IMC d’adulte : seulement la courbe.</p>
      </section>
    {:else if !declare}
      <section class="carte">
        <h2>IMC et poids de forme</h2>
        {#if moi}
          <p class="muet">
            Indiquez votre {!vue.sex && !vue.heightCm ? 'sexe et votre taille' : !vue.sex ? 'sexe' : 'taille'} dans Mon compte pour voir
            votre IMC et votre poids de forme.
          </p>
          <button class="gauche" onclick={() => aller('/profil')}>Ouvrir Mon compte</button>
        {:else}
          <p class="muet">Sans sexe ni taille déclarés, pas d’IMC ni de poids de forme.</p>
        {/if}
      </section>
    {/if}
  </div>

  {#if seriesImc.length}
    <section class="carte large">
      <h2>IMC sur trois mois</h2>
      <Graphique
        titre="Courbe de l’IMC sur trois mois"
        series={seriesImc}
        {debut}
        fin={maintenant.getTime()}
        unite="IMC"
        bornes={bornesImc}
        bandes={[{ de: 18.5, a: 25, libelle: 'Corpulence normale' }]}
        reperes={[
          { y: 25, libelle: 'Surpoids' },
          { y: 30, libelle: 'Obésité' },
        ]}
        hauteur={200}
      />
      <p class="muet petit">
        Calculé sur la moyenne des 4 dernières pesées{(vue.heights ?? []).length ? ', avec la taille mesurée à ce moment-là' : ''}.
      </p>
    </section>
  {/if}
</div>

<style>
  .grille {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(260px, 1fr);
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
  .large {
    grid-column: 1 / -1;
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
  .legende {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  .pt {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--accent-trait);
  }
  .tr {
    width: 16px;
    height: 2px;
    background: var(--accent);
    margin-left: 10px;
  }
  .zone {
    width: 14px;
    height: 10px;
    background: var(--accent-doux);
    border: 1px solid var(--accent-trait);
    margin-left: 10px;
  }
  .imc {
    font-size: 28px;
    margin-right: 6px;
  }
  .fourchette {
    font-size: 22px;
  }
  .petit {
    font-size: 12px;
  }
  .peser {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .gauche {
    align-self: flex-start;
  }
</style>
