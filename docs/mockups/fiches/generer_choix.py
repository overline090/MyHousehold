"""Proposition : le bloc « Symptômes » devient deux blocs génériques.

    python3 docs/mockups/fiches/generer_choix.py && node docs/mockups/fiches/rendre.js

« Choix multiples » et « Choix unique » : le foyer écrit une question,
la liste de tous les choix possibles (à part, en haut), puis, en dessous,
ce que donne chaque choix ou chaque combinaison de choix : des
propositions (articles du stock ou propositions libres), une page de la
fiche ou un lien. Un résultat peut aussi porter une note « à savoir ».

Choix multiples : un résultat s'affiche quand tous ses choix sont touchés ;
les combinaisons les plus précises d'abord.
Chaque choix (des deux blocs) peut avoir une image, un titre et une
description, chacun facultatif (au moins une image ou un titre).

Choix unique : pas de liste à part ; chaque choix mène directement à une
page de la fiche (ou à un lien) : choix → page.
"""
from generer import (DIALOGUE_CSS, EDIT_CSS, ROUGE_FICHE, TEL_CSS, ecrire, ic, rail, vig)

BLEU_FICHE = '#1D4ED8'

CHOIX_CSS = """
.puces { display:flex; flex-wrap:wrap; gap:8px; }
.puce { height:38px; padding:0 14px; border-radius:19px; border:1px solid var(--trait-net); background:var(--surface); display:inline-flex; align-items:center; gap:6px; font-size:15px; }
.puce.oui { background:var(--accent); border-color:var(--accent); color:var(--accent-encre); font-weight:600; }
.puce.petite { height:26px; padding:0 9px; font-size:13px; border-radius:13px; }
.prop { display:flex; gap:12px; padding:10px; border-bottom:1px solid var(--trait); }
.prop.rouge { background:var(--ligne-rouge); box-shadow:inset 3px 0 0 var(--rouge); }
.prop.ambre { background:var(--ligne-ambre); box-shadow:inset 3px 0 0 var(--alerte); }
.prop .txt { flex:1; min-width:0; }
.prop .note { margin:4px 0 0; font-size:14px; color:var(--encre-douce); background:none; border:0; padding:0; }
.compte { font-size:12px; font-weight:700; letter-spacing:.06em; text-transform:uppercase; color:var(--gris); margin:14px 0 4px; display:flex; align-items:center; gap:6px; }
.libre { width:40px; height:40px; border-radius:8px; background:var(--accent-doux); color:var(--accent); display:flex; align-items:center; justify-content:center; flex:none; }
.vers { display:flex; align-items:center; gap:12px; border:1px solid var(--accent); border-radius:8px; padding:12px 14px; color:var(--accent); font-weight:600; font-size:16px; }
.vers span.f { flex:1; }
.radio { display:flex; align-items:center; gap:12px; padding:12px 4px; border-bottom:1px solid var(--trait); font-size:16px; }
.radio .r { width:22px; height:22px; border-radius:50%; border:2px solid var(--trait-net); flex:none; }
.radio.oui .r { border:7px solid var(--accent); }
.radio.oui { font-weight:600; }
.radio .q { color:var(--gris); font-size:13px; display:flex; align-items:center; gap:4px; }
.sous-res { margin:0 0 4px 34px; }
.photo { flex:none; border-radius:8px; display:flex; align-items:center; justify-content:center; color:rgba(255,255,255,.85); }
.carte { display:flex; align-items:center; gap:12px; border:1px solid var(--trait-net); border-radius:10px; padding:10px; margin-bottom:10px; background:var(--surface); }
.carte .txt { flex:1; min-width:0; }
.carte .t { font-weight:600; font-size:16px; }
.carte .d { font-size:14px; color:var(--encre-douce); margin-top:2px; }
.carte .fin { color:var(--accent); display:flex; gap:6px; align-items:center; flex:none; }
.carte.seule { padding:0; overflow:hidden; display:block; position:relative; }
.carte.seule .fin { position:absolute; right:10px; bottom:10px; background:rgba(0,0,0,.45); color:#fff; border-radius:14px; padding:4px 8px; }
.tuiles { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
.tuile { border:1px solid var(--trait-net); border-radius:10px; overflow:hidden; background:var(--surface); position:relative; }
.tuile.oui { border:2px solid var(--accent); }
.tuile .c { padding:7px 10px 9px; }
.tuile .t { font-weight:600; font-size:15px; }
.tuile .d { font-size:12px; color:var(--gris); }
.tuile .ok { position:absolute; top:6px; right:6px; width:24px; height:24px; border-radius:50%; background:var(--accent); color:var(--accent-encre); display:flex; align-items:center; justify-content:center; }
"""

