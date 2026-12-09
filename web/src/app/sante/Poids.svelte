<script lang="ts">
  import Icone from '../../lib/Icone.svelte';
  import { corpulence, imc, kg, moyenneDeLaSemaine, moyenneGlissante, type VueDeQuelquun } from '../../lib/sante';

  let {
    vue,
    mineur,
    moi,
    maintenant,
    onPeser,
  }: { vue: NonNullable<VueDeQuelquun['weight']>; mineur: boolean; moi: boolean; maintenant: Date; onPeser: () => void } = $props();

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
  const valeurImc = $derived(!mineur && vue.heightCm && semaine !== null ? imc(semaine, vue.heightCm) : null);
  const tailles = $derived(pesees.filter((p) => p.waistCm !== null));
  const taille = $derived(tailles.at(-1) ?? null);
  const ecartTaille = $derived(tailles.length > 1 && taille ? taille.waistCm! - tailles[0].waistCm! : null);

  // La courbe : trois mois de pesées, la moyenne sur quatre, et le poids visé en pointillés.
  const L = 560;
  const H = 200;
  const M = 28;
  const lisse = $derived(moyenneGlissante(recentes));
  const bornes = $derived.by(() => {
    const valeurs = [...recentes.map((p) => p.kg), ...(vue.targetKg && !mineur ? [vue.targetKg] : [])];
    if (valeurs.length === 0) return { bas: 0, haut: 1 };
    const bas = Math.floor(Math.min(...valeurs) - 0.5);
    const haut = Math.ceil(Math.max(...valeurs) + 0.5);
    return { bas, haut: haut === bas ? bas + 1 : haut };
  });
  const debut = $derived(maintenant.getTime() - TROIS_MOIS);
  const x = (iso: string) => M + ((new Date(iso).getTime() - debut) / TROIS_MOIS) * (L - 2 * M);
  const y = (v: number) => H - M - ((v - bornes.bas) / (bornes.haut - bornes.bas)) * (H - 2 * M);

  function quand(iso: string): string {
    const jours = Math.floor((maintenant.getTime() - new Date(iso).getTime()) / 86_400_000);
    if (jours === 0) return new Date(iso).getHours() < 12 ? 'ce matin' : 'aujourd’hui';
    if (jours === 1) return 'hier';
    return `le ${new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`;
  }
</script>

<div class="grille">
  <section class="carte">
    {#if semaine !== null}
      <div class="chiffres">
        <div><span class="muet">Moyenne de la semaine</span><strong>{kg(semaine)}</strong></div>
        {#if vue.targetKg && !mineur}<div><span class="muet">Objectif</span><strong>{kg(vue.targetKg, 0)}</strong></div>{/if}
        {#if evolution !== null}
          <div><span class="muet">En 3 mois</span><strong>{evolution > 0 ? '+ ' : evolution < 0 ? '− ' : ''}{kg(Math.abs(evolution))}</strong></div>
        {/if}
      </div>
      <svg viewBox="0 0 {L} {H}" class="courbe" role="img" aria-label="Courbe du poids sur trois mois">
        {#if vue.targetKg && !mineur}
          <line x1={M} x2={L - M} y1={y(vue.targetKg)} y2={y(vue.targetKg)} class="vise" />
          <text x={L - M} y={y(vue.targetKg) - 6} text-anchor="end" class="etiquette">{kg(vue.targetKg, 0)}</text>
        {/if}
        <text x={4} y={y(bornes.haut) + 4} class="etiquette">{bornes.haut}</text>
        <text x={4} y={y(bornes.bas) + 4} class="etiquette">{bornes.bas}</text>
        {#each recentes as p (p.id)}<circle cx={x(p.at)} cy={y(p.kg)} r="3.5" class="point" />{/each}
        {#if lisse.length > 1}
          <polyline points={recentes.map((p, i) => `${x(p.at)},${y(lisse[i])}`).join(' ')} class="lisse" />
        {/if}
      </svg>
      <p class="muet legende"><span class="pt"></span> pesées <span class="tr"></span> moyenne sur 4 pesées</p>
      {#if derniere}
        <p class="muet">Dernière : {kg(derniere.kg)} {quand(derniere.at)}{derniere.source === 'HEALTH_CONNECT' ? ', par Health Connect' : ''}</p>
      {/if}
    {:else}
      <p class="muet">Aucune pesée pour l’instant.</p>
    {/if}
    {#if moi}<button class="primaire peser" onclick={onPeser}><Icone nom="plus" taille={17} /> Me peser</button>{/if}
  </section>

  {#if valeurImc !== null}
    <section class="carte">
      <h2>IMC</h2>
      <p><strong class="imc">{valeurImc.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}</strong> {CATEGORIES[corpulence(valeurImc)]}</p>
      <p class="muet">{kg(semaine!)} pour {(vue.heightCm! / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2 })} m</p>
      {#if vue.sporty}
        <div class="encadre douce">Avec du sport régulier, l’IMC ne distingue pas le muscle de la graisse : le tour de taille en dit plus.</div>
      {/if}
      {#if taille}
        <p>Tour de taille : <strong>{taille.waistCm} cm</strong>{#if ecartTaille}&nbsp;<span class="muet">({ecartTaille > 0 ? '+' : '−'} {Math.abs(ecartTaille)} cm)</span>{/if}</p>
      {/if}
    </section>
  {:else if mineur}
    <section class="carte">
      <h2>Avant 18 ans</h2>
      <p class="muet">Ni objectif ni IMC d’adulte : seulement la courbe.</p>
    </section>
  {:else if moi && !vue.heightCm}
    <section class="carte">
      <h2>IMC</h2>
      <p class="muet">Indiquez votre taille dans l’objectif de poids (⚙) pour voir votre IMC.</p>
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
  .carte {
    display: flex;
    flex-direction: column;
    gap: 12px;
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
  .courbe {
    width: 100%;
    height: auto;
  }
  .point {
    fill: var(--accent-trait);
  }
  .lisse {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2.5;
  }
  .vise {
    stroke: var(--gris);
    stroke-dasharray: 5 5;
  }
  .etiquette {
    fill: var(--gris);
    font-size: 12px;
  }
  .legende {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .pt {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--accent-trait);
  }
  .tr {
    width: 16px;
    height: 3px;
    background: var(--accent);
    margin-left: 10px;
  }
  .imc {
    font-size: 28px;
    margin-right: 6px;
  }
  .peser {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
</style>
