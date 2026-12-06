"""Maquettes du plugin Fiches : l'éditeur du site, et les pages qu'ouvre le QR code.

    python3 docs/mockups/fiches/generer.py && node docs/mockups/fiches/rendre.js

`qr.svg` est un exemple de QR code, fait une fois avec la bibliothèque
`qrcode` du serveur.
"""
from pathlib import Path

ICI = Path(__file__).parent

JETONS = {
    'clair': dict(fond='#ffffff', surface='#ffffff', douce='#f6faf9', encre='#0d1211', encre_douce='#33403c',
                  gris='#6b7773', trait='#e3e7e6', trait_net='#d3d9d7', accent='#0f766e', accent_doux='#e3f3f0',
                  accent_encre='#ffffff', alerte='#b45309', alerte_fond='#fdf0e1', alerte_encre='#6b3c09',
                  rouge='#dc2626', rouge_doux='#fdecec', rouge_trait='#f5c2c2', ligne_rouge='#fdf1f1',
                  ligne_ambre='#fdf6ea', rail='#0f3d39', rail_actif='#1f5d56', rail_encre='#9fc9c3',
                  voile='rgba(13,18,17,.4)', camera='#1b1f1e'),
    'sombre': dict(fond='#121816', surface='#18211f', douce='#1d2725', encre='#e8efed', encre_douce='#c3d0cc',
                   gris='#9bada8', trait='#2a3633', trait_net='#3a4744', accent='#2dd4bf', accent_doux='#16302c',
                   accent_encre='#06201d', alerte='#f5a524', alerte_fond='#2e2210', alerte_encre='#f6c97a',
                   rouge='#f87171', rouge_doux='#341818', rouge_trait='#5b2626', ligne_rouge='#2a1a1a',
                   ligne_ambre='#2a2214', rail='#0a0e0d', rail_actif='#16302c', rail_encre='#8fb3ad',
                   voile='rgba(0,0,0,.6)', camera='#050707'),
}

I = {
    'menu': '<path d="M4 7h16M4 12h16M4 17h16"/>',
    'maison': '<path d="M3 10.5 12 3l9 7.5"/><path d="M6 9.5V20h12V9.5"/>',
    'accueil': '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 10v10h14V10"/>',
    'taches': '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>',
    'agenda': '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    'foyer': '<circle cx="9" cy="9" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 7a3 3 0 0 1 0 6M18 20a6 6 0 0 0-3-5.2"/>',
    'stock': '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="m3 7.5 9 4.5 9-4.5M12 12v9"/>',
    'fiche': '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14h1"/>',
    'admin': '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    'reglage': '<circle cx="12" cy="12" r="3"/><path d="M10.3 3h3.4l.5 2.4 1.7 1 2.3-.8 1.7 3-1.8 1.6v2l1.8 1.6-1.7 3-2.3-.8-1.7 1-.5 2.4h-3.4l-.5-2.4-1.7-1-2.3.8-1.7-3 1.8-1.6v-2L3.9 9.6l1.7-3 2.3.8 1.7-1z"/>',
    'apropos': '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
    'plus': '<path d="M12 5v14M5 12h14"/>',
    'retour': '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    'chevron': '<path d="m9 6 6 6-6 6"/>',
    'bas': '<path d="m6 9 6 6 6-6"/>',
    'poignee': '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>',
    'texte': '<path d="M5 6h14M12 6v13M9 19h6"/>',
    'attention': '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
    'tel': '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    'scanner': '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/>',
    'thermometre': '<path d="M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0z"/>',
    'image': '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    'lien': '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
    'page': '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
    'medicament': '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V2h6v2M12 9v6M9 12h6"/>',
    'pilule': '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7z"/><path d="m8.5 8.5 7 7"/>',
    'flacon': '<path d="M10 2v3M14 2v3M9 5h6v3l2 3v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9l2-3z"/>',
    'wifi': '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01"/>',
    'profil': '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    'plante': '<path d="M12 21v-9M12 12C12 7 8 4 4 4c0 5 3 8 8 8zM12 14c0-4 3-7 8-7 0 4-3 7-8 7z"/>',
    'fermer': '<path d="M6 6l12 12M18 6 6 18"/>',
    'cadenas': '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    'imprimer': '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
    'tourner': '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    'oeil': '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    'coche': '<path d="m5 12 5 5 9-10"/>',
    'clavier': '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
}


def ic(nom, t=20, e=2):
    return (f'<svg viewBox="0 0 24 24" width="{t}" height="{t}" fill="none" stroke="currentColor" stroke-width="{e}" '
            f'stroke-linecap="round" stroke-linejoin="round">{I[nom]}</svg>')


def vig(nom, couleur, t=36, r=7):
    return f'<span class="vig" style="width:{t}px;height:{t}px;border-radius:{r}px;background:{couleur}">{ic(nom, int(t * .55))}</span>'


QR = (ICI / 'qr.svg').read_text()
ROUGE_FICHE = '#B91C1C'


