# Directions de style

Quatre façons de sortir du style actuel (boutons en pilule, ombres, tout
arrondi), montrées sur la page Stock. Une fois une direction choisie,
elle s'applique à toute l'interface web.

```bash
python3 docs/mockups/style/generer.py   # écrit aussi les variantes de C (variantes_c.py, c_revu.py, c6.py) && node docs/mockups/style/rendre.js
```

| Fichier | Direction |
|---|---|
| `A-atelier.html` | **Atelier** : sobre et utilitaire, coins carrés, tableau dense, boutons rectangulaires, onglets soulignés |
| `B-carnet.html` | **Carnet** : papier crème, titres à empattements, presque pas de boutons, des liens et des traits |
| `C-net.html` | **Net** : contrasté, barre d'icônes sombre, tableaux en colonne à gauche, actions en petites icônes |
| `C2-net-onglets.html` | C, avec un rail clair étiqueté, les tableaux en onglets, − et + collés au chiffre, « Retirer » au survol de la ligne |
| `C3-net-volets.html` | C en trois volets : tableaux et filtres à gauche, liste au centre, la fiche de l'article choisi à droite (±, Retirer, historique) |
| `C4-net-sombre.html` | C tel quel, en thème sombre, accent bleu clair |
| `C5-liste-clair.html`, `C5-liste-sombre.html` | **C revu** : une poubelle rouge sur chaque ligne, plus de couleur (compteurs, groupes teintés, tableau choisi à sa couleur, rail vert sombre), thèmes clair et sombre |
| `C5-fiche-clair.html`, `C5-fiche-sombre.html` | La fiche d'un article, ouverte depuis sa ligne : stock, Retirer, Modifier, Supprimer, péremption, code-barres, lien, **détail**, historique |
| `C6-liste-clair.html`, `C6-liste-sombre.html` | **C6** : plus de fond coloré sur les tableaux ni les groupes ; la ligne d'un article prend la couleur de son état (orange : bientôt périmé, rouge : à racheter ou périmé). « Entrée » et « Sortie » à la place de − et + |
| `C6-fiche-clair.html`, `C6-fiche-sombre.html` | La fiche : code-barres en image (clair) ou en chiffres (sombre), au choix ; entrées et sorties avec leur raison |
| `C6-entree-clair.html`, `C6-sortie-sombre.html` | Déclarer une entrée ou une sortie : une quantité (au moins 1) et une raison facultative |
| `C6-nav-depliee-clair.html`, `C6-nav-depliee-sombre.html` | La navigation dépliée : nom du foyer et bouton pour la replier, les pages avec leur nom, Préférences et À propos en bas, puis le compte |
| `D-etageres.html` | **Étagères** : une case par article, rangées par groupe, − et + bien visibles pour le doigt |