EDIT_CHOIX_CSS = EDIT_CSS + CHOIX_CSS + """
.col-m { padding:14px 16px; }
.bascule { width:36px; height:20px; border-radius:10px; background:var(--accent); position:relative; flex:none; }
.bascule::after { content:''; position:absolute; right:2px; top:2px; width:16px; height:16px; border-radius:50%; background:#fff; }
.res { border:1px solid var(--trait); border-radius:6px; padding:8px 10px; margin-bottom:7px; font-size:13px; }
.res .h { display:flex; align-items:center; gap:6px; flex-wrap:wrap; }
.res .q { color:var(--gris); font-size:12px; font-weight:600; }
.res .fl { color:var(--gris); margin:0 2px; }
.res .a { display:flex; align-items:center; gap:8px; margin-top:6px; }
.res .mini { display:inline-flex; align-items:center; gap:5px; border:1px solid var(--trait); border-radius:5px; padding:2px 7px 2px 3px; background:var(--douce); }
.res .ajt { color:var(--accent); font-weight:600; display:inline-flex; align-items:center; gap:3px; }
.res .sav { margin-top:6px; color:var(--alerte-encre); background:var(--alerte-fond); border-radius:5px; padding:3px 8px; }
.res .x { margin-left:auto; color:var(--gris); }
.sorte { display:inline-flex; align-items:center; gap:4px; font-size:12px; font-weight:600; color:var(--accent); background:var(--accent-doux); border-radius:4px; padding:2px 7px; }
.ligne-r { display:flex; align-items:center; gap:10px; font-size:14px; margin-top:8px; }
.choix-l { display:flex; align-items:center; gap:8px; height:32px; border-bottom:1px solid var(--trait); font-size:14px; }
.choix-l .p { color:var(--gris); }
.ce { border:1px solid var(--trait); border-radius:6px; padding:8px; margin-bottom:7px; display:flex; gap:8px; align-items:flex-start; font-size:13px; }
.ce .p, .ce .x { color:var(--gris); flex:none; margin-top:6px; }
.ce .champs { flex:1; min-width:0; display:flex; flex-direction:column; gap:5px; }
.ce .champ { min-height:28px; padding:3px 8px; font-size:13px; }
.ce .vide { color:var(--gris); font-style:italic; }
.ce .va { display:flex; align-items:center; gap:6px; }
.ce .va .cible { flex:1; gap:6px; color:var(--accent); }
.ce .va .cible .f { flex:1; color:var(--encre); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.ajout-img { width:52px; height:52px; border:1px dashed var(--trait-net); border-radius:6px; color:var(--gris); display:flex; flex-direction:column; align-items:center; justify-content:center; font-size:10px; flex:none; }
.cp { display:flex; align-items:center; gap:6px; margin-bottom:7px; font-size:13px; }
.cp .p, .cp .x, .cp .fl { color:var(--gris); flex:none; }
.cp .champ { min-height:32px; padding:4px 8px; font-size:13px; flex:1; min-width:0; }
.cp .cible { flex:1.3; gap:6px; color:var(--accent); }
.cp .cible .f { flex:1; color:var(--encre); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
"""


def photo(teintes, l, h, ico='image', r=8):
    return (f'<span class="photo" style="width:{l};height:{h}px;border-radius:{r}px;'
            f'background:linear-gradient(135deg,{teintes[0]},{teintes[1]})">{ic(ico, 22)}</span>')


ORANGE, GRIS_B, BRUN, VERT_P, JAUNE, ROSE = (('#f59e0b', '#b45309'), ('#94a3b8', '#475569'), ('#d6a77a', '#8b5a2b'),
                                             ('#86efac', '#15803d'), ('#fde68a', '#ca8a04'), ('#fca5a5', '#dc2626'))


