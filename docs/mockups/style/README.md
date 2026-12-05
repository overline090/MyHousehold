# Directions de style

Quatre façons de sortir du style actuel (boutons en pilule, ombres, tout
arrondi), montrées sur la page Stock. Une fois une direction choisie,
elle s'applique à toute l'interface web.

```bash
python3 docs/mockups/style/generer.py   # écrit aussi les variantes de C (variantes_c.py, c_revu.py) && node docs/mockups/style/rendre.js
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
| `D-etageres.html` | **Étagères** : une case par article, rangées par groupe, − et + bien visibles pour le doigt |
