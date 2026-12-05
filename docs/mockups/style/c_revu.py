"""C revu : poubelle sur chaque ligne, plus de couleur, la fiche d'un article
avec son détail ; en thème clair et sombre."""
import os
from generer import svg, I, NAV, TABLEAUX, GROUPES, page, nav, ICI

I['poubelle'] = '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M9 7V4h6v3"/>'
I['fermer'] = '<path d="M6 6l12 12M18 6 6 18"/>'
I['crayon'] = '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'
I['lien'] = '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>'

JETONS = {
 'clair': """--fond:#ffffff;--rail:#0f3d39;--rail-actif:#1f5d56;--rail-encre:#9fc9c3;--col:#f6faf9;--encre:#0d1211;--douce:#33403c;--muet:#6b7773;
--trait:#e3e7e6;--trait-net:#d3d9d7;--accent:#0f766e;--accent-encre:#ffffff;--accent-doux:#e3f3f0;--rouge:#dc2626;--rouge-doux:#fdecec;--rouge-trait:#f5c2c2;
--ambre:#b45309;--ambre-doux:#fdf0e1;--zebre:#f8fafa;--voile:rgba(13,18,17,.35);--carte:#ffffff;--mix:#ffffff;""",
 'sombre': """--fond:#121816;--rail:#0a0e0d;--rail-actif:#1f2b28;--rail-encre:#7f8f8a;--col:#161e1c;--encre:#e6ecea;--douce:#c3cfcb;--muet:#93a29e;
--trait:#26302d;--trait-net:#34413d;--accent:#2dd4bf;--accent-encre:#06201d;--accent-doux:#123430;--rouge:#f87171;--rouge-doux:#3a1717;--rouge-trait:#6b2626;
--ambre:#fbbf24;--ambre-doux:#3a2a12;--zebre:#182120;--voile:rgba(0,0,0,.55);--carte:#18211f;--mix:#121816;""",
}

