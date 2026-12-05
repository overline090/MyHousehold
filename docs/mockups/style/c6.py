"""C6 : C revu, deuxième passage. Couleur de fond seulement sur les lignes,
selon leur état ; code-barres en chiffres ou en image ; chaque entrée et
sortie se déclare avec une quantité (au moins 1) et, si on veut, une raison."""
import os
from generer import svg, I, NAV, TABLEAUX, GROUPES, page, nav, ICI
from c_revu import JETONS, CSS as CSS5

I['info'] = '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>'
I['replier'] = '<path d="M15 6l-6 6 6 6"/><path d="M20 4v16"/>'
I['entree'] = '<path d="M14 4h5v16h-5"/><path d="M9 8l4 4-4 4M13 12H3"/>'

# ── EAN-13 en SVG ────────────────────────────────────────────────────
L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011']
G = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111']
R = ['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100']
PAR = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL']

def ean13(douze):
    s = sum(int(c) * (3 if i % 2 else 1) for i, c in enumerate(douze))
    return douze + str((10 - s % 10) % 10)

def ean_svg(code, h=64):
    motif = PAR[int(code[0])]
    bits = '101' + ''.join((L if motif[i] == 'L' else G)[int(c)] for i, c in enumerate(code[1:7])) + '01010' + ''.join(R[int(c)] for c in code[7:]) + '101'
    garde = {0, 1, 2, 45, 46, 47, 48, 49, 92, 93, 94}
    m = 2
    barres = ''.join(f'<rect x="{9*m + i*m}" y="0" width="{m}" height="{h + (6 if i in garde else 0)}"/>' for i, b in enumerate(bits) if b == '1')
    w = (95 + 18) * m
    txt = (f'<text x="{3*m}" y="{h+16}">{code[0]}</text><text x="{9*m + 24*m}" y="{h+16}" text-anchor="middle">{code[1:7]}</text>'
           f'<text x="{9*m + 70*m}" y="{h+16}" text-anchor="middle">{code[7:]}</text>')
    return (f'<svg viewBox="0 0 {w} {h+20}" width="{w}" height="{h+20}" style="background:#fff;padding:8px;border-radius:6px;box-sizing:content-box">'
            f'<g fill="#000">{barres}</g><g font-family="ui-monospace,monospace" font-size="14" fill="#000">{txt}</g></svg>')

CODE = ean13('340093000000')

CSS = CSS5 + """
.g{background:none!important;padding:7px 0}
.boards a.actif{background:none!important;box-shadow:inset 3px 0 0 var(--accent)!important;border-radius:0 6px 6px 0}
.r{grid-template-columns:1fr 120px 170px 236px}
.r.racheter{background:var(--ligne-rouge);box-shadow:inset 3px 0 0 var(--rouge)}
.r.bientot{background:var(--ligne-ambre);box-shadow:inset 3px 0 0 var(--ambre)}
.r.perime{background:var(--ligne-rouge);box-shadow:inset 3px 0 0 var(--rouge)}
.ac .mv{width:auto;padding:0 10px;gap:6px;font-size:13px;font-weight:500}
.ac .mv.e{color:var(--accent);border-color:var(--accent)}
.ac .mv.s{color:var(--encre)}
.stock{justify-content:space-between}.stock .grand{display:flex;align-items:baseline;gap:10px}.stock .grand b{font-size:34px}.stock .grand span{color:var(--muet)}
.boutons .contour{color:var(--accent);border-color:var(--accent);font-weight:600}
.seg{display:inline-flex;border:1px solid var(--trait-net);border-radius:6px;overflow:hidden}
.seg span{height:28px;padding:0 10px;display:flex;align-items:center;font-size:12.5px;color:var(--muet)}
.seg span+span{border-left:1px solid var(--trait-net)}.seg .actif{background:var(--accent-doux);color:var(--encre);font-weight:600}
.code{display:flex;flex-direction:column;gap:10px;padding:10px 0;border-bottom:1px solid var(--trait)}
.code .t{display:flex;justify-content:space-between;align-items:center}.code .t>span:first-child{color:var(--muet);font-size:13.5px}
.chiffres-code{font-family:ui-monospace,monospace;font-size:20px;letter-spacing:.12em}
.dlg{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:440px;background:var(--carte);border:1px solid var(--trait);border-radius:10px;box-shadow:0 24px 60px rgba(0,0,0,.3);padding:22px;display:flex;flex-direction:column;gap:16px}
.dlg h2{margin:0;font-size:19px;display:flex;align-items:center;gap:12px}
.dlg label{display:flex;flex-direction:column;gap:6px;font-size:13px;color:var(--muet)}
.nb{display:flex;align-items:stretch;border:1px solid var(--trait-net);border-radius:6px;height:46px;width:200px}
.nb span{width:44px;display:flex;align-items:center;justify-content:center;color:var(--douce)}
.nb b{flex:1;display:flex;align-items:center;justify-content:center;font-size:22px;color:var(--encre);border-left:1px solid var(--trait);border-right:1px solid var(--trait)}
.zone{border:1px solid var(--trait-net);border-radius:6px;min-height:70px;padding:10px 12px;color:var(--encre);font-size:14px}
.aide{font-size:12.5px;color:var(--muet)}
.pied{display:flex;gap:8px;justify-content:flex-end}
.nm{min-width:0}.nm>div{min-width:0}.nm small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
nav.large{width:232px;align-items:stretch;padding:14px 12px;gap:2px}
nav.large .marque{display:flex;align-items:center;gap:10px;margin-bottom:16px;color:#fff}
nav.large .marque .logo{margin:0;flex:none}nav.large .marque b{flex:1;font-size:14.5px}
nav.large .replier{width:30px;height:30px;display:flex;align-items:center;justify-content:center;color:var(--rail-encre);border-radius:6px;border:1px solid rgba(255,255,255,.14)}
nav.large a{width:auto;height:42px;justify-content:flex-start;gap:12px;padding:0 12px;font-size:14px}
nav.large a span{display:inline}
nav.large a em{margin-left:auto;font-style:normal;font-size:11.5px;font-weight:700;min-width:20px;height:20px;padding:0 6px;border-radius:5px;background:var(--rouge);color:#fff;display:flex;align-items:center;justify-content:center}
nav.large .bas{margin-top:auto;display:flex;flex-direction:column;gap:2px;border-top:1px solid rgba(255,255,255,.1);padding-top:10px}
nav.large .moi{display:flex;align-items:center;gap:10px;padding:10px 8px 4px;color:#fff}
nav.large .moi .av{width:34px;height:34px;border-radius:50%;background:var(--accent);color:var(--accent-encre);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px}
nav.large .moi small{display:block;color:var(--rail-encre);font-size:12px}
.large~.boards{width:206px}
"""
LIGNES = {'clair': '--ligne-rouge:#fdf1f1;--ligne-ambre:#fdf6ea;', 'sombre': '--ligne-rouge:#2a1717;--ligne-ambre:#2b2314;'}

