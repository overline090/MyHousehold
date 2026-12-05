"""Variantes de la direction C (Net) : C2 onglets, C3 trois volets, C4 sombre."""
import os
from generer import svg, I, NAV, TABLEAUX, GROUPES, page, nav, net, ICI

BASE_C = """
body{font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0d1211;background:#fff}
.cadre{display:flex;height:800px}
.ib{width:36px;height:36px;border:1px solid #d3d9d7;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;color:#33403c}
.ib.noir{background:#0d1211;border-color:#0d1211;color:#fff}
.bt{height:36px;padding:0 14px;border:1px solid #d3d9d7;border-radius:6px;display:inline-flex;align-items:center;gap:8px;font-weight:500}
.tete{display:flex;align-items:center;gap:8px}.tete h1{flex:1;margin:0;font-size:26px;letter-spacing:-.01em}
.ic{width:30px;height:30px;border-radius:6px;display:flex;align-items:center;justify-content:center;color:#fff;flex:none}
.tag{font-size:12.5px;font-weight:600;padding:3px 8px;border-radius:4px;background:#fdf0e1;color:#8a4a0a}
.g{display:flex;align-items:center;gap:10px;margin-top:6px;font-weight:700;font-size:13px}
.g i{width:4px;height:16px;border-radius:2px}.g span{color:#6b7773;font-weight:400}
"""

def per_c(p, e):
    if e == 'bientot':
        return f'<span class="tag">Périme {p}</span>'
    return f'<span class="p">{p[0].upper() + p[1:]}</span>' if p else '<span style="color:#b5bebb">—</span>'

def compte(n, actif):
    return 6 if actif else 9 if n == 'Garde-manger' else 4