CSS = """
body{font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--encre);background:var(--fond)}
.cadre{display:flex;height:800px;position:relative}
nav{width:64px;background:var(--rail);display:flex;flex-direction:column;align-items:center;padding-top:14px;gap:6px}
nav .logo{width:34px;height:34px;background:var(--accent);color:var(--accent-encre);display:flex;align-items:center;justify-content:center;border-radius:6px;margin-bottom:14px}
nav a{width:44px;height:44px;display:flex;align-items:center;justify-content:center;color:var(--rail-encre);border-radius:6px}
nav a span{display:none}nav a.actif{background:var(--rail-actif);color:#fff;box-shadow:inset 3px 0 0 var(--accent)}
.boards{width:230px;border-right:1px solid var(--trait);background:var(--col);padding:22px 14px;display:flex;flex-direction:column;gap:4px}
.boards h3{margin:0 8px 10px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muet)}
.boards a{display:flex;align-items:center;gap:10px;padding:8px;border-radius:6px;color:var(--douce)}
.boards a.actif{color:var(--encre);font-weight:600}
.boards .v{width:26px;height:26px;border-radius:6px;display:flex;align-items:center;justify-content:center;color:#fff}
.boards .n{margin-left:auto;color:var(--muet);font-size:12.5px;font-weight:400}
.boards .nouveau{color:var(--accent)}
main{flex:1;padding:22px 30px;display:flex;flex-direction:column;gap:14px;min-width:0}
.tete{display:flex;align-items:center;gap:8px}.tete h1{flex:1;margin:0;font-size:26px;letter-spacing:-.01em;display:flex;align-items:center;gap:12px}
.tete h1 .v{width:34px;height:34px;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#fff}
.ib{width:36px;height:36px;border:1px solid var(--trait-net);border-radius:6px;display:inline-flex;align-items:center;justify-content:center;color:var(--douce);background:var(--carte)}
.ib.prim{background:var(--accent);border-color:var(--accent);color:var(--accent-encre)}
.bt{height:36px;padding:0 14px;border:1px solid var(--trait-net);border-radius:6px;display:inline-flex;align-items:center;gap:8px;font-weight:500;background:var(--carte)}
.chiffres{display:flex;gap:10px}
.chiffres div{flex:none;min-width:150px;padding:10px 14px;border:1px solid var(--trait);border-radius:8px;color:var(--muet);display:flex;align-items:baseline;gap:10px;background:var(--carte)}
.chiffres b{font-size:24px;font-variant-numeric:tabular-nums}
.chiffres .actif{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent);color:var(--encre)}
.c-tout b{color:var(--accent)}.c-rach b{color:var(--rouge)}.c-per b{color:var(--ambre)}
.g{display:flex;align-items:center;gap:10px;margin-top:4px;padding:7px 12px;font-weight:700;font-size:13px;border-radius:6px}
.g i{width:4px;height:16px;border-radius:2px}.g span{color:var(--muet);font-weight:400}
.r{display:grid;grid-template-columns:1fr 130px 160px 166px;align-items:center;gap:12px;padding:8px 12px;border-radius:6px;border-bottom:1px solid var(--trait)}
.r:last-child{border-bottom:0}
.nm{display:flex;align-items:center;gap:12px}.nm small{display:block;color:var(--muet);font-size:12.5px}
.ic{width:32px;height:32px;border-radius:7px;display:flex;align-items:center;justify-content:center;color:#fff;flex:none}
.q{font-size:18px;font-weight:700;font-variant-numeric:tabular-nums}.q small{font-size:12.5px;color:var(--muet);font-weight:400;margin-left:6px}
.q.zero{color:var(--rouge)}
.tag{font-size:12.5px;font-weight:600;padding:3px 8px;border-radius:4px}
.tag.ambre{background:var(--ambre-doux);color:var(--ambre)}.tag.rouge{background:var(--rouge-doux);color:var(--rouge)}
.p{color:var(--douce)}
.ac{display:flex;gap:6px;justify-content:flex-end}
.ac span{width:30px;height:30px;border:1px solid var(--trait-net);border-radius:6px;display:flex;align-items:center;justify-content:center;color:var(--douce)}
.ac .sortie{color:var(--accent);border-color:var(--accent)}
.ac .poub{color:var(--rouge);border-color:var(--rouge-trait);background:var(--rouge-doux);margin-left:6px}
.voile{position:absolute;inset:0;background:var(--voile)}
.fiche{position:absolute;top:0;right:0;bottom:0;width:470px;background:var(--carte);border-left:1px solid var(--trait);box-shadow:-12px 0 40px rgba(0,0,0,.18);display:flex;flex-direction:column}
.fiche .haut{padding:20px 22px;display:flex;gap:14px;align-items:center;border-bottom:1px solid var(--trait)}
.fiche .haut h2{margin:0;font-size:20px}.fiche .haut small{color:var(--muet)}
.fiche .corps{padding:18px 22px;display:flex;flex-direction:column;gap:16px;overflow:hidden}
.stock{display:flex;align-items:center;gap:14px;padding:12px;border:1px solid var(--trait);border-radius:8px}
.stock .ib{width:44px;height:44px}.stock b{font-size:34px;font-variant-numeric:tabular-nums;min-width:50px;text-align:center}
.stock .m{margin-left:auto;text-align:right;color:var(--muet);font-size:13px}.stock .m b{font-size:15px;color:var(--encre);min-width:0}
.boutons{display:flex;gap:8px}.boutons .bt{flex:1;justify-content:center}
.boutons .plein{background:var(--accent);border-color:var(--accent);color:var(--accent-encre);font-weight:600}
.boutons .danger{flex:none;width:40px;padding:0;color:var(--rouge);border-color:var(--rouge-trait);background:var(--rouge-doux)}
.lig{display:flex;justify-content:space-between;align-items:center;font-size:13.5px;padding:8px 0;border-bottom:1px solid var(--trait)}.lig>span:first-child{color:var(--muet)}
.lien{color:var(--accent);display:inline-flex;align-items:center;gap:6px}
h4{margin:0 0 8px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muet)}
.detail{padding:12px 14px;border-radius:8px;background:var(--zebre);border-left:3px solid #DB2777;font-size:13.5px;line-height:1.55;color:var(--douce)}
.detail p{margin:0 0 6px}.detail p:last-child{margin:0}
.hist div{display:flex;gap:10px;font-size:13px;padding:4px 0}.hist b{width:30px;text-align:right;font-variant-numeric:tabular-nums}
.hist .moins{color:var(--rouge)}.hist .plus{color:var(--accent)}.hist span{color:var(--muet)}
"""

def teinte(c, pct):
    return f'color-mix(in srgb, {c} {pct}%, var(--mix))'