def base_css(j):
    v = '\n'.join(f'  --{k.replace("_", "-")}: {x};' for k, x in j.items())
    return f""":root {{
{v}
}}
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
* {{ box-sizing:border-box; }}
body {{ margin:0; overflow:hidden; font-family:Inter,system-ui,sans-serif; color:var(--encre); background:var(--fond); line-height:1.4; font-size:15px; position:relative; }}
.vig {{ flex:none; display:inline-flex; align-items:center; justify-content:center; color:#fff; }}
.muet {{ color:var(--gris); font-size:13px; }}
.titre {{ font-weight:600; }}
.sous {{ font-size:13px; color:var(--gris); }}
.etq {{ display:inline-block; padding:2px 7px; border-radius:4px; font-size:12px; font-weight:600; white-space:nowrap; }}
.etq.rouge {{ background:var(--rouge-doux); color:var(--rouge); }}
.etq.ambre {{ background:var(--alerte-fond); color:var(--alerte); }}
.etq.vert {{ background:var(--accent-doux); color:var(--accent); }}
.etq.neutre {{ background:var(--douce); color:var(--encre-douce); border:1px solid var(--trait); }}
.bouton {{ height:40px; padding:0 14px; border:1px solid var(--trait-net); border-radius:6px; background:var(--surface); color:var(--encre);
  display:inline-flex; align-items:center; justify-content:center; gap:8px; font-weight:500; white-space:nowrap; font-size:14px; }}
.bouton.plein {{ background:var(--accent); border-color:var(--accent); color:var(--accent-encre); font-weight:600; }}
.bouton.danger {{ border-color:var(--rouge-trait); color:var(--rouge); }}
.carre {{ width:40px; height:40px; border:1px solid var(--trait-net); border-radius:6px; display:inline-flex; align-items:center; justify-content:center; color:var(--encre-douce); background:var(--surface); flex:none; }}
.carre.plein {{ background:var(--accent); border-color:var(--accent); color:var(--accent-encre); }}
.section {{ font-size:12px; font-weight:700; letter-spacing:.08em; text-transform:uppercase; color:var(--gris); margin:16px 0 8px; display:flex; justify-content:space-between; align-items:center; }}
.attention {{ display:flex; gap:10px; background:var(--alerte-fond); color:var(--alerte-encre); border-radius:6px; padding:10px 12px; font-size:14px; }}
.attention svg {{ flex:none; color:var(--alerte); margin-top:1px; }}
.voile {{ position:absolute; inset:0; background:var(--voile); }}
.champ {{ border:1px solid var(--trait-net); border-radius:6px; padding:8px 10px; background:var(--surface); font-size:14px; min-height:38px; display:flex; align-items:center; }}
.champ.zone {{ align-items:flex-start; min-height:58px; }}
.lib {{ font-size:13px; color:var(--encre-douce); margin:10px 0 5px; font-weight:500; }}
"""


# ── Le site : cadre ────────────────────────────────────────────────────
SITE_CSS = """
body { width:1280px; height:800px; display:flex; }
.rail { width:232px; flex:none; background:var(--rail); color:var(--rail-encre); display:flex; flex-direction:column; padding:16px 12px; }
.rail .m { display:flex; align-items:center; gap:10px; color:#fff; font-weight:600; padding:4px 6px 18px; }
.rail .logo { width:34px; height:34px; border-radius:7px; background:var(--accent); color:#fff; display:flex; align-items:center; justify-content:center; }
.rail a { display:flex; align-items:center; gap:12px; height:42px; padding:0 12px; border-radius:6px; color:#d6e7e4; font-size:15px; text-decoration:none; margin-bottom:2px; }
.rail a.actif { background:var(--rail-actif); color:#fff; font-weight:600; box-shadow:inset 3px 0 0 var(--accent); }
.rail .moi { display:flex; gap:10px; align-items:center; border-top:1px solid rgba(255,255,255,.12); padding:12px 6px 0; margin-top:8px; color:#fff; font-size:14px; }
.rail .pastille { width:34px; height:34px; border-radius:50%; background:#0d9488; display:flex; align-items:center; justify-content:center; font-weight:700; font-size:13px; }
main { flex:1; padding:24px 30px; overflow:hidden; display:flex; flex-direction:column; min-width:0; }
.tete { display:flex; align-items:center; gap:12px; margin-bottom:6px; flex:none; }
.tete h1 { margin:0; font-size:26px; flex:1; display:flex; align-items:center; gap:12px; }
"""


