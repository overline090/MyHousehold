"""Quatre directions de style pour l'interface web, montrées sur la page Stock.
python3 docs/mockups/style/generer.py && node docs/mockups/style/rendre.js"""
import os
ICI = os.path.dirname(os.path.abspath(__file__))

def svg(d, t=16, w=2):
    return f'<svg viewBox="0 0 24 24" width="{t}" height="{t}" fill="none" stroke="currentColor" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round">{d}</svg>'

I = {
 'accueil': '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 10v10h14V10"/>',
 'taches': '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>',
 'agenda': '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
 'foyer': '<circle cx="9" cy="9" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 7a3 3 0 0 1 0 6M18 20a6 6 0 0 0-3-5.2"/>',
 'stock': '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
 'admin': '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
 'plus': '<path d="M12 5v14M5 12h14"/>',
 'moins': '<path d="M5 12h14"/>',
 'scan': '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/>',
 'sortie': '<path d="M14 4h5v16h-5"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
 'reglage': '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
 'pilule': '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7z"/><path d="m8.5 8.5 7 7"/>',
 'thermo': '<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/>',
 'pansement': '<rect x="2.5" y="8" width="19" height="8" rx="4" transform="rotate(-45 12 12)"/>',
 'flacon': '<path d="M10 2h4v4l2 3v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V9l2-3z"/><path d="M8 13h8"/>',
 'panier': '<path d="M5 8h14l-1.5 11a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
 'croix': '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 2h6v2H9zM12 9v6M9 12h6"/>',
 'goutte': '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
}
NAV = [('Accueil','accueil'),('Tâches','taches'),('Agenda','agenda'),('Foyer','foyer'),('Stock','stock'),('Administration','admin')]
TABLEAUX = [('Garde-manger','panier','#0F766E',False),('Pharmacie','croix','#B91C1C',True),('Salle de bain','goutte','#0369A1',False)]
# nom, détail, icône, couleur, qté, min, péremption, état (''|'bientot'|'racheter')
GROUPES = [
 ('Groupe A — Douleur et fièvre', '#B91C1C', [
   ('Paracétamol 1 g','Boîte de 8 comprimés','pilule','#B91C1C',2,2,'mars 2027',''),
   ('Ibuprofène 400','','pilule','#DB2777',1,1,'dans 12 jours','bientot'),
   ('Thermomètre','Piles de rechange dans le tiroir','thermo','#475569',1,None,'',''),
 ]),
 ('Groupe B — Pansements', '#0369A1', [
   ('Pansements assortis','','pansement','#D97706',12,10,'',''),
   ('Désinfectant','','flacon','#0369A1',0,1,'juin 2027','racheter'),
 ]),
 ('Sans groupe', '#9aa5a1', [
   ('Sérum physiologique','Dosettes','flacon','#65A30D',20,None,'',''),
 ]),
]

def page(titre, css, corps):
    return f'<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>{titre}</title><style>*{{box-sizing:border-box}}body{{margin:0;width:1280px;height:800px;overflow:hidden}}{css}</style></head><body>{corps}</body></html>'

def nav(classe_actif='actif', icones=True, t=18):
    out = ''
    for n, i in NAV:
        a = ' class="%s"' % classe_actif if n == 'Stock' else ''
        out += f'<a{a}>{svg(I[i], t) if icones else ""}<span>{n}</span></a>'
    return out