def tel(nom, theme, corps):
    nav = f'<div class="nav-web"><span class="url">{ic("cadenas", 15)}192.168.1.20:3443/f/k4…</span></div>'
    ecrire(f'{nom}-{theme}', theme, nav + corps, TEL_CSS + CHOIX_CSS)


def retour(texte, couleur):
    return f'<div class="bandeau" style="background:{couleur};padding:12px 18px"><span class="retour">{ic("retour", 20)}{texte}</span></div>'


def puces(options, choisies=(), petite=False):
    out = '<div class="puces">'
    for o in options:
        oui = o in choisies
        out += f'<span class="puce{" oui" if oui else ""}{" petite" if petite else ""}">{ic("coche", 13, 3) if oui and not petite else ""}{o}</span>'
    return out + '</div>'


SYMPTOMES = ['Fièvre', 'Mal de tête', 'Toux', 'Allergie', 'Brûlure', 'Coupure', 'Nausée']


# ── Le visiteur : choix multiples (pharmacie) ──────────────────────────
def p_multiples(theme):
    c = retour('Pharmacie', ROUGE_FICHE) + '<div class="page">'
    c += '<div style="font-size:22px;font-weight:700">Qu’est-ce qui ne va pas ?</div>'
    c += '<div class="muet" style="margin:2px 0 10px;font-size:14px">Touchez un ou plusieurs choix.</div>'
    c += puces(SYMPTOMES, {'Fièvre', 'Mal de tête', 'Allergie'})
    # Le résultat le plus précis d'abord : la combinaison Fièvre + Mal de tête.
    c += '<div class="compte">Fièvre + Mal de tête</div>'
    for ico, coul, nom, etat, info, note in [
        ('pilule', '#B91C1C', 'Paracétamol 1 g', '', '2 boîtes · jusqu’en mars 2027', 'Adulte : 1 g toutes les 6 h, 4 g par jour au plus.'),
        ('pilule', '#DB2777', 'Ibuprofène 400', 'ambre', 'Périme dans 12 jours', 'Pas en cas de varicelle.'),
    ]:
        info_html = f'<span class="etq {etat}">{info}</span>' if etat else f'<div class="sous">{info}</div>'
        c += f'<div class="prop {etat}">{vig(ico, coul, 40, 8)}<div class="txt"><div class="titre">{nom}</div>{info_html}<div class="note">{note}</div></div></div>'
    c += '<div class="compte">Allergie</div>'
    c += f'<div class="vers">{ic("page", 20)}<span class="f">Allergies : que faire</span>{ic("chevron", 18)}</div>'
    c += '<div class="compte">Fièvre</div>'
    c += f'<div class="attention" style="margin-bottom:4px">{ic("attention", 18)}<div>Avant 3 mois, ou au-delà de 3 jours : appeler le médecin.</div></div>'
    c += (f'<div class="prop rouge">{vig("flacon", "#0369A1", 40, 8)}<div class="txt"><div class="titre">Doliprane sirop</div>'
          '<span class="etq rouge">Plus en stock</span></div></div>')
    c += '</div>'
    tel('pc1-choix-multiples', theme, c)


# ── Le visiteur : choix unique (la maison, pour qui la garde) ──────────
def p_unique(theme):
    c = retour('La maison', BLEU_FICHE) + '<div class="page">'
    c += '<div style="font-size:22px;font-weight:700;margin-bottom:12px">Un souci ?</div>'
    chev = ic('chevron', 18)
    lien = f'<span class="muet">notice</span>{ic("lien", 16)}'
    # Image + titre + description.
    c += (f'<div class="carte">{photo(GRIS_B, "64px", 64, "attention")}<div class="txt"><div class="t">Plus de courant</div>'
          f'<div class="d">Le tableau est dans l’entrée, derrière la porte.</div></div><span class="fin">{chev}</span></div>')
    # Titre seul.
    c += f'<div class="carte"><div class="txt"><div class="t">Fuite d’eau</div></div><span class="fin">{chev}</span></div>'
    # Image + titre, vers un lien.
    c += (f'<div class="carte">{photo(ORANGE, "64px", 64)}<div class="txt"><div class="t">Pas de chauffage</div></div>'
          f'<span class="fin">{lien}</span></div>')
    # Titre + description.
    c += (f'<div class="carte"><div class="txt"><div class="t">Pas d’internet</div>'
          f'<div class="d">Redémarrer la box avant tout.</div></div><span class="fin">{chev}</span></div>')
    # Image seule.
    c += f'<div class="carte seule">{photo(VERT_P, "100%", 110, "image", 0)}<span class="fin">{chev}</span></div>'
    c += '</div>'
    tel('pc2-choix-unique', theme, c)