def rail(actif='fiches'):
    out = (f'<aside class="rail"><div class="m"><span class="logo">{ic("maison", 18)}</span>Maison des Dupont</div>')
    for cle, ico, lib in [('accueil', 'accueil', 'Accueil'), ('taches', 'taches', 'Tâches'), ('agenda', 'agenda', 'Agenda'),
                          ('foyer', 'foyer', 'Foyer'), ('stock', 'stock', 'Stock'), ('fiches', 'fiche', 'Fiches'),
                          ('admin', 'admin', 'Administration')]:
        out += f'<a class="{"actif" if cle == actif else ""}">{ic(ico, 20)}{lib}</a>'
    out += '<div style="flex:1"></div>'
    out += f'<a>{ic("reglage", 20)}Préférences</a><a>{ic("apropos", 20)}À propos</a>'
    out += '<div class="moi"><span class="pastille">MD</span><div>Marie Dupont<div style="font-size:12px;color:var(--rail-encre)">Administrateur</div></div></div></aside>'
    return out


def ecrire(nom, theme, corps, css):
    html = f"""<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>{nom}</title>
<style>{base_css(JETONS[theme])}{css}</style></head><body>{corps}</body></html>"""
    (ICI / f'{nom}.html').write_text(html)


# ── 1. La liste des fiches ─────────────────────────────────────────────
LISTE_CSS = SITE_CSS + """
.grille { display:grid; grid-template-columns:repeat(3, 1fr); gap:16px; margin-top:18px; }
.carte { border:1px solid var(--trait); border-radius:8px; padding:16px; display:flex; flex-direction:column; gap:10px; background:var(--surface); }
.carte .h { display:flex; align-items:center; gap:12px; }
.carte .h b { font-size:17px; flex:1; }
.carte .corps { display:flex; gap:14px; }
.mini { width:76px; height:76px; flex:none; border:1px solid var(--trait); border-radius:6px; padding:4px; background:#fff; }
.mini svg { width:100%; height:100%; display:block; }
.carte .pied { display:flex; gap:8px; border-top:1px solid var(--trait); padding-top:12px; }
"""


def liste():
    c = rail()
    c += f'<main><div class="tete"><h1>Fiches</h1><span class="carre plein">{ic("plus", 20)}</span></div>'
    c += ('<div class="muet" style="font-size:14px;max-width:760px">Une fiche est une petite page qui s’ouvre en scannant son QR code : collé sur '
          'l’armoire à pharmacie, la porte d’entrée, la chambre d’amis. Le lien seul ne l’ouvre pas.</div>')
    c += '<div class="grille">'
    for ico, coul, nom, etat, pages, blocs, scan in [
        ('medicament', ROUGE_FICHE, 'Pharmacie', 'Publiée', '3 pages', 'Scanner · Symptômes · Numéros utiles', 'Scannée il y a 2 jours'),
        ('wifi', '#0369A1', 'Wi-Fi des invités', 'Publiée', '1 page', 'Texte · Wi-Fi', 'Scannée hier'),
        ('profil', '#7C3AED', 'Baby-sitter', 'Publiée', '4 pages', 'Numéros utiles · Texte · Attention', 'Jamais scannée'),
        ('plante', '#15803D', 'Plantes du salon', 'Brouillon', '2 pages', 'Texte · Image', 'Pas encore publiée'),
    ]:
        tag = 'vert' if etat == 'Publiée' else 'neutre'
        c += (f'<div class="carte"><div class="h">{vig(ico, coul, 40, 8)}<b>{nom}</b><span class="etq {tag}">{etat}</span></div>'
              f'<div class="corps"><div class="mini">{QR}</div><div style="font-size:14px"><div>{pages}</div>'
              f'<div class="sous" style="margin-top:2px">{blocs}</div><div class="sous" style="margin-top:8px">{scan}</div></div></div>'
              f'<div class="pied"><span class="bouton" style="flex:1">Modifier</span><span class="bouton">{ic("fiche", 17)}QR code</span></div></div>')
    c += '</div></main>'
    ecrire('1-liste', 'clair', c, LISTE_CSS)