# C2 : rail clair étiqueté, tableaux en onglets, actions au survol de la ligne
def net_onglets():
    css = BASE_C + """
nav{width:84px;background:#f3f5f4;border-right:1px solid #e3e7e6;display:flex;flex-direction:column;align-items:center;padding-top:14px;gap:2px}
nav .logo{width:34px;height:34px;background:#0d1211;color:#fff;display:flex;align-items:center;justify-content:center;border-radius:6px;margin-bottom:12px}
nav a{width:72px;padding:8px 0;display:flex;flex-direction:column;align-items:center;gap:4px;color:#56635f;border-radius:6px;font-size:11px}
nav a.actif{background:#0d1211;color:#fff}
main{flex:1;padding:22px 32px;display:flex;flex-direction:column;gap:14px}
.ong{display:flex;gap:6px;border-bottom:1px solid #e3e7e6}
.ong>span{display:flex;align-items:center;gap:8px;padding:8px 12px 10px;color:#56635f;border-bottom:2px solid transparent;margin-bottom:-1px}
.ong>span.actif{color:#0d1211;font-weight:600;border-bottom-color:#0d1211}
.ong .v{width:22px;height:22px;border-radius:5px;display:flex;align-items:center;justify-content:center;color:#fff}
.ong small{color:#8a9894;font-weight:400}
.fil{display:flex;gap:8px;align-items:center}
.fil span{height:30px;padding:0 12px;border:1px solid #d3d9d7;border-radius:6px;display:inline-flex;align-items:center;gap:6px;color:#33403c;font-size:13px}
.fil span.actif{background:#0d1211;color:#fff;border-color:#0d1211}
.r{display:grid;grid-template-columns:1fr 170px 160px 150px;align-items:center;gap:12px;padding:7px 10px;border-radius:6px;border-bottom:1px solid #f0f2f1}
.r.survol{background:#f3f6f5}
.nm{display:flex;align-items:center;gap:12px}.nm small{color:#6b7773;font-size:12.5px;margin-left:8px}
.pas{display:inline-flex;align-items:stretch;border:1px solid #d3d9d7;border-radius:6px;height:30px}
.pas span{width:28px;display:flex;align-items:center;justify-content:center;color:#56635f}
.pas b{min-width:36px;display:flex;align-items:center;justify-content:center;font-size:15px;border-left:1px solid #e3e7e6;border-right:1px solid #e3e7e6;font-variant-numeric:tabular-nums}
.pas b.zero{color:#b91c1c}
.min{color:#8a9894;font-size:12.5px;margin-left:8px}
.ac{display:flex;justify-content:flex-end;gap:6px;visibility:hidden}.r.survol .ac{visibility:visible}
.ac .bt{height:30px;padding:0 10px;font-size:13px}.ac .ib{width:30px;height:30px}
"""
    onglets = ''.join(
        f'<span class="{"actif" if a else ""}"><span class="v" style="background:{c}">{svg(I[i], 13)}</span>{n}<small>{compte(n, a)}</small></span>'
        for n, i, c, a in TABLEAUX) + f'<span style="color:#0f766e">{svg(I["plus"], 14)} Tableau</span>'
    rows, k = '', 0
    for g, c, arts in GROUPES:
        rows += f'<div class="g"><i style="background:{c}"></i>{g}<span>{len(arts)}</span></div><div>'
        for n, d, ic, co, q, m, p, e in arts:
            k += 1
            rows += (f'<div class="r {"survol" if k == 1 else ""}"><div class="nm"><span class="ic" style="background:{co}">{svg(I[ic], 15)}</span>{n}<small>{d}</small></div>'
                     f'<div><span class="pas"><span>{svg(I["moins"], 13)}</span><b class="{"zero" if e == "racheter" else ""}">{q}</b><span>{svg(I["plus"], 13)}</span></span>'
                     f'<span class="min">{"min " + str(m) if m is not None else ""}</span></div><div>{per_c(p, e)}</div>'
                     f'<div class="ac"><span class="bt">{svg(I["sortie"], 14)} Retirer</span><span class="ib">{svg(I["reglage"], 14)}</span></div></div>')
        rows += '</div>'
    lab = ''.join(f'<a class="{"actif" if n == "Stock" else ""}">{svg(I[i], 18)}{"Admin" if n == "Administration" else n}</a>' for n, i in NAV)
    corps = (f'<div class="cadre"><nav><span class="logo">{svg(I["accueil"], 17)}</span>{lab}</nav><main>'
             f'<div class="tete"><h1>Stock</h1><span class="bt">{svg(I["sortie"], 15)} Déclarer une sortie</span><span class="ib">{svg(I["scan"], 17)}</span><span class="ib">{svg(I["reglage"], 17)}</span><span class="ib noir">{svg(I["plus"], 18)}</span></div>'
             f'<div class="ong">{onglets}</div>'
             '<div class="fil"><span class="actif">Tout <b>6</b></span><span>À racheter <b>1</b></span><span>Bientôt périmé <b>1</b></span><i style="flex:1"></i><span>Groupes</span></div>'
             f'{rows}</main></div>')
    return page('C2 — Net, onglets', css, corps)