def ecran(theme, vue=None, deplie=False):
    boards = ''
    for n, i, c, a in TABLEAUX:
        boards += f'<a class="{"actif" if a else ""}"><span class="v" style="background:{c}">{svg(I[i], 15)}</span>{n}<span class="n">{6 if a else 9 if n == "Garde-manger" else 4}</span></a>'
    rows = ''
    for g, c, arts in GROUPES:
        rows += f'<div class="g"><i style="background:{c}"></i>{g}<span>{len(arts)}</span></div><div>'
        for n, d, ic, co, q, m, p, e in arts:
            if e == 'bientot':
                per = f'<span class="tag ambre">Périme {p}</span>'
            elif e == 'racheter':
                per = '<span class="tag rouge">À racheter</span>'
            else:
                per = f'<span class="p">{p[0].upper() + p[1:]}</span>' if p else '<span style="color:var(--muet)">—</span>'
            rows += (f'<div class="r {e}"><div class="nm"><span class="ic" style="background:{co}">{svg(I[ic], 16)}</span><div>{n}<small>{d}</small></div></div>'
                     f'<div class="q {"zero" if e == "racheter" else ""}">{q}<small>{"/ min " + str(m) if m is not None else ""}</small></div><div>{per}</div>'
                     f'<div class="ac"><span class="mv e">{svg(I["entree"], 14)} Entrée</span><span class="mv s">{svg(I["sortie"], 14)} Sortie</span>'
                     f'<span class="poub" title="Supprimer l’article">{svg(I["poubelle"], 15)}</span></div></div>')
        rows += '</div>'
    extra = ''
    if vue in ('fiche-image', 'fiche-chiffres'):
        image = vue == 'fiche-image'
        rendu = ean_svg(CODE) if image else f'<span class="chiffres-code">{CODE}</span>'
        extra = f'''<div class="voile"></div><div class="fiche">
<div class="haut"><span class="ic" style="background:#DB2777;width:52px;height:52px;border-radius:10px">{svg(I["pilule"], 26)}</span><div style="flex:1"><h2>Ibuprofène 400</h2><small>Pharmacie · Groupe A — Douleur et fièvre</small></div><span class="ib">{svg(I["fermer"], 16)}</span></div>
<div class="corps">
<div class="stock"><div class="grand"><b>1</b><span>en stock</span></div><div class="m">Minimum<br><b>1</b></div></div>
<div class="boutons"><span class="bt plein">{svg(I["entree"], 15)} Entrée…</span><span class="bt contour">{svg(I["sortie"], 15)} Sortie…</span><span class="bt" style="flex:none">{svg(I["crayon"], 15)} Modifier</span><span class="bt danger" title="Supprimer l’article">{svg(I["poubelle"], 16)}</span></div>
<div><div class="lig"><span>Péremption</span><span class="tag ambre">17 déc. 2026 · dans 12 jours</span></div>
<div class="code"><div class="t"><span>Code-barres</span><span class="seg"><span class="{"" if image else "actif"}">123</span><span class="{"actif" if image else ""}">{svg('<path d="M4 5v14M7 5v14M10 5v14M14 5v14M16 5v14M20 5v14"/>', 15)}</span></span></div>{rendu}</div>
<div class="lig"><span>Racheter</span><span class="lien">{svg(I["lien"], 14)} pharmacie-en-ligne.fr</span></div></div>
<div><h4>Détail</h4><div class="detail"><p>Adulte : 1 comprimé toutes les 6 heures, 3 par jour au maximum, pendant le repas.</p><p>Pas pour Léa (moins de 12 ans) : sirop dans le tiroir du bas.</p></div></div>
<div class="hist"><h4>Entrées et sorties</h4><div><b class="moins">−1</b><span>Marie · hier · « mal de tête »</span></div><div><b class="plus">+2</b><span>Paul · 2 nov. · « courses »</span></div><div><b class="moins">−1</b><span>Léa · 28 oct.</span></div></div>
</div></div>'''
    elif vue in ('entree', 'sortie'):
        ent = vue == 'entree'
        extra = f'''<div class="voile"></div><div class="dlg">
<h2><span class="ic" style="background:#DB2777">{svg(I["pilule"], 16)}</span>{"Entrée" if ent else "Sortie"} — Ibuprofène 400</h2>
<label>Quantité<span class="nb"><span>{svg(I["moins"], 16)}</span><b>{2 if ent else 1}</b><span>{svg(I["plus"], 16)}</span></span><span class="aide">{"1 en stock, 3 après l’entrée" if ent else "1 en stock, 0 après la sortie : il passera « À racheter »"}</span></label>
<label><span>Raison <span class="aide">(facultatif)</span></span><div class="zone">{"Courses du samedi" if ent else "Mal de tête"}</div></label>
<div class="pied"><span class="bt">Annuler</span><span class="bt plein" style="background:var(--accent);border-color:var(--accent);color:var(--accent-encre);font-weight:600">{svg(I["entree" if ent else "sortie"], 15)} {"Déclarer l’entrée" if ent else "Déclarer la sortie"}</span></div></div>'''
    rail = f'<nav><span class="logo">{svg(I["accueil"], 18)}</span>{nav()}</nav>'
    if deplie:
        bas = ''.join(f'<a>{svg(I[i], 18)}<span>{n}</span></a>' for n, i in [('Préférences', 'reglage'), ('À propos', 'info')])
        liens = ''
        for n, i in NAV:
            pastille = '<em>1</em>' if n == 'Administration' else ''
            liens += f'<a class="{"actif" if n == "Stock" else ""}">{svg(I[i], 18)}<span>{n}</span>{pastille}</a>'
        rail = (f'<nav class="large"><div class="marque"><span class="logo">{svg(I["accueil"], 18)}</span><b>Maison des Dupont</b>'
                f'<span class="replier" title="Replier le menu">{svg(I["replier"], 16)}</span></div>{liens}<div class="bas">{bas}'
                f'<div class="moi"><span class="av">MD</span><div><b>Marie Dupont</b><small>Administratrice</small></div></div></div></nav>')
    corps = f'''<div class="cadre">{rail}
<div class="boards"><h3>Tableaux</h3>{boards}<a class="nouveau">{svg(I["plus"], 15)} Nouveau tableau</a></div>
<main><div class="tete"><h1><span class="v" style="background:#B91C1C">{svg(I["croix"], 19)}</span>Pharmacie</h1><span class="bt">{svg(I["sortie"], 15)} Déclarer une sortie</span><span class="ib">{svg(I["scan"], 17)}</span><span class="ib">{svg(I["reglage"], 17)}</span><span class="ib prim">{svg(I["plus"], 18)}</span></div>
<div class="chiffres"><div class="actif c-tout"><b>6</b>articles</div><div class="c-rach"><b>1</b>à racheter</div><div class="c-per"><b>1</b>bientôt périmé</div></div>
{rows}</main>{extra}</div>'''
    return page(f'C6 — {theme}', f':root{{{JETONS[theme]}{LIGNES[theme]}}}' + CSS, corps)

def ecrire():
    for nom, theme, vue in [('C6-liste-clair', 'clair', None), ('C6-liste-sombre', 'sombre', None),
                            ('C6-fiche-clair', 'clair', 'fiche-image'), ('C6-fiche-sombre', 'sombre', 'fiche-chiffres'),
                            ('C6-entree-clair', 'clair', 'entree'), ('C6-sortie-sombre', 'sombre', 'sortie')]:
        open(os.path.join(ICI, nom + '.html'), 'w').write(ecran(theme, vue))
    for theme in ('clair', 'sombre'):
        open(os.path.join(ICI, f'C6-nav-depliee-{theme}.html'), 'w').write(ecran(theme, deplie=True))