# ── 2. L'éditeur ───────────────────────────────────────────────────────
EDIT_CSS = SITE_CSS + """
main { padding:18px 24px 0; }
.fil { display:flex; align-items:center; gap:6px; color:var(--gris); font-size:14px; margin-bottom:6px; }
.cols { flex:1; display:flex; gap:20px; min-height:0; margin-top:12px; }
.col-g { width:230px; flex:none; overflow:hidden; }
.col-m { flex:1; min-width:0; overflow:hidden; border:1px solid var(--trait); border-radius:8px; padding:16px; margin-bottom:18px; }
.col-d { width:300px; flex:none; display:flex; flex-direction:column; align-items:center; }
.arbre div { display:flex; align-items:center; gap:8px; height:36px; padding:0 10px; border-radius:6px; font-size:14px; }
.arbre div.actif { background:var(--accent-doux); color:var(--accent); font-weight:600; }
.arbre .n { padding-left:28px; }
.bloc { display:flex; align-items:center; gap:8px; padding:8px; border:1px solid var(--trait); border-radius:6px; margin-bottom:6px; font-size:14px; background:var(--surface); }
.bloc.actif { border:2px solid var(--accent); padding:7px; }
.bloc .p { color:var(--gris); }
.bloc .t { width:26px; height:26px; border-radius:5px; background:var(--douce); color:var(--encre-douce); display:flex; align-items:center; justify-content:center; flex:none; }
.ajout { display:flex; align-items:center; gap:8px; color:var(--accent); font-weight:600; font-size:14px; padding:8px 4px; }
.sympt { border:1px solid var(--trait); border-radius:6px; margin-bottom:8px; }
.sympt .h { display:flex; align-items:center; gap:10px; padding:10px 12px; font-size:15px; }
.sympt.ouvert .h { border-bottom:1px solid var(--trait); }
.sympt .c { padding:4px 12px 12px; }
.art { display:flex; align-items:center; gap:10px; margin-top:8px; }
.art .champ { flex:1; }
.tel-cadre { width:286px; height:600px; border:8px solid #1b1f1e; border-radius:30px; overflow:hidden; position:relative; background:#fff; }
.tel-cadre iframe { width:390px; height:844px; border:0; transform:scale(.692); transform-origin:0 0; }
.seg { display:inline-flex; border:1px solid var(--trait-net); border-radius:6px; overflow:hidden; font-size:13px; margin-bottom:10px; }
.seg span { padding:6px 12px; } .seg span.actif { background:var(--accent-doux); color:var(--accent); font-weight:600; }
"""


def colonne_gauche(page_active, bloc_actif):
    c = '<div class="col-g"><div class="section" style="margin-top:0">Pages</div><div class="arbre">'
    for nom, niveau in [('Accueil', 0), ('Scanner une boîte', 1), ('J’ai un symptôme', 1)]:
        c += f'<div class="{"actif " if nom == page_active else ""}{"n" if niveau else ""}">{ic("page", 16)}{nom}</div>'
    c += f'</div><div class="ajout">{ic("plus", 16)}Page</div>'
    c += f'<div class="section">Blocs de « {page_active} »</div>'
    blocs = {
        'Accueil': [('texte', 'Texte', 'Où est la pharmacie'), ('chevron', 'Bouton', '→ Scanner une boîte'),
                    ('chevron', 'Bouton', '→ J’ai un symptôme'), ('tel', 'Numéros utiles', '4 numéros')],
        'J’ai un symptôme': [('attention', 'Attention', 'Pas un avis médical'), ('thermometre', 'Symptômes', '7 symptômes · Pharmacie')],
    }[page_active]
    for ico, typ, lib in blocs:
        c += (f'<div class="bloc{" actif" if typ == bloc_actif else ""}"><span class="p">{ic("poignee", 16)}</span><span class="t">{ic(ico, 15)}</span>'
              f'<div style="min-width:0"><div class="titre" style="font-size:14px">{typ}</div><div class="sous" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">{lib}</div></div></div>')
    c += f'<div class="ajout">{ic("plus", 16)}Ajouter un bloc</div></div>'
    return c


def entete_editeur():
    return (f'<div class="fil">{ic("retour", 16)}Fiches</div>'
            f'<div class="tete"><h1>{vig("medicament", ROUGE_FICHE, 38, 8)}Pharmacie<span class="etq ambre" style="font-size:13px">Modifications non publiées</span></h1>'
            f'<span class="bouton">{ic("fiche", 17)}QR code et accès</span><span class="bouton plein">Publier</span></div>')


def apercu(fichier):
    return (f'<div class="col-d"><div class="seg"><span class="actif">{ic("oeil", 14)} Aperçu</span><span>Ce que voient les visiteurs</span></div>'
            f'<div class="tel-cadre"><iframe src="{fichier}"></iframe></div></div>')