# C3 : trois volets, la fiche de l'article choisi ouverte à droite
def net_volets():
    css = BASE_C + """
nav{width:64px;background:#0d1211;display:flex;flex-direction:column;align-items:center;padding-top:14px;gap:6px}
nav .logo{width:34px;height:34px;background:#14b8a6;color:#0d1211;display:flex;align-items:center;justify-content:center;border-radius:6px;margin-bottom:14px}
nav a{width:44px;height:44px;display:flex;align-items:center;justify-content:center;color:#8a9894;border-radius:6px}
nav a span{display:none}nav a.actif{background:#24302d;color:#fff}
.boards{width:210px;border-right:1px solid #e3e7e6;padding:22px 12px;display:flex;flex-direction:column;gap:4px}
.boards h3{margin:0 8px 10px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#6b7773}
.boards a{display:flex;align-items:center;gap:10px;padding:8px;border-radius:6px;color:#33403c}
.boards a.actif{background:#eef2f1;color:#0d1211;font-weight:600}
.boards .v{width:24px;height:24px;border-radius:6px;display:flex;align-items:center;justify-content:center;color:#fff}
.boards .n{margin-left:auto;color:#6b7773;font-size:12.5px;font-weight:400}
.boards .sep{height:1px;background:#e3e7e6;margin:12px 8px}
.boards .f{display:flex;justify-content:space-between;padding:6px 8px;color:#33403c}
.boards .f.actif{background:#eef2f1;border-radius:6px;font-weight:600}
main{flex:1;padding:22px;display:flex;flex-direction:column;gap:12px;min-width:0}
.r{display:grid;grid-template-columns:1fr 60px 150px;align-items:center;gap:10px;padding:7px 10px;border-radius:6px}
.r.choisi{background:#0d1211;color:#fff}.r.choisi small{color:#b9c4c1}
.nm{display:flex;align-items:center;gap:12px}.nm small{display:block;color:#6b7773;font-size:12.5px}
.q{font-size:17px;font-weight:700;text-align:right;font-variant-numeric:tabular-nums}.q.zero{color:#b91c1c}
.p{font-size:13px}
.fiche{width:330px;border-left:1px solid #e3e7e6;padding:22px;display:flex;flex-direction:column;gap:16px;background:#fbfcfc}
.fiche .ent{display:flex;gap:12px;align-items:center}.fiche h2{margin:0;font-size:19px}.fiche .ent small{color:#6b7773}
.gros{display:flex;align-items:center;justify-content:space-between;border:1px solid #d3d9d7;border-radius:8px;padding:10px;background:#fff}
.gros b{font-size:34px;font-variant-numeric:tabular-nums}.gros .ib{width:44px;height:44px}
.lig{display:flex;justify-content:space-between;font-size:13.5px;padding:6px 0;border-bottom:1px solid #eef0ef}.lig span:first-child{color:#6b7773}
.hist{font-size:13px;display:flex;flex-direction:column;gap:6px}.hist div{display:flex;gap:10px}.hist div b{width:28px;text-align:right}.hist span{color:#6b7773}
.ret{height:40px;background:#0d1211;color:#fff;border-radius:6px;display:flex;align-items:center;justify-content:center;gap:8px;font-weight:600}
"""
    boards = ''.join(
        f'<a class="{"actif" if a else ""}"><span class="v" style="background:{c}">{svg(I[i], 13)}</span>{n}<span class="n">{compte(n, a)}</span></a>'
        for n, i, c, a in TABLEAUX)
    boards += (f'<a style="color:#0f766e">{svg(I["plus"], 15)} Nouveau tableau</a><div class="sep"></div><h3>Afficher</h3>'
               '<div class="f actif"><span>Tout</span><b>6</b></div><div class="f"><span>À racheter</span><b>1</b></div>'
               '<div class="f"><span>Bientôt périmé</span><b>1</b></div><div class="f"><span>Groupes…</span></div>')
    rows = ''
    for g, c, arts in GROUPES:
        rows += f'<div class="g"><i style="background:{c}"></i>{g}<span>{len(arts)}</span></div><div>'
        for n, d, ic, co, q, m, p, e in arts:
            rows += (f'<div class="r {"choisi" if n == "Ibuprofène 400" else ""}"><div class="nm"><span class="ic" style="background:{co}">{svg(I[ic], 15)}</span><div>{n}<small>{d}</small></div></div>'
                     f'<div class="q {"zero" if e == "racheter" else ""}">{q}</div><div>{per_c(p, e)}</div></div>')
        rows += '</div>'
    fiche = (f'<div class="fiche"><div class="ent"><span class="ic" style="background:#DB2777;width:44px;height:44px">{svg(I["pilule"], 22)}</span>'
             '<div><h2>Ibuprofène 400</h2><small>Pharmacie · Groupe A</small></div></div>'
             f'<div class="gros"><span class="ib">{svg(I["moins"], 18)}</span><b>1</b><span class="ib">{svg(I["plus"], 18)}</span></div>'
             f'<div class="ret">{svg(I["sortie"], 16)} Retirer…</div>'
             '<div><div class="lig"><span>Minimum</span><b>1</b></div><div class="lig"><span>Péremption</span><span class="tag">17 déc. 2026</span></div>'
             '<div class="lig"><span>Code-barres</span><span>3400930000001</span></div><div class="lig"><span>Racheter</span><span style="color:#0f766e">pharmacie-en-ligne.fr</span></div></div>'
             '<div class="hist"><b>Historique</b><div><b>−1</b><span>Marie · hier · « mal de tête »</span></div><div><b>+2</b><span>Paul · 2 nov.</span></div><div><b>−1</b><span>Léa · 28 oct.</span></div></div>'
             '<span class="bt" style="justify-content:center">Modifier la fiche</span></div>')
    corps = (f'<div class="cadre"><nav><span class="logo">{svg(I["accueil"], 18)}</span>{nav()}</nav>'
             f'<div class="boards"><h3>Tableaux</h3>{boards}</div>'
             f'<main><div class="tete"><h1>Pharmacie</h1><span class="ib" title="Déclarer une sortie">{svg(I["sortie"], 17)}</span><span class="ib">{svg(I["scan"], 17)}</span><span class="ib noir">{svg(I["plus"], 18)}</span></div>'
             f'{rows}</main>{fiche}</div>')
    return page('C3 — Net, trois volets', css, corps)