# ── Choix multiples avec images : des tuiles à cocher ─────────────────
def p_multiples_images(theme):
    c = retour('La cuisine', '#C2410C') + '<div class="page">'
    c += '<div style="font-size:22px;font-weight:700">Il reste quoi au frigo ?</div>'
    c += '<div class="muet" style="margin:2px 0 10px;font-size:14px">Touchez un ou plusieurs choix.</div>'
    c += '<div class="tuiles">'
    for teintes, titre, desc, oui in [(JAUNE, 'Œufs', 'Au moins 3', True), (ORANGE, 'Fromage', 'Râpé ou en bloc', True),
                                      (BRUN, 'Pâtes', '', False), (ROSE, 'Tomates', 'Fraîches ou en boîte', False)]:
        ok = f'<span class="ok">{ic("coche", 14, 3)}</span>' if oui else ''
        d = f'<div class="d">{desc}</div>' if desc else ''
        c += f'<div class="tuile{" oui" if oui else ""}">{photo(teintes, "100%", 78, "image", 0)}{ok}<div class="c"><div class="t">{titre}</div>{d}</div></div>'
    c += '</div>'
    c += '<div class="compte">Œufs + Fromage</div>'
    c += f'<div class="vers">{ic("page", 20)}<span class="f">Omelette au fromage</span>{ic("chevron", 18)}</div>'
    c += '<div class="compte">Œufs</div>'
    c += f'<div class="vers">{ic("page", 20)}<span class="f">Œufs à la coque</span>{ic("chevron", 18)}</div>'
    c += '</div>'
    tel('pc3-choix-multiples-images', theme, c)


# ── L'éditeur ─────────────────────────────────────────────────────────
def entete(nom, icone, couleur):
    return (f'<div class="fil">{ic("retour", 16)}Fiches</div>'
            f'<div class="tete"><h1>{vig(icone, couleur, 38, 8)}{nom}<span class="etq ambre" style="font-size:13px">Modifications non publiées</span></h1>'
            f'<span class="bouton">{ic("fiche", 17)}QR code et accès</span><span class="bouton plein">Publier</span></div>')


def gauche(pages, active, blocs):
    c = '<div class="col-g"><div class="section" style="margin-top:0">Pages</div><div class="arbre">'
    for nom, niveau in pages:
        c += f'<div class="{"actif " if nom == active else ""}{"n" if niveau else ""}">{ic("page", 16)}{nom}</div>'
    c += f'</div><div class="ajout">{ic("plus", 16)}Page</div><div class="section">Blocs de la page</div>'
    for ico, typ, lib, actif in blocs:
        c += (f'<div class="bloc{" actif" if actif else ""}"><span class="p">{ic("poignee", 16)}</span><span class="t">{ic(ico, 15)}</span>'
              f'<div><div class="titre" style="font-size:14px">{typ}</div><div class="sous">{lib}</div></div></div>')
    return c + f'<div class="ajout">{ic("plus", 16)}Ajouter un bloc</div></div>'


def apercu(fichier):
    return (f'<div class="col-d"><div class="seg"><span class="actif">{ic("oeil", 14)} Aperçu</span><span>Ce que voient les visiteurs</span></div>'
            f'<div class="tel-cadre"><iframe src="{fichier}"></iframe></div></div>')