def editeur():
    c = rail() + '<main>' + entete_editeur() + '<div class="cols">'
    c += colonne_gauche('J’ai un symptôme', 'Symptômes')
    c += '<div class="col-m"><div style="display:flex;align-items:center;gap:10px">'
    c += f'<b style="font-size:17px;flex:1">Symptômes</b><span class="muet">Tableau</span><span class="champ" style="gap:8px">{vig("medicament", ROUGE_FICHE, 22, 5)}Pharmacie {ic("bas", 14)}</span></div>'
    c += f'<div class="sympt ouvert" style="margin-top:14px"><div class="h"><span style="color:var(--gris)">{ic("poignee", 16)}</span><b style="flex:1">Fièvre</b><span class="muet">3 médicaments</span>{ic("bas", 16)}</div><div class="c">'
    c += '<div class="lib">À savoir avant tout <span class="muet">(en haut, en orange)</span></div>'
    c += '<div class="champ">Avant 3 mois, ou fièvre au-delà de 3 jours : appeler le médecin.</div>'
    c += '<div class="lib" style="margin-top:14px">Dans la réserve, et ce qu’il faut savoir</div>'
    for ico, coul, nom, note in [('pilule', '#B91C1C', 'Paracétamol 1 g', 'Adulte : 1 g toutes les 6 h, 4 g par jour au plus.'),
                                 ('pilule', '#DB2777', 'Ibuprofène 400', 'Pas en cas de varicelle, ni pendant la grossesse.'),
                                 ('flacon', '#0369A1', 'Doliprane sirop', 'Selon le poids : la pipette est dans la boîte.')]:
        c += (f'<div class="art">{vig(ico, coul, 28, 6)}<span style="flex:1;font-size:14px;font-weight:600">{nom}</span>'
              f'<span class="carre" style="width:30px;height:30px">{ic("fermer", 14)}</span></div>'
              f'<div class="champ" style="margin:4px 0 0 38px;min-height:34px;padding:6px 10px">{note}</div>')
    c += f'<div class="ajout" style="margin-top:6px">{ic("plus", 16)}Article de la réserve</div></div></div>'
    for nom, n in [('Mal de tête', 2), ('Toux', 1), ('Allergie', 1), ('Brûlure', 1)]:
        c += f'<div class="sympt"><div class="h"><span style="color:var(--gris)">{ic("poignee", 16)}</span><b style="flex:1;font-weight:500">{nom}</b><span class="muet">{n} médicament{"s" if n > 1 else ""}</span>{ic("chevron", 16)}</div></div>'
    c += f'<div class="ajout">{ic("plus", 16)}Symptôme</div></div>'
    c += apercu('p3-fievre-clair.html') + '</div></main>'
    ecrire('2-editeur', 'clair', c, EDIT_CSS)


# ── 3. Ajouter un bloc ────────────────────────────────────────────────
DIALOGUE_CSS = """
.dialogue { position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); background:var(--surface); border-radius:10px; box-shadow:0 20px 60px rgba(0,0,0,.3); padding:22px 24px; }
.dialogue h2 { margin:0 0 4px; font-size:20px; }
.types { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:16px; }
.type { display:flex; gap:12px; border:1px solid var(--trait); border-radius:8px; padding:12px; }
.type .t { width:36px; height:36px; border-radius:7px; background:var(--accent-doux); color:var(--accent); display:flex; align-items:center; justify-content:center; flex:none; }
.type.inter .t { background:var(--accent); color:var(--accent-encre); }
"""


def ajouter_bloc():
    c = rail() + '<main>' + entete_editeur() + '<div class="cols">'
    c += colonne_gauche('Accueil', '') + '<div class="col-m"></div>' + apercu('p1-accueil-clair.html') + '</div></main>'
    c += '<div class="voile"></div><div class="dialogue" style="width:720px"><h2>Ajouter un bloc</h2><div class="muet" style="font-size:14px">Dans la page « Accueil ». Les blocs se réordonnent ensuite en les glissant.</div><div class="types">'
    for ico, nom, desc, inter in [
        ('texte', 'Texte', 'Un titre, un paragraphe, une liste.', False),
        ('attention', 'Attention', 'Un encadré orange ou rouge, en haut de la page.', False),
        ('tel', 'Numéros utiles', 'Un nom, un numéro : on appelle d’un toucher.', False),
        ('image', 'Image', 'Une photo : où est rangé quoi.', False),
        ('chevron', 'Bouton vers une page', 'Un menu : chaque bouton ouvre une page de la fiche.', False),
        ('lien', 'Lien', 'Vers un site : une notice, un tutoriel.', False),
        ('scanner', 'Scanner un code-barres', 'Le visiteur scanne une boîte : ce qu’en dit la réserve.', True),
        ('thermometre', 'Symptômes', 'Une liste de symptômes : ce que la réserve propose pour chacun.', True),
        ('wifi', 'Wi-Fi', 'Le nom du réseau, le mot de passe, et son QR code.', False),
    ]:
        c += f'<div class="type{" inter" if inter else ""}"><span class="t">{ic(ico, 19)}</span><div><div class="titre">{nom}</div><div class="sous">{desc}</div></div></div>'
    c += '</div><div class="muet" style="margin-top:12px">En vert plein : les blocs qui lisent le plugin Stock.</div></div>'
    ecrire('3-ajouter-un-bloc', 'clair', c, EDIT_CSS + DIALOGUE_CSS)


