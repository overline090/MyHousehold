<script lang="ts" module>
  export interface Point {
    /** L'instant, en millisecondes. */
    x: number;
    y: number;
  }

  export interface Serie {
    id: string;
    libelle: string;
    points: Point[];
    /** points : des pastilles ; ligne : un trait ; les deux : un trait et ses pastilles. */
    trace: 'points' | 'ligne' | 'les-deux';
    /** Une couleur CSS ; par défaut l'accent. */
    couleur?: string;
  }

  /** Un repère horizontal : un objectif, un seuil. */
  export interface Repere {
    y: number;
    libelle: string;
  }

  /** Une zone horizontale, de `de` à `a` : la corpulence normale, par exemple. */
  export interface Bande {
    de: number;
    a: number;
    libelle: string;
    /** Une couleur CSS, en fond léger ; sans couleur, celle de l'accent. */
    couleur?: string;
  }
</script>

<script lang="ts">
  /**
   * Une courbe dans le temps, avec ses valeurs sur les deux axes : les
   * graduations du bas disent la date, celles de gauche la valeur. Un
   * survol (ou un appui) montre le point le plus proche.
   */
  let {
    series,
    debut,
    fin,
    unite,
    decimales = 1,
    reperes = [],
    bandes = [],
    bornes,
    hauteur = 220,
    titre,
  }: {
    series: Serie[];
    debut: number;
    fin: number;
    /** « kg », « cm », ou vide pour l'IMC. */
    unite: string;
    decimales?: number;
    reperes?: Repere[];
    bandes?: Bande[];
    /** Des bornes imposées ; sinon, elles suivent les valeurs. */
    bornes?: { bas: number; haut: number };
    hauteur?: number;
    titre: string;
  } = $props();

  // Le dessin prend la largeur réelle de sa place : les textes restent à
  // 12 px, sur un téléphone comme dans une carte large.
  let largeur = $state(0);
  const L = $derived(Math.max(280, largeur || 600));
  const G = 46; // marge gauche : les valeurs
  const D = 14;
  const H_ = 24; // marge haute : l'unité, au-dessus des valeurs
  const B = 30; // marge basse : les dates
  const H = $derived(hauteur);

  /** Un pas « rond » (1, 2, 5 × 10ⁿ) qui donne environ `n` graduations. */
  function pasRond(etendue: number, n: number): number {
    const brut = etendue / Math.max(1, n);
    const puissance = 10 ** Math.floor(Math.log10(brut));
    const r = brut / puissance;
    return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10) * puissance;
  }

  const echelle = $derived.by(() => {
    const valeurs = [
      ...series.flatMap((s) => s.points.map((p) => p.y)),
      ...reperes.map((r) => r.y),
    ];
    let bas = bornes?.bas ?? (valeurs.length ? Math.min(...valeurs) : 0);
    let haut = bornes?.haut ?? (valeurs.length ? Math.max(...valeurs) : 1);
    if (haut - bas < 1e-9) {
      bas -= 1;
      haut += 1;
    }
    const pas = pasRond(haut - bas, 4);
    bas = Math.floor(bas / pas) * pas;
    haut = Math.ceil(haut / pas) * pas;
    if (!bornes) {
      // Un peu d'air au-dessus et au-dessous des points.
      if (valeurs.length && Math.min(...valeurs) - bas < pas * 0.15) bas -= pas;
      if (valeurs.length && haut - Math.max(...valeurs) < pas * 0.15) haut += pas;
    }
    const graduations: number[] = [];
    for (let v = bas; v <= haut + pas / 1e6; v += pas) graduations.push(Math.round(v * 1e6) / 1e6);
    return { bas, haut, pas, graduations };
  });

  const x = (t: number) => G + ((t - debut) / Math.max(1, fin - debut)) * (L - G - D);
  const y = (v: number) => H - B - ((v - echelle.bas) / (echelle.haut - echelle.bas)) * (H - B - H_);

  const JOUR = 86_400_000;
  const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

  /** Les dates du bas : chaque semaine, chaque mois ou chaque année selon la durée montrée. */
  const dates = $derived.by(() => {
    const etendue = fin - debut;
    const d = new Date(debut);
    const marques: { t: number; texte: string }[] = [];
    if (etendue <= 21 * JOUR) {
      const pas = etendue <= 8 * JOUR ? 1 : 3;
      d.setHours(0, 0, 0, 0);
      for (let t = d.getTime() + JOUR; t <= fin; t += pas * JOUR) {
        const j = new Date(t);
        marques.push({ t, texte: `${j.getDate()} ${MOIS_COURTS[j.getMonth()]}` });
      }
    } else if (etendue <= 120 * JOUR) {
      // Les lundis, une semaine sur deux au-delà de deux mois.
      const pas = etendue > 63 * JOUR ? 14 : 7;
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
      for (let t = d.getTime(); t <= fin; t += pas * JOUR) {
        const j = new Date(t);
        marques.push({ t, texte: `${j.getDate()} ${MOIS_COURTS[j.getMonth()]}` });
      }
    } else if (etendue <= 3 * 365 * JOUR) {
      const pas = etendue > 400 * JOUR ? 3 : etendue > 200 * JOUR ? 2 : 1;
      const m = new Date(d.getFullYear(), d.getMonth() + 1, 1);
      while (m.getTime() <= fin) {
        // Sur plus de dix mois, chaque date dit son année : « juin 25 », « juin 26 ».
        const annee = etendue > 300 * JOUR ? ` ${String(m.getFullYear()).slice(2)}` : '';
        const janvier = m.getMonth() === 0 && !annee;
        marques.push({ t: m.getTime(), texte: janvier ? String(m.getFullYear()) : MOIS_COURTS[m.getMonth()] + annee });
        m.setMonth(m.getMonth() + pas);
      }
    } else {
      const a = new Date(d.getFullYear() + 1, 0, 1);
      const pas = Math.ceil(etendue / (365 * JOUR) / 6);
      while (a.getTime() <= fin) {
        marques.push({ t: a.getTime(), texte: String(a.getFullYear()) });
        a.setFullYear(a.getFullYear() + pas);
      }
    }
    // Pas plus d'une date tous les 56 px : on en saute si besoin.
    const place = (L - G - D) / 64;
    const saut = Math.max(1, Math.ceil(marques.length / Math.max(1, place)));
    return marques.filter((_, i) => i % saut === 0);
  });

  const nombre = (v: number, n = decimales) => v.toLocaleString('fr-FR', { maximumFractionDigits: n });
  const decimalesAxe = $derived(echelle.pas >= 1 ? 0 : echelle.pas >= 0.1 ? 1 : 2);

  // Le point survolé : le plus proche du pointeur, toutes séries confondues.
  let survol = $state<{ serie: Serie; p: Point } | null>(null);
  let svg = $state<SVGSVGElement>();

  function suivre(e: PointerEvent) {
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * L;
    const py = ((e.clientY - r.top) / r.height) * H;
    let meilleur: { serie: Serie; p: Point; d: number } | null = null;
    for (const s of series) {
      for (const p of s.points) {
        const d = Math.hypot(x(p.x) - px, (y(p.y) - py) / 2);
        if (!meilleur || d < meilleur.d) meilleur = { serie: s, p, d };
      }
    }
    survol = meilleur && meilleur.d < 60 ? { serie: meilleur.serie, p: meilleur.p } : null;
  }

  function dateEnClair(t: number): string {
    return new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  }