def resultat(quand, sorte, contenu, savoir=None):
    """Une ligne « Quand … → … » de l'éditeur."""
    lib = {'prop': ('stock', 'Propositions'), 'page': ('page', 'Page'), 'lien': ('lien', 'Lien')}[sorte]
    c = '<div class="res"><div class="h"><span class="q">Quand</span>'
    c += ''.join(f'<span class="puce petite oui">{q}</span>' for q in quand)
    c += f'<span class="fl">→</span><span class="sorte">{ic(lib[0], 12)}{lib[1]}</span><span class="x">{ic("fermer", 14)}</span></div>'
    c += f'<div class="a">{contenu}</div>'
    if savoir:
        c += f'<div class="sav">À savoir : {savoir}</div>'
    return c + '</div>'


def mini(ico, coul, nom):
    v = vig(ico, coul, 20, 4) if coul else f'<span class="libre" style="width:20px;height:20px;border-radius:4px">{ic(ico, 12)}</span>'
    return f'<span class="mini">{v}{nom}</span>'


def editeur_multiples():
    c = rail() + '<main>' + entete('Pharmacie', 'medicament', ROUGE_FICHE) + '<div class="cols">'
    c += gauche([('Accueil', 0), ('Scanner un article', 1), ('J’ai un symptôme', 1), ('Allergies : que faire', 1)], 'J’ai un symptôme',
                [('coche', 'Choix multiples', '7 choix · 4 résultats', True)])
    c += '<div class="col-m">'
    c += '<div style="display:flex;align-items:center;gap:8px"><b style="font-size:16px;flex:1">Choix multiples</b><span class="muet">Question</span></div>'
    c += '<div class="champ" style="margin-top:6px">Qu’est-ce qui ne va pas ?</div>'
    c += '<div class="section" style="margin-top:12px">Tous les choix <span class="ajout" style="padding:0">' + ic('plus', 14) + 'Choix</span></div>'
    c += puces(SYMPTOMES, petite=True)
    c += ('<div class="section" style="margin-top:14px">Ce que donnent les choix <span class="ajout" style="padding:0">'
          + ic('plus', 14) + 'Résultat</span></div>')
    c += resultat(['Fièvre', 'Mal de tête'], 'prop',
                  mini('pilule', '#B91C1C', 'Paracétamol 1 g') + mini('pilule', '#DB2777', 'Ibuprofène 400') + f'<span class="ajt">{ic("plus", 13)}</span>')
    c += resultat(['Fièvre'], 'prop', mini('flacon', '#0369A1', 'Doliprane sirop') + f'<span class="ajt">{ic("plus", 13)}</span>',
                  'avant 3 mois, ou au-delà de 3 jours : appeler le médecin.')
    c += resultat(['Allergie'], 'page', f'<span class="champ" style="min-height:28px;padding:3px 8px;flex:1">{ic("page", 14)}&nbsp;Allergies : que faire</span>')
    c += resultat(['Toux'], 'lien', '<span class="champ" style="min-height:28px;padding:3px 8px;flex:1">Notice du sirop · notice.exemple.fr/…</span>')
    c += ('<div class="muet" style="margin-top:4px">Un résultat s’affiche quand tous ses choix sont touchés ; les combinaisons les plus précises '
          'd’abord. Sans résultat : « Rien de prévu pour ce choix ».</div>')
    c += '</div>' + apercu('pc1-choix-multiples-clair.html') + '</div></main>'
    ecrire('c1-editeur-choix-multiples', 'clair', c, EDIT_CHOIX_CSS)


def choix_editeur(image, titre, desc, sorte, cible):
    img = photo(image, '52px', 52, 'image', 6) if image else f'<span class="ajout-img">{ic("plus", 14)}Image</span>'
    t = f'<span class="champ">{titre}</span>' if titre else '<span class="champ vide">Titre (facultatif)</span>'
    d = f'<span class="champ">{desc}</span>' if desc else '<span class="champ vide">Description (facultatif)</span>'
    return (f'<div class="ce"><span class="p">{ic("poignee", 15)}</span>{img}<div class="champs">{t}{d}'
            f'<div class="va"><span class="muet">Ouvre</span><span class="champ cible">{ic(sorte, 14)}<span class="f">{cible}</span>{ic("bas", 13)}</span></div></div>'
            f'<span class="x">{ic("fermer", 14)}</span></div>')