# ── 4. QR code et accès ───────────────────────────────────────────────
def qr_et_acces():
    c = rail() + '<main>' + entete_editeur() + '<div class="cols">'
    c += colonne_gauche('Accueil', '') + '<div class="col-m"></div>' + apercu('p1-accueil-clair.html') + '</div></main>'
    c += '<div class="voile"></div><div class="dialogue" style="width:820px"><h2>QR code et accès</h2>'
    c += '<div style="display:flex;gap:28px;margin-top:14px">'
    c += (f'<div style="width:250px;flex:none;border:1px solid var(--trait);border-radius:8px;padding:16px;text-align:center;background:#fff;color:#0d1211">'
          f'<div style="display:flex;align-items:center;justify-content:center;gap:8px;font-weight:700;font-size:17px">{vig("medicament", ROUGE_FICHE, 26, 6)}Pharmacie</div>'
          f'<div style="width:200px;height:200px;margin:10px auto 6px">{QR.replace("<svg ", "<svg width=200 height=200 ")}</div>'
          f'<div style="font-size:12px;color:#6b7773">Scannez avec l’appareil photo</div></div>')
    c += '<div style="flex:1;min-width:0">'
    c += '<div class="lib" style="margin-top:0">Taille à l’impression</div>'
    c += '<div class="seg" style="font-size:14px"><span>Étiquette 5 cm</span><span class="actif">Carte A6</span><span>Affiche A4</span></div>'
    c += '<div class="lib">Adresse dans le QR code</div><div class="champ" style="justify-content:space-between">https://192.168.1.20:3443<span class="muet">réseau de la maison</span></div>'
    c += ('<div class="muet" style="margin-top:6px">Hors de la maison, le QR code ne mène nulle part. La première fois, le navigateur du visiteur '
          'avertit que le certificat est celui du serveur : c’est attendu. Avec l’app MyHousehold, aucun avertissement.</div>')
    c += ('<div class="lib" style="margin-top:14px">Code à taper en plus <span class="muet">(facultatif)</span></div>'
          '<div style="display:flex;gap:10px;align-items:center"><span class="champ" style="width:140px;letter-spacing:.3em">••••</span>'
          '<span class="muet" style="flex:1">Demandé une fois par téléphone ; le navigateur peut le retenir. Pour une fiche qui ne doit pas s’ouvrir sur une simple photo du QR code.</span></div>')
    c += ('<div style="display:flex;gap:10px;align-items:center;margin-top:16px;padding-top:14px;border-top:1px solid var(--trait)">'
          f'<span class="bouton danger">{ic("tourner", 16)}Nouveau QR code</span><span class="muet" style="flex:1">Ceux déjà imprimés cesseront de marcher.</span></div>')
    c += '</div></div>'
    c += f'<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px"><span class="bouton">Fermer</span><span class="bouton plein">{ic("imprimer", 17)}Imprimer</span></div></div>'
    ecrire('4-qr-et-acces', 'clair', c, EDIT_CSS + DIALOGUE_CSS)


# ── Les pages qu'ouvre le QR code (téléphone) ──────────────────────────
TEL_CSS = """
body { width:390px; height:844px; display:flex; flex-direction:column; background:var(--fond); }
.nav-web { flex:none; height:58px; background:var(--douce); border-bottom:1px solid var(--trait); display:flex; align-items:center; padding:0 12px; gap:8px; }
.nav-web .url { flex:1; height:38px; border-radius:19px; background:var(--surface); border:1px solid var(--trait); display:flex; align-items:center; gap:8px; padding:0 14px; font-size:14px; color:var(--gris); }
.bandeau { flex:none; color:#fff; padding:16px 18px; display:flex; align-items:center; gap:14px; }
.bandeau .v { width:46px; height:46px; border-radius:9px; background:rgba(255,255,255,.18); display:flex; align-items:center; justify-content:center; flex:none; }
.bandeau b { font-size:22px; display:block; line-height:1.2; }
.bandeau span { font-size:13px; opacity:.85; }
.retour { display:flex; align-items:center; gap:6px; font-size:15px; }
.page { flex:1; overflow:hidden; padding:16px 18px; display:flex; flex-direction:column; }
.gros { display:flex; align-items:center; gap:14px; border:1px solid var(--trait); border-radius:8px; padding:14px; margin-bottom:10px; background:var(--surface); }
.gros .t { width:48px; height:48px; border-radius:9px; background:var(--accent); color:var(--accent-encre); display:flex; align-items:center; justify-content:center; flex:none; }
.gros b { font-size:17px; }
.num { display:flex; align-items:center; gap:12px; padding:9px 0; border-bottom:1px solid var(--trait); }
.num .a { width:42px; height:42px; border-radius:6px; border:1px solid var(--accent); color:var(--accent); display:flex; align-items:center; justify-content:center; flex:none; }
.avert { margin-top:auto; font-size:12px; color:var(--gris); border-top:1px solid var(--trait); padding-top:10px; }
.ligne { display:flex; align-items:center; gap:12px; padding:13px 4px; border-bottom:1px solid var(--trait); font-size:16px; }
.med { padding:12px 10px; border-bottom:1px solid var(--trait); }
.med.rouge { background:var(--ligne-rouge); box-shadow:inset 3px 0 0 var(--rouge); }
.med.ambre { background:var(--ligne-ambre); box-shadow:inset 3px 0 0 var(--alerte); }
.med .l1 { display:flex; align-items:center; gap:12px; }
.note { margin:8px 0 0 52px; font-size:14px; color:var(--encre-douce); background:var(--douce); border:1px solid var(--trait); border-radius:6px; padding:8px 10px; }
.camera { flex:1; background:var(--camera); position:relative; display:flex; align-items:center; justify-content:center; }
.viseur { width:280px; height:150px; position:relative; }
.viseur i { position:absolute; width:34px; height:34px; border:4px solid #fff; }
.viseur i:nth-child(1) { top:0; left:0; border-right:0; border-bottom:0; border-radius:8px 0 0 0; }
.viseur i:nth-child(2) { top:0; right:0; border-left:0; border-bottom:0; border-radius:0 8px 0 0; }
.viseur i:nth-child(3) { bottom:0; left:0; border-right:0; border-top:0; border-radius:0 0 0 8px; }
.viseur i:nth-child(4) { bottom:0; right:0; border-left:0; border-top:0; border-radius:0 0 8px 0; }
.viseur .laser { position:absolute; left:14px; right:14px; top:50%; height:2px; background:#2dd4bf; box-shadow:0 0 12px #2dd4bf; }
.feuille { position:absolute; left:0; right:0; bottom:0; background:var(--surface); border-radius:12px 12px 0 0; padding:10px 18px 20px; box-shadow:0 -10px 30px rgba(0,0,0,.3); }
.poignee { width:36px; height:4px; border-radius:2px; background:var(--trait-net); margin:0 auto 12px; }
"""