# ── A. Atelier : sobre, utilitaire, coins carrés, dense ──────────────
def atelier():
    css = '''
body{font:14px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1f2624;background:#fff}
.haut{height:48px;display:flex;align-items:center;gap:10px;padding:0 16px;border-bottom:1px solid #d5d9d8;background:#fafbfb}
.haut b{font-size:15px}.logo{width:26px;height:26px;background:#0f766e;color:#fff;display:flex;align-items:center;justify-content:center;border-radius:3px}
.cadre{display:flex;height:752px}
nav{width:200px;border-right:1px solid #d5d9d8;background:#f4f6f5;padding:8px 0}
nav a{display:flex;align-items:center;gap:10px;padding:8px 16px;color:#3d4a46;border-left:3px solid transparent}
nav a.actif{background:#e6ebe9;border-left-color:#0f766e;color:#111;font-weight:600}
main{flex:1;padding:18px 24px;display:flex;flex-direction:column;gap:12px}
.tete{display:flex;align-items:center;gap:8px}.tete h1{flex:1;margin:0;font-size:20px;font-weight:600}
.btn{height:30px;padding:0 12px;border:1px solid #b9c1be;background:#fff;border-radius:3px;display:inline-flex;align-items:center;gap:6px;font-size:13px;color:#1f2624}
.btn.carre{width:30px;padding:0;justify-content:center}.btn.prim{background:#0f766e;border-color:#0f766e;color:#fff}
.onglets{display:flex;gap:0;border-bottom:1px solid #d5d9d8}
.onglets span{padding:8px 14px;display:flex;align-items:center;gap:8px;color:#55605c;border-bottom:2px solid transparent;margin-bottom:-1px}
.onglets span.actif{color:#111;border-bottom-color:#0f766e;font-weight:600}
.onglets i{width:10px;height:10px;display:inline-block;border-radius:2px}
.onglets .ajout{color:#0f766e}
.outils{display:flex;align-items:center;gap:8px}
.seg{display:inline-flex;border:1px solid #b9c1be;border-radius:3px;overflow:hidden}
.seg span{padding:5px 12px;font-size:13px;border-right:1px solid #b9c1be}.seg span:last-child{border-right:0}.seg .actif{background:#e6ebe9;font-weight:600}
table{width:100%;border-collapse:collapse;font-size:13.5px}
th{text-align:left;font-weight:600;font-size:12px;color:#55605c;background:#f4f6f5;padding:7px 10px;border-bottom:1px solid #d5d9d8;border-top:1px solid #d5d9d8}
td{padding:6px 10px;border-bottom:1px solid #e7eae9;height:38px}
tr.groupe td{background:#fafbfb;font-weight:600;font-size:12.5px;color:#3d4a46;height:32px}
tr.groupe i{width:9px;height:9px;display:inline-block;border-radius:2px;margin-right:8px}
.ico{width:22px;height:22px;display:inline-flex;align-items:center;justify-content:center;color:#fff;border-radius:3px;vertical-align:middle;margin-right:10px}
.det{color:#6b7773;font-size:12.5px;margin-left:6px}
.pas{display:inline-flex;border:1px solid #b9c1be;border-radius:3px;height:26px;align-items:stretch}
.pas span{width:26px;display:flex;align-items:center;justify-content:center;color:#3d4a46}.pas b{min-width:34px;text-align:center;border-left:1px solid #b9c1be;border-right:1px solid #b9c1be;display:flex;align-items:center;justify-content:center}
.min{color:#6b7773;font-size:12.5px;margin-left:8px}
.rouge{color:#b91c1c;font-weight:600}.orange{color:#b45309;font-weight:600}
.act{text-align:right}.lien{color:#0f766e;font-size:13px}
'''
    onglets = ''.join(f'<span class="{"actif" if a else ""}"><i style="background:{c}"></i>{n}</span>' for n,_,c,a in TABLEAUX) + '<span class="ajout">+ Tableau</span>'
    rangs = ''
    for g, c, arts in GROUPES:
        rangs += f'<tr class="groupe"><td colspan="5"><i style="background:{c}"></i>{g} <span style="font-weight:400;color:#6b7773">({len(arts)})</span></td></tr>'
        for n,d,ic,co,q,m,p,e in arts:
            qb = f'<b class="rouge">{q}</b>' if e=='racheter' else f'<b>{q}</b>'
            per = f'<span class="orange">⚠ {p}</span>' if e=='bientot' else (p or '<span style="color:#aab3b0">—</span>')
            etat = '<span class="rouge">À racheter</span>' if e=='racheter' else ''
            rangs += f'<tr><td><span class="ico" style="background:{co}">{svg(I[ic],13)}</span><b style="font-weight:500">{n}</b><span class="det">{d}</span></td><td><span class="pas"><span>{svg(I["moins"],12)}</span>{qb}<span>{svg(I["plus"],12)}</span></span><span class="min">{"min "+str(m) if m is not None else ""}</span></td><td>{per}</td><td>{etat}</td><td class="act"><span class="lien">Retirer…</span></td></tr>'
    corps = f'''<div class="haut"><span class="logo">{svg(I["accueil"],15)}</span><b>Maison des Dupont</b></div>
<div class="cadre"><nav>{nav()}</nav><main>
<div class="tete"><h1>Stock</h1><span class="btn">{svg(I["scan"],15)}</span><span class="btn">Déclarer une sortie</span><span class="btn carre prim">{svg(I["plus"],16)}</span></div>
<div class="onglets">{onglets}</div>
<div class="outils"><div class="seg"><span class="actif">Tout (6)</span><span>À racheter (1)</span><span>Bientôt périmé (1)</span></div><span style="flex:1"></span><span class="btn">Groupes…</span><span class="btn">{svg(I["reglage"],14)} Tableau</span></div>
<table><tr><th>Article</th><th style="width:200px">Quantité</th><th style="width:150px">Péremption</th><th style="width:110px">État</th><th style="width:90px"></th></tr>{rangs}</table>
</main></div>'''
    return page('A — Atelier', css, corps)