def liste(theme, avec_fiche=False):
    boards = ''
    for n, i, c, a in TABLEAUX:
        st = f' style="background:{teinte(c, 14)};box-shadow:inset 3px 0 0 {c}"' if a else ''
        boards += f'<a class="{"actif" if a else ""}"{st}><span class="v" style="background:{c}">{svg(I[i], 15)}</span>{n}<span class="n">{6 if a else 9 if n == "Garde-manger" else 4}</span></a>'
    rows = ''
    for g, c, arts in GROUPES:
        rows += f'<div class="g" style="background:{teinte(c, 10)}"><i style="background:{c}"></i>{g}<span>{len(arts)}</span></div><div>'
        for n, d, ic, co, q, m, p, e in arts:
            if e == 'bientot':
                per = f'<span class="tag ambre">Périme {p}</span>'
            elif e == 'racheter':
                per = '<span class="tag rouge">À racheter</span>'
            else:
                per = f'<span class="p">{p[0].upper() + p[1:]}</span>' if p else '<span style="color:var(--muet)">—</span>'
            choisi = ' style="background:var(--accent-doux)"' if avec_fiche and n == 'Ibuprofène 400' else ''
            rows += (f'<div class="r"{choisi}><div class="nm"><span class="ic" style="background:{co}">{svg(I[ic], 16)}</span><div>{n}<small>{d}</small></div></div>'
                     f'<div class="q {"zero" if e == "racheter" else ""}">{q}<small>{"/ min " + str(m) if m is not None else ""}</small></div><div>{per}</div>'
                     f'<div class="ac"><span title="Un de moins">{svg(I["moins"], 14)}</span><span title="Un de plus">{svg(I["plus"], 14)}</span>'
                     f'<span class="sortie" title="Retirer">{svg(I["sortie"], 14)}</span><span class="poub" title="Supprimer l’article">{svg(I["poubelle"], 15)}</span></div></div>')
        rows += '</div>'
    fiche = ''
    if avec_fiche:
        fiche = f'''<div class="voile"></div><div class="fiche">
<div class="haut"><span class="ic" style="background:#DB2777;width:52px;height:52px;border-radius:10px">{svg(I["pilule"], 26)}</span><div style="flex:1"><h2>Ibuprofène 400</h2><small>Pharmacie · Groupe A — Douleur et fièvre</small></div><span class="ib">{svg(I["fermer"], 16)}</span></div>
<div class="corps">
<div class="stock"><span class="ib">{svg(I["moins"], 18)}</span><b>1</b><span class="ib">{svg(I["plus"], 18)}</span><div class="m">Minimum<br><b>1</b></div></div>
<div class="boutons"><span class="bt plein">{svg(I["sortie"], 15)} Retirer…</span><span class="bt">{svg(I["crayon"], 15)} Modifier</span><span class="bt danger" title="Supprimer l’article">{svg(I["poubelle"], 16)}</span></div>
<div><div class="lig"><span>Péremption</span><span class="tag ambre">17 déc. 2026 · dans 12 jours</span></div>
<div class="lig"><span>Code-barres</span><span>3400930000001</span></div>
<div class="lig"><span>Racheter</span><span class="lien">{svg(I["lien"], 14)} pharmacie-en-ligne.fr</span></div></div>
<div><h4>Détail</h4><div class="detail"><p>Adulte : 1 comprimé toutes les 6 heures, 3 par jour au maximum, pendant le repas.</p><p>Pas pour Léa (moins de 12 ans) : sirop dans le tiroir du bas.</p><p>Boîte entamée le 3 novembre.</p></div></div>
<div class="hist"><h4>Historique</h4><div><b class="moins">−1</b><span>Marie · hier · « mal de tête »</span></div><div><b class="plus">+2</b><span>Paul · 2 nov. · courses</span></div><div><b class="moins">−1</b><span>Léa · 28 oct.</span></div></div>
</div></div>'''
    corps = f'''<div class="cadre"><nav><span class="logo">{svg(I["accueil"], 18)}</span>{nav()}</nav>
<div class="boards"><h3>Tableaux</h3>{boards}<a class="nouveau">{svg(I["plus"], 15)} Nouveau tableau</a></div>
<main><div class="tete"><h1><span class="v" style="background:#B91C1C">{svg(I["croix"], 19)}</span>Pharmacie</h1><span class="bt">{svg(I["sortie"], 15)} Déclarer une sortie</span><span class="ib">{svg(I["scan"], 17)}</span><span class="ib">{svg(I["reglage"], 17)}</span><span class="ib prim">{svg(I["plus"], 18)}</span></div>
<div class="chiffres"><div class="actif c-tout"><b>6</b>articles</div><div class="c-rach"><b>1</b>à racheter</div><div class="c-per"><b>1</b>bientôt périmé</div></div>
{rows}</main>{fiche}</div>'''
    return page(f'C revu — {theme}', f':root{{{JETONS[theme]}}}' + CSS, corps)

def ecrire():
    for theme in ('clair', 'sombre'):
        open(os.path.join(ICI, f'C5-liste-{theme}.html'), 'w').write(liste(theme))
        open(os.path.join(ICI, f'C5-fiche-{theme}.html'), 'w').write(liste(theme, True))