</script>

<figure class="graphique" bind:clientWidth={largeur}>
  <svg
    bind:this={svg}
    viewBox="0 0 {L} {H}"
    role="img"
    aria-label={titre}
    onpointermove={suivre}
    onpointerdown={suivre}
    onpointerleave={() => (survol = null)}
  >
    <!-- Les zones, sous tout le reste -->
    {#each bandes as b (b.libelle)}
      {@const haut = y(Math.min(b.a, echelle.haut))}
      {@const bas = y(Math.max(b.de, echelle.bas))}
      {#if bas > haut}
        <rect
          x={G}
          y={haut}
          width={L - G - D}
          height={bas - haut}
          class="bande"
          class:coloree={!!b.couleur}
          style:fill={b.couleur ? `color-mix(in srgb, ${b.couleur} 14%, transparent)` : undefined}
        />
        {#if b.couleur}<rect x={G} y={haut} width="4" height={bas - haut} style:fill={b.couleur} />{/if}
        {#if bas - haut >= 14}
          <text x={L - D - 4} y={Math.min(haut + 13, bas - 3)} text-anchor="end" class="libelle-bande">{b.libelle}</text>
        {/if}
      {/if}
    {/each}

    <!-- Axe des valeurs : graduations et quadrillage -->
    {#each echelle.graduations as v (v)}
      <line x1={G} x2={L - D} y1={y(v)} y2={y(v)} class="grille" />
      <text x={G - 6} y={y(v) + 4} text-anchor="end" class="graduation">{nombre(v, decimalesAxe)}</text>
    {/each}
    {#if unite}<text x={G - 6} y={11} text-anchor="end" class="unite">{unite}</text>{/if}

    <!-- Axe du temps : les dates -->
    <line x1={G} x2={L - D} y1={H - B} y2={H - B} class="axe" />
    {#each dates as m (m.t)}
      <line x1={x(m.t)} x2={x(m.t)} y1={H - B} y2={H - B + 4} class="axe" />
      <text x={x(m.t)} y={H - B + 17} text-anchor="middle" class="graduation">{m.texte}</text>
    {/each}

    {#each reperes as r (r.libelle)}
      <line x1={G} x2={L - D} y1={y(r.y)} y2={y(r.y)} class="repere" />
      <text x={L - D - 4} y={y(r.y) - 5} text-anchor="end" class="libelle-repere">{r.libelle}</text>
    {/each}

    {#each series as s (s.id)}
      {#if s.trace !== 'points' && s.points.length > 1}
        <polyline points={s.points.map((p) => `${x(p.x)},${y(p.y)}`).join(' ')} class="ligne" style:stroke={s.couleur ?? 'var(--accent)'} />
      {/if}
      {#if s.trace !== 'ligne'}
        {#each s.points as p, i (i)}
          <circle cx={x(p.x)} cy={y(p.y)} r="4" class="point" style:fill={s.couleur ?? 'var(--accent-trait)'} />
        {/each}
      {/if}
    {/each}

    {#if survol}
      <line x1={x(survol.p.x)} x2={x(survol.p.x)} y1={H_} y2={H - B} class="curseur" />
      <circle cx={x(survol.p.x)} cy={y(survol.p.y)} r="6" class="survole" style:stroke={survol.serie.couleur ?? 'var(--accent)'} />
    {/if}
  </svg>
  {#if survol}
    <div class="bulle" style:left="{Math.min(86, Math.max(14, (x(survol.p.x) / L) * 100))}%" role="status">
      <b>{nombre(survol.p.y)}{unite ? ` ${unite}` : ''}</b>
      <span>{dateEnClair(survol.p.x)}</span>
      {#if series.length > 1}<span class="muet">{survol.serie.libelle}</span>{/if}
    </div>
  {/if}
</figure>

<style>
  .graphique {
    position: relative;
    margin: 0;
  }

  svg {
    display: block;
    width: 100%;
    height: auto;
    touch-action: pan-y;
  }

  .grille {
    stroke: var(--trait);
    stroke-width: 1;
  }

  .axe {
    stroke: var(--trait-net, var(--gris));
    stroke-width: 1;
  }

  .graduation,
  .unite {
    fill: var(--gris);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }

  .unite {
    font-weight: 600;
  }

  .bande {
    fill: var(--accent-doux);
    opacity: 0.7;
  }

  .bande.coloree {
    opacity: 1;
  }

  .libelle-bande,
  .libelle-repere {
    fill: var(--gris);
    font-size: 11px;
    /* Un liseré de la couleur du fond : lisible même sur la courbe. */
    paint-order: stroke;
    stroke: var(--surface);
    stroke-width: 3px;
    stroke-linejoin: round;
  }

  .repere {
    stroke: var(--gris);
    stroke-width: 1.2;
    stroke-dasharray: 5 5;
  }

  .ligne {
    fill: none;
    stroke-width: 2;
    stroke-linejoin: round;
    stroke-linecap: round;
  }

  .point {
    stroke: var(--surface);
    stroke-width: 2;
  }

  .curseur {
    stroke: var(--gris);
    stroke-width: 1;
    stroke-dasharray: 2 3;
  }

  .survole {
    fill: var(--surface);
    stroke-width: 2.5;
  }

  .bulle {
    position: absolute;
    top: 0;
    transform: translateX(-50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 6px 10px;
    border-radius: 8px;
    background: var(--surface);
    border: 1px solid var(--trait-net, var(--trait));
    box-shadow: 0 4px 14px rgba(16, 23, 21, 0.12);
    font-size: 12px;
    white-space: nowrap;
    pointer-events: none;
  }

  .bulle b {
    font-size: 14px;
  }
</style>