# C4 : C tel quel, en thème sombre, accent bleu clair
def net_sombre():
    html = net()
    for a, b in [
        ('color:#0d1211;background:#fff}', 'color:#e6ecea;background:#121816}'),
        ('nav{width:64px;background:#0d1211', 'nav{width:64px;background:#0a0e0d'),
        ('nav .logo{width:34px;height:34px;background:#14b8a6', 'nav .logo{width:34px;height:34px;background:#7dd3fc'),
        ('.boards{width:230px;border-right:1px solid #e3e7e6', '.boards{width:230px;border-right:1px solid #26302d;background:#151c1a'),
        ('border-radius:6px;color:#33403c}\n.boards a.actif{background:#eef2f1;color:#0d1211;', 'border-radius:6px;color:#b8c4c0}\n.boards a.actif{background:#24302d;color:#fff;'),
        ('.ib{width:36px;height:36px;border:1px solid #d3d9d7', '.ib{width:36px;height:36px;border:1px solid #33403c'),
        ('justify-content:center;color:#33403c}\n.ib.noir{background:#0d1211;border-color:#0d1211;color:#fff}', 'justify-content:center;color:#c9d3d0}\n.ib.noir{background:#7dd3fc;border-color:#7dd3fc;color:#0a0e0d}'),
        ('.bt{height:36px;padding:0 14px;border:1px solid #d3d9d7', '.bt{height:36px;padding:0 14px;border:1px solid #33403c'),
        ('.chiffres{display:flex;gap:28px;border-bottom:1px solid #e3e7e6}', '.chiffres{display:flex;gap:28px;border-bottom:1px solid #26302d}'),
        ('font-size:22px;color:#0d1211}', 'font-size:22px;color:#fff}'),
        ('.chiffres .actif{border-bottom-color:#0d1211;color:#0d1211}', '.chiffres .actif{border-bottom-color:#7dd3fc;color:#fff}'),
        ('.r:nth-child(even){background:#f7f9f8}', '.r:nth-child(even){background:#182120}'),
        ('.q.zero{color:#b91c1c}', '.q.zero{color:#f87171}'),
        ('background:#fdf0e1;color:#8a4a0a}', 'background:#3a2a12;color:#fbbf24}'),
        ('.ac span{width:30px;height:30px;border:1px solid #d3d9d7', '.ac span{width:30px;height:30px;border:1px solid #33403c'),
        ('justify-content:center;color:#33403c}\n', 'justify-content:center;color:#c9d3d0}\n'),
        ('<span style="color:#33403c">', '<span style="color:#c9d3d0">'),
        ('<a style="color:#0f766e">', '<a style="color:#7dd3fc">'),
        ('<title>C — Net</title>', '<title>C4 — Net, sombre</title>'),
    ]:
        assert a in html, a[:60]
        html = html.replace(a, b)
    return html

def ecrire():
    for nom, f in [('C2-net-onglets', net_onglets), ('C3-net-volets', net_volets), ('C4-net-sombre', net_sombre)]:
        open(os.path.join(ICI, nom + '.html'), 'w').write(f())
