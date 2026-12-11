<script lang="ts" module>
  /** Les icônes de l'interface, dessinées sur une grille de 24 : pas de police d'icônes à charger. */
  export const ICONES = {
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    maison: '<path d="M3 10.5 12 3l9 7.5"/><path d="M6 9.5V20h12V9.5"/>',
    accueil: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 10v10h14V10"/>',
    taches:
      '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>',
    agenda: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    foyer:
      '<circle cx="9" cy="9" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 7a3 3 0 0 1 0 6M18 20a6 6 0 0 0-3-5.2"/>',
    administration: '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    preferences:
      '<circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    apropos: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
    stock: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="m3 7.5 9 4.5 9-4.5M12 12v9"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    fiches:
      '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14h1"/>',
    maj: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    profil: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    appareils: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
    cle: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3"/>',
    sortir: '<path d="M15 4h4v16h-4M10 12h10M6 8l-4 4 4 4"/>',
    crayon: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    poignee:
      '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    fermer: '<path d="M6 6l12 12M18 6 6 18"/>',
    coche: '<path d="m5 12 5 5 9-10"/>',
    chercher: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    replier: '<path d="M15 6l-6 6 6 6"/><path d="M20 4v16"/>',
    deplier: '<path d="M9 6l6 6-6 6"/><path d="M4 4v16"/>',
    entree: '<path d="M14 4h5v16h-5"/><path d="M9 8l4 4-4 4M13 12H3"/>',
    sortie: '<path d="M14 4h5v16h-5"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
    poubelle: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M9 7V4h6v3"/>',
    scanner: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/>',
    reglage:
      '<circle cx="12" cy="12" r="3"/><path d="M10.3 3h3.4l.5 2.4 1.7 1 2.3-.8 1.7 3-1.8 1.6v2l1.8 1.6-1.7 3-2.3-.8-1.7 1-.5 2.4h-3.4l-.5-2.4-1.7-1-2.3.8-1.7-3 1.8-1.6v-2L3.9 9.6l1.7-3 2.3.8 1.7-1z"/>',
    lien: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
    barres: '<path d="M4 5v14M7 5v14M10 5v14M14 5v14M16 5v14M20 5v14"/>',
    echange: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
    haut: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    bas: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    repete: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
    nuage: '<path d="M7 18a5 5 0 0 1-.5-10A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z"/>',
    externe: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    copier: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    tourner: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    attention: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
    sante: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    oeil: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    goutte: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    horloge: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    toise: '<path d="M7 3v18M7 3h4M7 7h3M7 11h4M7 15h3M7 19h4"/><circle cx="16" cy="6" r="2"/><path d="M16 9v6M13.5 21l2.5-6 2.5 6M13 12h6"/>',
    cadenas: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  } as const;
  export type NomIcone = keyof typeof ICONES;
</script>

<script lang="ts">
  let { nom, taille = 22 }: { nom: NomIcone; taille?: number } = $props();
</script>

<svg
  viewBox="0 0 24 24"
  width={taille}
  height={taille}
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  {@html ICONES[nom]}
</svg>

<style>
  svg {
    flex: none;
  }
</style>
