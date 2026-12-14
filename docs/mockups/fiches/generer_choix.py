"""Proposition : le bloc « Symptômes » devient deux blocs génériques.

    python3 docs/mockups/fiches/generer_choix.py && node docs/mockups/fiches/rendre.js

« Choix multiples » et « Choix unique » : le foyer écrit une question,
la liste de tous les choix possibles (à part, en haut), puis, en dessous,
ce que donne chaque choix ou chaque combinaison de choix : des
propositions (articles du stock ou propositions libres), une page de la
fiche ou un lien. Un résultat peut aussi porter une note « à savoir ».

Choix multiples : un résultat s'affiche quand tous ses choix sont touchés ;
les combinaisons les plus précises d'abord.
Choix unique : un résultat par choix ; une page ou un lien s'ouvre d'un
toucher, des propositions s'affichent sous la liste.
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
"""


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
    c += '<div style="font-size:22px;font-weight:700;margin-bottom:4px">Un souci ?</div>'
    for nom, oui, sorte in [('Plus de courant', False, 'page'), ('Fuite d’eau', False, 'page'), ('Pas de chauffage', False, 'lien'),
                            ('Pas d’internet', False, 'page'), ('Les poubelles', True, '')]:
        q = {'page': ic('chevron', 18), 'lien': f'notice {ic("lien", 15)}', '': ''}[sorte]
        c += f'<div class="radio{" oui" if oui else ""}"><span class="r"></span><span style="flex:1">{nom}</span><span class="q">{q}</span></div>'
        if oui:
            c += '<div class="sous-res">'
            for ico, titre, note in [('agenda', 'Bac jaune : mardi soir', 'Sortir après 19 h, rentrer le mercredi.'),
                                     ('agenda', 'Bac vert : vendredi soir', 'Le bac est derrière le portillon.'),
                                     ('plante', 'Compost', 'Le seau sous l’évier, à vider au fond du jardin.')]:
                c += f'<div class="prop"><span class="libre">{ic(ico, 20)}</span><div class="txt"><div class="titre">{titre}</div><div class="note">{note}</div></div></div>'
            c += '</div>'
    c += ('<div class="muet" style="margin-top:12px">Un choix qui mène à une page ou à un lien l’ouvre directement ; '
          'les autres affichent leur résultat sous la liste.</div>')
    c += '</div>'
    tel('pc2-choix-unique', theme, c)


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


def editeur_unique():
    c = rail() + '<main>' + entete('La maison', 'maison', BLEU_FICHE) + '<div class="cols">'
    c += gauche([('Accueil', 0), ('Le tableau électrique', 1), ('Couper l’eau', 1), ('Wi-Fi', 1)], 'Accueil',
                [('texte', 'Texte', 'Bienvenue', False), ('coche', 'Choix unique', '5 choix · 4 résultats', True), ('tel', 'Numéros utiles', '3 numéros', False)])
    c += '<div class="col-m">'
    c += '<div style="display:flex;align-items:center;gap:8px"><b style="font-size:16px;flex:1">Choix unique</b><span class="muet">Question</span></div>'
    c += '<div class="champ" style="margin-top:6px">Un souci ?</div>'
    c += '<div class="ligne-r"><span class="muet" style="flex:1">Présentation</span><span class="seg" style="margin:0"><span class="actif">Liste</span><span>Puces</span></span></div>'
    c += '<div class="section" style="margin-top:12px">Tous les choix <span class="ajout" style="padding:0">' + ic('plus', 14) + 'Choix</span></div>'
    c += puces(['Plus de courant', 'Fuite d’eau', 'Pas de chauffage', 'Pas d’internet', 'Les poubelles'], petite=True)
    c += '<div class="section" style="margin-top:14px">Ce que donne chaque choix</div>'
    champ = '<span class="champ" style="min-height:28px;padding:3px 8px;flex:1">{}</span>'
    c += resultat(['Plus de courant'], 'page', champ.format(ic('page', 14) + '&nbsp;Le tableau électrique'))
    c += resultat(['Fuite d’eau'], 'page', champ.format(ic('page', 14) + '&nbsp;Couper l’eau'), 'la vanne est sous l’évier.')
    c += resultat(['Pas de chauffage'], 'lien', champ.format('Notice de la chaudière · pdf'))
    c += resultat(['Les poubelles'], 'prop', mini('agenda', None, 'Bac jaune : mardi') + mini('agenda', None, 'Bac vert : vendredi')
                  + mini('plante', None, 'Compost') + f'<span class="ajt">{ic("plus", 13)}</span>')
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
        ('coche', 'Choix unique', 'On touche un choix : il ouvre une page, un lien, ou montre des propositions.', False),
        ('scanner', 'Scanner un code-barres', 'Le visiteur scanne un article : ce qu’en dit le stock.', True),
        ('wifi', 'Wi-Fi', 'Le nom du réseau, le mot de passe, et son QR code.', False),
    ]:
        c += f'<div class="type{" inter" if inter else ""}"><span class="t">{ic(ico, 19)}</span><div><div class="titre">{nom}</div><div class="sous">{desc}</div></div></div>'
    c += ('</div><div class="muet" style="margin-top:12px">En vert plein : le bloc qui lit le stock. Les blocs Choix proposent des articles du stock '
          's’il est activé, ou des propositions libres.</div></div>')
    ecrire('c2-ajouter-un-bloc', 'clair', c, EDIT_CSS + DIALOGUE_CSS)


if __name__ == '__main__':
    p_multiples('clair')
    p_multiples('sombre')
    p_unique('clair')
    editeur_multiples()
    editeur_unique()
    ajouter_bloc_choix()
    print('ok')