# ── B. Carnet : papier, typographie, presque pas de boutons ──────────
def carnet():
    css = '''
body{font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;color:#2b2622;background:#f7f3ec}
.cadre{display:flex;height:800px}
nav{width:210px;padding:26px 0 0 30px;display:flex;flex-direction:column;gap:2px}
nav .marque{font-family:Georgia,"Times New Roman",serif;font-size:19px;margin-bottom:26px;color:#1d1a17}
nav a{padding:6px 0;color:#6d645b;font-size:15px}
nav a.actif{color:#1d1a17;font-weight:600}
nav a.actif::before{content:"";display:inline-block;width:6px;height:6px;background:#a3472b;border-radius:50%;margin:0 10px 2px -16px}
main{flex:1;padding:30px 48px 0 30px;display:flex;flex-direction:column;gap:14px;background:#fffdf9;border-left:1px solid #e4dccf}
.tete{display:flex;align-items:baseline;gap:18px}.tete h1{flex:1;margin:0;font-family:Georgia,serif;font-weight:400;font-size:34px;color:#1d1a17}
.texte{color:#a3472b;font-size:14px;font-weight:600;display:inline-flex;align-items:center;gap:6px}
.plus{width:34px;height:34px;border:1.5px solid #1d1a17;display:inline-flex;align-items:center;justify-content:center;border-radius:4px;color:#1d1a17;align-self:center}
.tableaux{display:flex;gap:26px;font-size:15px;color:#857a6f;border-bottom:1px solid #e4dccf;padding-bottom:8px}
.tableaux .actif{color:#1d1a17;font-weight:600;box-shadow:0 10px 0 -8px #a3472b}
.filtres{display:flex;gap:6px;font-size:13.5px;color:#857a6f}.filtres b{color:#1d1a17}
.liste{display:flex;flex-direction:column}
h2{font-family:Georgia,serif;font-style:italic;font-weight:400;font-size:18px;margin:16px 0 4px;color:#4a423b;display:flex;align-items:baseline;gap:10px}
h2 small{font-family:system-ui,sans-serif;font-style:normal;font-size:12.5px;color:#a2978b}
.l{display:grid;grid-template-columns:1fr 160px 150px 80px;align-items:center;border-bottom:1px solid #ebe4d8;padding:9px 0;gap:12px}
.nom b{font-weight:500}.nom span{color:#8f857a;font-size:13px;margin-left:8px}
.puce{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:12px;vertical-align:middle}
.q{display:flex;align-items:baseline;gap:12px;font-variant-numeric:tabular-nums}.q b{font-size:18px;font-weight:600;min-width:22px;text-align:right}.q .g{color:#a2978b;font-size:16px}.q small{color:#a2978b;font-size:12.5px}
.r{color:#a3472b}.p{color:#6d645b;font-size:13.5px}.p.av{color:#b4580e;font-weight:600}
.ret{color:#6d645b;font-size:13.5px;text-decoration:underline;text-decoration-color:#cfc5b6;text-underline-offset:3px;text-align:right}
'''
    tab = ''.join(f'<span class="{"actif" if a else ""}">{n}</span>' for n,_,_,a in TABLEAUX) + '<span style="color:#a3472b">+ tableau</span>'
    liste = ''
    for g, c, arts in GROUPES:
        liste += f'<h2>{g}<small>{len(arts)} article{"s" if len(arts)>1 else ""}</small></h2>'
        for n,d,ic,co,q,m,p,e in arts:
            qb = f'<b class="r">{q}</b>' if e=='racheter' else f'<b>{q}</b>'
            per = f'<span class="p av">périme {p}</span>' if e=='bientot' else (f'<span class="p">{p}</span>' if p else '<span class="p" style="color:#c9bfb2">—</span>')
            mn = f'<small>{"à racheter" if e=="racheter" else "min "+str(m)}</small>' if m is not None else ''
            liste += f'<div class="l"><div class="nom"><span class="puce" style="background:{co}"></span><b>{n}</b><span>{d}</span></div><div class="q"><span class="g">−</span>{qb}<span class="g">+</span>{mn}</div>{per}<span class="ret">retirer</span></div>'
    corps = f'''<div class="cadre"><nav><div class="marque">Maison des Dupont</div>{nav(icones=False)}</nav><main>
<div class="tete"><h1>Stock</h1><span class="texte">{svg(I["scan"],16)} Scanner</span><span class="texte">Déclarer une sortie</span><span class="plus">{svg(I["plus"],18)}</span></div>
<div class="tableaux">{tab}</div>
<div class="filtres"><b>Tout (6)</b> · <span>à racheter (1)</span> · <span>bientôt périmé (1)</span><span style="flex:1"></span><span>Groupes</span> · <span>Modifier le tableau</span></div>
<div class="liste">{liste}</div></main></div>'''
    return page('B — Carnet', css, corps)