def editeur_unique():
    c = rail() + '<main>' + entete('La maison', 'maison', BLEU_FICHE) + '<div class="cols">'
    c += gauche([('Accueil', 0), ('Le tableau électrique', 1), ('Couper l’eau', 1), ('Wi-Fi', 1), ('Le jardin', 1)], 'Accueil',
                [('texte', 'Texte', 'Bienvenue', False), ('coche', 'Choix unique', '5 choix', True), ('tel', 'Numéros utiles', '3 numéros', False)])
    c += '<div class="col-m">'
    c += '<div style="display:flex;align-items:center;gap:8px"><b style="font-size:16px;flex:1">Choix unique</b><span class="muet">Question</span></div>'
    c += '<div class="champ" style="margin-top:6px">Un souci ?</div>'
    c += ('<div class="section" style="margin-top:12px">Les choix <span class="muet" style="text-transform:none;letter-spacing:0;font-weight:400">'
          'image, titre, description : chacun facultatif</span></div>')
    c += choix_editeur(GRIS_B, 'Plus de courant', 'Le tableau est dans l’entrée, derrière la porte.', 'page', 'Le tableau électrique')
    c += choix_editeur(None, 'Fuite d’eau', None, 'page', 'Couper l’eau')
    c += choix_editeur(ORANGE, 'Pas de chauffage', None, 'lien', 'Notice de la chaudière · pdf')
    c += choix_editeur(VERT_P, None, None, 'page', 'Le jardin')
    c += f'<div class="ajout" style="padding-left:0">{ic("plus", 16)}Choix</div>'
    c += '<div class="muet">Un choix doit avoir au moins une image ou un titre. Une image seule demande un texte pour les lecteurs d’écran.</div>'
    c += '</div>' + apercu('pc2-choix-unique-clair.html') + '</div></main>'
    ecrire('c3-editeur-choix-unique', 'clair', c, EDIT_CHOIX_CSS)


def ajouter_bloc_choix():
    c = rail() + '<main style="padding:24px 30px"><div class="tete"><h1>Pharmacie</h1></div></main>'
    c += '<div class="voile"></div><div class="dialogue" style="width:760px"><h2>Ajouter un bloc</h2><div class="muet" style="font-size:14px">Dans la page « Accueil ».</div><div class="types">'
    for ico, nom, desc, inter in [
        ('texte', 'Texte', 'Un titre, un paragraphe, une liste.', False),
        ('attention', 'Attention', 'Un encadré orange ou rouge.', False),
        ('tel', 'Numéros utiles', 'Un nom, un numéro : on appelle d’un toucher.', False),
        ('image', 'Image', 'Une photo : où est rangé quoi.', False),
        ('chevron', 'Bouton vers une page', 'Un menu : chaque bouton ouvre une page de la fiche.', False),
        ('lien', 'Lien', 'Vers un site : une notice, un tutoriel.', False),
        ('coche', 'Choix multiples', 'On touche plusieurs choix : la fiche montre ce que donne leur combinaison.', False),
        ('coche', 'Choix unique', 'Une question, des choix : chacun ouvre sa page ou son lien.', False),
        ('scanner', 'Scanner un code-barres', 'Le visiteur scanne un article : ce qu’en dit le stock.', True),
        ('wifi', 'Wi-Fi', 'Le nom du réseau, le mot de passe, et son QR code.', False),
    ]:
        c += f'<div class="type{" inter" if inter else ""}"><span class="t">{ic(ico, 19)}</span><div><div class="titre">{nom}</div><div class="sous">{desc}</div></div></div>'
    c += ('</div><div class="muet" style="margin-top:12px">En vert plein : le bloc qui lit le stock. Le bloc Choix multiples propose des articles du stock '
          's’il est activé, ou des propositions libres.</div></div>')
    ecrire('c2-ajouter-un-bloc', 'clair', c, EDIT_CSS + DIALOGUE_CSS)


if __name__ == '__main__':
    p_multiples('clair')
    p_multiples('sombre')
    p_unique('clair')
    p_multiples_images('clair')
    editeur_multiples()
    editeur_unique()
    ajouter_bloc_choix()
    print('ok')