def tel(nom, theme, corps, url='192.168.1.20:3443/f/k4…'):
    nav = f'<div class="nav-web"><span class="url">{ic("cadenas", 15)}{url}</span></div>'
    ecrire(f'{nom}-{theme}', theme, nav + corps, TEL_CSS)


def bandeau(titre='Pharmacie', sous='Maison des Dupont', retour=None):
    if retour:
        return (f'<div class="bandeau" style="background:{ROUGE_FICHE};padding:12px 18px"><span class="retour">{ic("retour", 20)}{retour}</span></div>')
    return (f'<div class="bandeau" style="background:{ROUGE_FICHE}"><span class="v">{ic("medicament", 26)}</span>'
            f'<div><b>{titre}</b><span>{sous}</span></div></div>')


AVERT = ('<div class="avert">Indications notées par le foyer : ce n’est pas un avis médical. '
         'Urgence : <b>15</b> ou <b>112</b>. Intoxication : centre antipoison.</div>')


def p_accueil(theme):
    c = bandeau() + '<div class="page">'
    c += ('<div style="font-size:15px;color:var(--encre-douce);margin-bottom:14px">Armoire de la salle de bain, étagère du haut. '
          'Les médicaments des enfants sont dans la boîte bleue.</div>')
    for ico, t, s in [('scanner', 'Scanner une boîte', 'Ce que c’est, pour quoi, les précautions'),
                      ('thermometre', 'J’ai un symptôme', 'Ce que la réserve propose')]:
        c += f'<div class="gros"><span class="t">{ic(ico, 26)}</span><div style="flex:1"><b>{t}</b><div class="sous">{s}</div></div>{ic("chevron", 18)}</div>'
    c += '<div class="section">Numéros utiles</div>'
    for nom, num in [('SAMU', '15'), ('Urgences', '112'), ('Centre antipoison', '01 40 05 48 48'), ('Dr Martin', '01 23 45 67 89')]:
        c += f'<div class="num"><div style="flex:1"><div class="titre">{nom}</div><div class="sous">{num}</div></div><span class="a">{ic("tel", 19)}</span></div>'
    c += AVERT + '</div>'
    tel('p1-accueil', theme, c)


def p_symptomes(theme):
    c = bandeau(retour='Pharmacie') + '<div class="page">'
    c += '<div style="font-size:22px;font-weight:700;margin-bottom:6px">J’ai un symptôme</div>'
    for nom, n, etat in [('Fièvre', '2 dans la réserve', ''), ('Mal de tête', '2 dans la réserve', ''), ('Toux', '1 dans la réserve', ''),
                         ('Allergie', 'À racheter', 'rouge'), ('Brûlure', '1 dans la réserve', ''), ('Coupure', '2 dans la réserve', ''),
                         ('Nausée', 'Rien dans la réserve', 'gris')]:
        sous = f'<span class="etq rouge">{n}</span>' if etat == 'rouge' else f'<span class="sous">{n}</span>'
        c += f'<div class="ligne"><span style="flex:1">{nom}</span>{sous}<span style="color:var(--gris)">{ic("chevron", 18)}</span></div>'
    c += AVERT + '</div>'
    tel('p2-symptomes', theme, c)