# ── C. Net : contrasté, deux colonnes, actions en icônes ─────────────
def net():
    css = '''
body{font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0d1211;background:#fff}
.cadre{display:flex;height:800px}
nav{width:64px;background:#0d1211;display:flex;flex-direction:column;align-items:center;padding-top:14px;gap:6px}
nav .logo{width:34px;height:34px;background:#14b8a6;color:#0d1211;display:flex;align-items:center;justify-content:center;border-radius:6px;margin-bottom:14px}
nav a{width:44px;height:44px;display:flex;align-items:center;justify-content:center;color:#8a9894;border-radius:6px}
nav a span{display:none}nav a.actif{background:#24302d;color:#fff}
.boards{width:230px;border-right:1px solid #e3e7e6;padding:22px 14px;display:flex;flex-direction:column;gap:4px}
.boards h3{margin:0 8px 10px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#6b7773}
.boards a{display:flex;align-items:center;gap:10px;padding:8px;border-radius:6px;color:#33403c}
.boards a.actif{background:#eef2f1;color:#0d1211;font-weight:600}
.boards .v{width:26px;height:26px;border-radius:6px;display:flex;align-items:center;justify-content:center;color:#fff}
.boards .n{margin-left:auto;color:#6b7773;font-size:12.5px;font-weight:400}
main{flex:1;padding:22px 30px;display:flex;flex-direction:column;gap:16px}
.tete{display:flex;align-items:center;gap:8px}.tete h1{flex:1;margin:0;font-size:26px;letter-spacing:-.01em}
.ib{width:36px;height:36px;border:1px solid #d3d9d7;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;color:#33403c}
.ib.noir{background:#0d1211;border-color:#0d1211;color:#fff}
.bt{height:36px;padding:0 14px;border:1px solid #d3d9d7;border-radius:6px;display:inline-flex;align-items:center;gap:8px;font-weight:500}
.chiffres{display:flex;gap:28px;border-bottom:1px solid #e3e7e6}
.chiffres div{padding:0 0 10px;color:#6b7773;border-bottom:2px solid transparent;margin-bottom:-1px}.chiffres b{display:block;font-size:22px;color:#0d1211}
.chiffres .actif{border-bottom-color:#0d1211;color:#0d1211}
.g{display:flex;align-items:center;gap:10px;margin-top:6px;font-weight:700;font-size:13px}
.g i{width:4px;height:16px;border-radius:2px}.g span{color:#6b7773;font-weight:400}
.r{display:grid;grid-template-columns:1fr 130px 150px 120px;align-items:center;gap:12px;padding:8px 10px;border-radius:6px}
.r:nth-child(even){background:#f7f9f8}
.r .nm{display:flex;align-items:center;gap:12px}.r .nm small{display:block;color:#6b7773;font-size:12.5px}
.r .ic{width:30px;height:30px;border-radius:6px;display:flex;align-items:center;justify-content:center;color:#fff;flex:none}
.q{font-size:18px;font-weight:700;font-variant-numeric:tabular-nums}.q small{font-size:12.5px;color:#6b7773;font-weight:400;margin-left:6px}
.q.zero{color:#b91c1c}
.tag{font-size:12.5px;font-weight:600;padding:3px 8px;border-radius:4px;background:#fdf0e1;color:#8a4a0a}
.ac{display:flex;gap:6px;justify-content:flex-end}.ac span{width:30px;height:30px;border:1px solid #d3d9d7;border-radius:6px;display:flex;align-items:center;justify-content:center;color:#33403c}
'''
    boards = ''.join(f'<a class="{"actif" if a else ""}"><span class="v" style="background:{c}">{svg(I[i],15)}</span>{n}<span class="n">{6 if a else 9 if n=="Garde-manger" else 4}</span></a>' for n,i,c,a in TABLEAUX)
    rows = ''
    for g, c, arts in GROUPES:
        rows += f'<div class="g"><i style="background:{c}"></i>{g}<span>{len(arts)}</span></div><div>'
        for n,d,ic,co,q,m,p,e in arts:
            per = f'<span class="tag">Périme {p}</span>' if e=='bientot' else (f'<span style="color:#33403c">{p[0].upper()+p[1:]}</span>' if p else '<span style="color:#b5bebb">—</span>')
            rows += f'<div class="r"><div class="nm"><span class="ic" style="background:{co}">{svg(I[ic],15)}</span><div>{n}<small>{d}</small></div></div><div class="q {"zero" if e=="racheter" else ""}">{q}<small>{"/ min "+str(m) if m is not None else ""}</small></div><div>{per}</div><div class="ac"><span title="Un de moins">{svg(I["moins"],14)}</span><span title="Un de plus">{svg(I["plus"],14)}</span><span title="Retirer">{svg(I["sortie"],14)}</span></div></div>'
        rows += '</div>'
    corps = f'''<div class="cadre"><nav><span class="logo">{svg(I["accueil"],18)}</span>{nav()}</nav>
<div class="boards"><h3>Tableaux</h3>{boards}<a style="color:#0f766e">{svg(I["plus"],15)} Nouveau tableau</a></div>
<main><div class="tete"><h1>Pharmacie</h1><span class="bt">{svg(I["sortie"],15)} Déclarer une sortie</span><span class="ib">{svg(I["scan"],17)}</span><span class="ib">{svg(I["reglage"],17)}</span><span class="ib noir">{svg(I["plus"],18)}</span></div>
<div class="chiffres"><div class="actif"><b>6</b>articles</div><div><b>1</b>à racheter</div><div><b>1</b>bientôt périmé</div></div>
{rows}</main></div>'''
    return page('C — Net', css, corps)

# ── D. Étagères : une case par article, pour le doigt ────────────────
def etageres():
    css = '''
body{font:14px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1c2321;background:#eef0ef}
.haut{height:52px;display:flex;align-items:center;gap:22px;padding:0 22px;background:#fff;border-bottom:1px solid #d9dedc}
.haut b{font-size:15px;margin-right:18px}
.haut a{display:flex;align-items:center;gap:7px;color:#56635f;height:52px;border-bottom:2px solid transparent}
.haut a.actif{color:#0f766e;border-bottom-color:#0f766e;font-weight:600}
main{padding:20px 28px;display:flex;flex-direction:column;gap:14px}
.tete{display:flex;align-items:center;gap:10px}.tete h1{margin:0;font-size:22px}
.sel{height:34px;border:1px solid #c5ccc9;background:#fff;border-radius:6px;padding:0 10px;display:flex;align-items:center;gap:8px;font-weight:600}
.sel .v{width:20px;height:20px;border-radius:4px;display:flex;align-items:center;justify-content:center;color:#fff}
.b{height:34px;border:1px solid #c5ccc9;background:#fff;border-radius:6px;padding:0 12px;display:flex;align-items:center;gap:7px}
.b.p{background:#0f766e;color:#fff;border-color:#0f766e;width:34px;padding:0;justify-content:center}
.f{display:flex;gap:16px;color:#56635f;font-size:13.5px}.f .a{color:#1c2321;font-weight:600;text-decoration:underline;text-underline-offset:5px;text-decoration-color:#0f766e;text-decoration-thickness:2px}
h2{margin:6px 0 0;font-size:13px;color:#56635f;display:flex;align-items:center;gap:8px}h2 i{width:10px;height:10px;border-radius:2px}
.grille{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}
.c{background:#fff;border:1px solid #d9dedc;border-radius:8px;padding:12px;display:flex;flex-direction:column;gap:8px;min-height:150px;position:relative}
.c.alerte{border-color:#e9b277;box-shadow:inset 0 3px 0 #d97706}.c.rouge{border-color:#e4a3a3;box-shadow:inset 0 3px 0 #b91c1c}
.c .ic{width:30px;height:30px;border-radius:6px;display:flex;align-items:center;justify-content:center;color:#fff}
.c b{font-weight:600;line-height:1.25}.c small{color:#6b7773;font-size:12px}
.c .bas{margin-top:auto;display:flex;align-items:center;justify-content:space-between;border-top:1px solid #edf0ef;padding-top:8px}
.c .bas span{width:28px;height:28px;border:1px solid #c5ccc9;border-radius:5px;display:flex;align-items:center;justify-content:center}
.c .bas b{font-size:20px;font-variant-numeric:tabular-nums}
.c .coin{position:absolute;top:10px;right:10px;color:#56635f;font-size:12px}
'''
    hn = ''.join(f'<a class="{"actif" if n=="Stock" else ""}">{svg(I[i],16)}{n}</a>' for n,i in NAV)
    corps = f'<div class="haut"><b>Maison des Dupont</b>{hn}</div><main><div class="tete"><h1>Stock</h1><span class="sel"><span class="v" style="background:#B91C1C">{svg(I["croix"],12)}</span>Pharmacie ▾</span><span style="flex:1"></span><span class="b">{svg(I["scan"],16)} Scanner</span><span class="b">Déclarer une sortie</span><span class="b p">{svg(I["plus"],18)}</span></div>'
    corps += '<div class="f"><span class="a">Tout · 6</span><span>À racheter · 1</span><span>Bientôt périmé · 1</span><span style="flex:1"></span><span>Groupes</span><span>Modifier le tableau</span></div>'
    for g, c, arts in GROUPES:
        corps += f'<h2><i style="background:{c}"></i>{g}</h2><div class="grille">'
        for n,d,ic,co,q,m,p,e in arts:
            cl = 'rouge' if e=='racheter' else 'alerte' if e=='bientot' else ''
            info = 'À racheter' if e=='racheter' else ('Périme '+p if e=='bientot' else (p[0].upper()+p[1:] if p else ''))
            corps += f'<div class="c {cl}"><span class="coin">Retirer</span><span class="ic" style="background:{co}">{svg(I[ic],16)}</span><b>{n}</b><small>{" · ".join(x for x in [info, "min "+str(m) if m is not None and e!="racheter" else ""] if x)}</small><div class="bas"><span>{svg(I["moins"],13)}</span><b>{q}</b><span>{svg(I["plus"],13)}</span></div></div>'
        corps += '</div>'
    corps += '</main>'
    return page('D — Étagères', css, corps)

if __name__ == '__main__':
    for nom, f in [('A-atelier', atelier), ('B-carnet', carnet), ('C-net', net), ('D-etageres', etageres)]:
        open(os.path.join(ICI, nom + '.html'), 'w').write(f())
    import variantes_c
    variantes_c.ecrire()
    import c_revu
    c_revu.ecrire()
    import c6
    c6.ecrire()
    print('ok')