def p_fievre(theme):
    c = bandeau(retour='J’ai un symptôme') + '<div class="page">'
    c += '<div style="font-size:22px;font-weight:700;margin-bottom:10px">Fièvre</div>'
    c += f'<div class="attention">{ic("attention", 18)}<div>Avant 3 mois, ou fièvre au-delà de 3 jours : <b>appeler le médecin.</b></div></div>'
    c += '<div class="section">Dans la réserve</div>'
    for ico, coul, nom, etat, info, note in [
        ('pilule', '#B91C1C', 'Paracétamol 1 g', '', '2 en stock · jusqu’en mars 2027', 'Adulte : 1 g toutes les 6 h, 4 g par jour au plus.'),
        ('pilule', '#DB2777', 'Ibuprofène 400', 'ambre', 'Périme dans 12 jours', 'Pas en cas de varicelle, ni pendant la grossesse.'),
        ('flacon', '#0369A1', 'Doliprane sirop', 'rouge', 'Plus en stock', 'Selon le poids : la pipette est dans la boîte.'),
    ]:
        info_html = f'<span class="etq {etat}" style="margin-top:3px">{info}</span>' if etat else f'<div class="sous">{info}</div>'
        c += (f'<div class="med {etat}"><div class="l1">{vig(ico, coul, 40, 8)}<div><div class="titre">{nom}</div>{info_html}</div></div>'
              f'<div class="note">{note}</div></div>')
    c += AVERT + '</div>'
    tel('p3-fievre', theme, c)


def p_scanner(theme):
    c = bandeau(retour='Pharmacie')
    c += ('<div class="camera"><div style="position:absolute;top:22px;left:0;right:0;text-align:center;color:#fff;font-size:15px">Visez le code-barres de la boîte</div>'
          '<div class="viseur" style="margin-bottom:300px"><i></i><i></i><i></i><i></i><span class="laser"></span></div>')
    c += '<div class="feuille"><div class="poignee"></div>'
    c += (f'<div style="display:flex;align-items:center;gap:12px">{vig("pilule", "#DB2777", 46, 9)}<div style="flex:1"><div style="font-size:19px;font-weight:700">Ibuprofène 400</div>'
          f'<div class="sous">Dans la réserve : 1 boîte</div></div><span class="etq ambre">Périme le 18 déc.</span></div>')
    c += '<div class="lib">Pour</div><div style="display:flex;gap:6px"><span class="etq neutre">Fièvre</span><span class="etq neutre">Mal de tête</span><span class="etq neutre">Douleur</span></div>'
    c += '<div class="lib">Posologie notée</div><div style="font-size:14px">Adulte : 1 comprimé toutes les 6 h.</div>'
    c += f'<div class="attention" style="margin-top:12px">{ic("attention", 18)}<div>Pas en cas de varicelle, ni pendant la grossesse.</div></div>'
    c += f'<div style="display:flex;gap:10px;margin-top:14px"><span class="bouton" style="flex:1">{ic("clavier", 17)}Saisir le code</span><span class="bouton plein" style="flex:1">{ic("scanner", 17)}Scanner une autre</span></div></div></div>'
    tel('p4-scanner', theme, c)


def p_code(theme):
    c = bandeau() + '<div class="page" style="padding-top:28px">'
    c += f'<div style="display:flex;justify-content:center;color:var(--gris)">{ic("cadenas", 34, 1.8)}</div>'
    c += '<div style="text-align:center;font-size:19px;font-weight:700;margin-top:8px">Code de la fiche</div>'
    c += '<div class="muet" style="text-align:center;font-size:14px;margin-top:4px">Demandé une fois sur ce téléphone.</div>'
    c += '<div class="champ" style="margin-top:20px;height:52px;font-size:24px;letter-spacing:.4em;justify-content:center;border:2px solid var(--accent)">••••</div>'
    c += ('<div style="display:flex;align-items:center;gap:10px;margin-top:14px;font-size:14px"><span style="width:20px;height:20px;border-radius:4px;background:var(--accent);'
          f'color:#fff;display:flex;align-items:center;justify-content:center">{ic("coche", 15, 3)}</span>Retenir sur ce téléphone</div>')
    c += '<span class="bouton plein" style="margin-top:20px;height:48px;font-size:16px">Ouvrir</span>'
    c += '<div class="muet" style="margin-top:14px;text-align:center">Le navigateur peut proposer de l’enregistrer, comme un mot de passe.</div></div>'
    tel('p5-code', theme, c)


def p_sans_cle(theme):
    c = '<div class="page" style="align-items:center;justify-content:center;text-align:center">'
    c += f'<span style="width:56px;height:56px;border-radius:12px;background:var(--accent);color:#fff;display:flex;align-items:center;justify-content:center">{ic("fiche", 30)}</span>'
    c += '<div style="font-size:20px;font-weight:700;margin-top:16px">Scannez le QR code</div>'
    c += '<div class="muet" style="font-size:15px;margin-top:6px;max-width:280px">Cette page s’ouvre en scannant le QR code collé à côté. Le lien seul ne suffit pas.</div></div>'
    tel('p6-sans-qr', theme, c, url='192.168.1.20:3443/f/k4…')


if __name__ == '__main__':
    for th in ('clair', 'sombre'):
        p_accueil(th)
        p_fievre(th)
    p_symptomes('clair')
    p_scanner('clair')
    p_code('clair')
    p_sans_cle('clair')
    liste()
    editeur()
    ajouter_bloc()
    qr_et_acces()
    print('ok')
