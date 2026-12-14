"""Proposition : le bloc « Symptômes » devient un bloc générique « Choix ».

    python3 docs/mockups/fiches/generer_choix.py && node docs/mockups/fiches/rendre.js

Un sélecteur à étiquettes : le foyer écrit une question et ses choix ; le
visiteur en touche un ou plusieurs ; la fiche propose ce qui correspond,
le plus pertinent d'abord. Une proposition est un article du stock (s'il
est activé) ou un texte libre : le bloc ne dépend plus de la pharmacie.
"""
from generer import (DIALOGUE_CSS, EDIT_CSS, ROUGE_FICHE, TEL_CSS, ecrire, ic, rail, vig)

VERT_FICHE = '#15803D'

CHOIX_CSS = """
.puces { display:flex; flex-wrap:wrap; gap:8px; }
.puce { height:38px; padding:0 14px; border-radius:19px; border:1px solid var(--trait-net); background:var(--surface); display:inline-flex; align-items:center; gap:6px; font-size:15px; }
.puce.oui { background:var(--accent); border-color:var(--accent); color:var(--accent-encre); font-weight:600; }
.puce.petite { height:28px; padding:0 10px; font-size:13px; border-radius:14px; }
.prop { display:flex; gap:12px; padding:12px 10px; border-bottom:1px solid var(--trait); }
.prop.rouge { background:var(--ligne-rouge); box-shadow:inset 3px 0 0 var(--rouge); }
.prop.ambre { background:var(--ligne-ambre); box-shadow:inset 3px 0 0 var(--alerte); }
.prop .txt { flex:1; min-width:0; }
.prop .note { margin:6px 0 0; font-size:14px; color:var(--encre-douce); background:none; border:0; padding:0; }
.pour { display:flex; flex-wrap:wrap; gap:4px; margin-top:6px; }
.compte { font-size:12px; font-weight:700; letter-spacing:.06em; text-transform:uppercase; color:var(--gris); margin:16px 0 4px; }
.libre { width:40px; height:40px; border-radius:8px; background:var(--accent-doux); color:var(--accent); display:flex; align-items:center; justify-content:center; flex:none; }
"""


def tel(nom, theme, corps):
    nav = f'<div class="nav-web"><span class="url">{ic("cadenas", 15)}192.168.1.20:3443/f/k4…</span></div>'
    ecrire(f'{nom}-{theme}', theme, nav + corps, TEL_CSS + CHOIX_CSS)


def bandeau(titre, icone, couleur, retour=None):
    if retour:
        return f'<div class="bandeau" style="background:{couleur};padding:12px 18px"><span class="retour">{ic("retour", 20)}{retour}</span></div>'
    return (f'<div class="bandeau" style="background:{couleur}"><span class="v">{ic(icone, 26)}</span>'
            f'<div><b>{titre}</b><span>Maison des Dupont</span></div></div>')


def puces(options, choisies, petite=False):
    out = '<div class="puces">'
    for o in options:
        oui = o in choisies
        out += f'<span class="puce{" oui" if oui else ""}{" petite" if petite else ""}">{ic("coche", 14, 3) if oui else ""}{o}</span>'
    return out + '</div>'


def etiquettes(pour):
    return ''.join(f'<span class="etq neutre">{p}</span>' for p in pour)


# ── Le visiteur : la pharmacie, à partir du stock ──────────────────────
def p_pharmacie(theme):
    c = bandeau('', '', ROUGE_FICHE, retour='Pharmacie') + '<div class="page">'
    c += '<div style="font-size:22px;font-weight:700">Qu’est-ce qui ne va pas ?</div>'
    c += '<div class="muet" style="margin:2px 0 12px;font-size:14px">Touchez un ou plusieurs choix.</div>'
    c += puces(['Fièvre', 'Mal de tête', 'Toux', 'Allergie', 'Brûlure', 'Coupure', 'Nausée'], {'Fièvre', 'Mal de tête'})
    c += (f'<div class="attention" style="margin-top:14px">{ic("attention", 18)}<div><b>Fièvre</b> — avant 3 mois, ou au-delà de 3 jours : '
          'appeler le médecin.</div></div>')
    c += '<div class="compte">Pour tous vos choix</div>'
    for ico, coul, nom, etat, info, note, pour in [
        ('pilule', '#B91C1C', 'Paracétamol 1 g', '', '2 boîtes · jusqu’en mars 2027', 'Adulte : 1 g toutes les 6 h, 4 g par jour au plus.', ['Fièvre', 'Mal de tête']),
        ('pilule', '#DB2777', 'Ibuprofène 400', 'ambre', 'Périme dans 12 jours', 'Pas en cas de varicelle, ni pendant la grossesse.', ['Fièvre', 'Mal de tête']),
    ]:
        info_html = f'<span class="etq {etat}">{info}</span>' if etat else f'<div class="sous">{info}</div>'
        c += f'<div class="prop {etat}">{vig(ico, coul, 40, 8)}<div class="txt"><div class="titre">{nom}</div>{info_html}<div class="note">{note}</div></div></div>'
    c += '<div class="compte">Pour la fièvre seulement</div>'
    c += (f'<div class="prop rouge">{vig("flacon", "#0369A1", 40, 8)}<div class="txt"><div class="titre">Doliprane sirop</div>'
          '<span class="etq rouge">Plus en stock</span><div class="note">Selon le poids : la pipette est dans la boîte.</div></div></div>')
    c += '</div>'
    tel('pc1-choix-pharmacie', theme, c)


# ── Le visiteur : sans stock, des propositions libres ──────────────────
def p_activites(theme):
    c = bandeau('', '', VERT_FICHE, retour='Baby-sitter') + '<div class="page">'
    c += '<div style="font-size:22px;font-weight:700">Que faire avec les enfants ?</div>'
    c += '<div class="muet" style="margin:2px 0 12px;font-size:14px">Touchez un ou plusieurs choix.</div>'
    c += puces(['Dehors', 'Dedans', 'Calme', 'Ça bouge', 'Moins de 30 min', 'Avec Léa (3 ans)'], {'Dehors', 'Calme'})
    c += '<div class="compte">Pour tous vos choix</div>'
    for ico, nom, note, pour in [
        ('plante', 'Le jardin des Lilas', 'À 5 min à pied, par la rue piétonne. Le bac à sable est à gauche de l’entrée.', ['Dehors', 'Calme']),
        ('image', 'Craies sur la terrasse', 'La boîte de craies est sous l’escalier ; ça part à l’eau.', ['Dehors', 'Calme']),
    ]:
        c += f'<div class="prop"><span class="libre">{ic(ico, 20)}</span><div class="txt"><div class="titre">{nom}</div><div class="note" style="margin-top:2px">{note}</div></div></div>'
    c += '<div class="compte">Pour une partie</div>'
    for ico, nom, note, pour in [
        ('page', 'Livres du soir', 'Étagère de la chambre ; deux histoires, pas plus.', ['Calme']),
        ('lien', 'Vélo jusqu’au lac', 'Casques dans le garage. Le trajet en vidéo ›', ['Dehors']),
    ]:
        c += (f'<div class="prop"><span class="libre">{ic(ico, 20)}</span><div class="txt"><div class="titre">{nom}</div>'
              f'<div class="note" style="margin-top:2px">{note}</div><div class="pour">{etiquettes(pour)}</div></div></div>')
    c += '</div>'
    tel('pc2-choix-activites', theme, c)


# ── L'éditeur ─────────────────────────────────────────────────────────
EDIT_CHOIX_CSS = EDIT_CSS + CHOIX_CSS + """
.col-m { overflow:auto; }
.bascule { width:36px; height:20px; border-radius:10px; background:var(--accent); position:relative; flex:none; }
.bascule::after { content:''; position:absolute; right:2px; top:2px; width:16px; height:16px; border-radius:50%; background:#fff; }
.ligne-r { display:flex; align-items:center; gap:10px; font-size:14px; margin-top:10px; }
.pr { border:1px solid var(--trait); border-radius:6px; padding:10px 12px; margin-bottom:8px; }
.pr .h { display:flex; align-items:center; gap:10px; }
.pr .src { font-size:12px; color:var(--gris); }
"""


def editeur_choix():
    c = rail() + '<main>'
    c += f'<div class="fil">{ic("retour", 16)}Fiches</div>'
    c += (f'<div class="tete"><h1>{vig("medicament", ROUGE_FICHE, 38, 8)}Pharmacie<span class="etq ambre" style="font-size:13px">Modifications non publiées</span></h1>'
          f'<span class="bouton">{ic("fiche", 17)}QR code et accès</span><span class="bouton plein">Publier</span></div>')
    c += '<div class="cols">'
    # Colonne gauche
    c += '<div class="col-g"><div class="section" style="margin-top:0">Pages</div><div class="arbre">'
    for nom, niveau, actif in [('Accueil', 0, False), ('Scanner une boîte', 1, False), ('J’ai un symptôme', 1, True)]:
        c += f'<div class="{"actif " if actif else ""}{"n" if niveau else ""}">{ic("page", 16)}{nom}</div>'
    c += f'</div><div class="ajout">{ic("plus", 16)}Page</div><div class="section">Blocs de la page</div>'
    c += (f'<div class="bloc actif"><span class="p">{ic("poignee", 16)}</span><span class="t">{ic("coche", 15)}</span>'
          '<div><div class="titre" style="font-size:14px">Choix</div><div class="sous">7 choix · 9 propositions</div></div></div>')
    c += (f'<div class="bloc"><span class="p">{ic("poignee", 16)}</span><span class="t">{ic("attention", 15)}</span>'
          '<div><div class="titre" style="font-size:14px">Attention</div><div class="sous">Pas un avis médical</div></div></div>')
    c += f'<div class="ajout">{ic("plus", 16)}Ajouter un bloc</div></div>'
    # Colonne du milieu
    c += '<div class="col-m">'
    c += '<b style="font-size:17px">Choix</b>'
    c += '<div class="lib">Question</div><div class="champ">Qu’est-ce qui ne va pas ?</div>'
    c += '<div class="ligne-r"><span class="bascule"></span><span style="flex:1">Plusieurs choix à la fois</span><span class="muet">sinon un seul</span></div>'
    c += '<div class="section" style="margin-top:18px">Les choix <span class="muet" style="text-transform:none;letter-spacing:0;font-weight:400">glisser pour réordonner</span></div>'
    c += puces(['Fièvre', 'Mal de tête', 'Toux', 'Allergie', 'Brûlure', 'Coupure', 'Nausée'], {'Fièvre'}, petite=True)
    c += '<div class="lib" style="margin-top:10px">« Fièvre » : à savoir <span class="muet">(en orange, quand il est choisi)</span></div>'
    c += '<div class="champ">Avant 3 mois, ou au-delà de 3 jours : appeler le médecin.</div>'
    c += f'<div class="ajout" style="padding-left:0">{ic("plus", 16)}Choix</div>'
    c += '<div class="section">Les propositions <span class="muet" style="text-transform:none;letter-spacing:0;font-weight:400">cocher les choix auxquels chacune répond</span></div>'
    for ico, coul, nom, src, note, pour in [
        ('pilule', '#B91C1C', 'Paracétamol 1 g', 'Stock · Pharmacie', 'Adulte : 1 g toutes les 6 h, 4 g par jour au plus.', {'Fièvre', 'Mal de tête'}),
        ('flacon', '#0369A1', 'Doliprane sirop', 'Stock · Pharmacie', 'Selon le poids : la pipette est dans la boîte.', {'Fièvre'}),
    ]:
        c += (f'<div class="pr"><div class="h">{vig(ico, coul, 28, 6)}<div style="flex:1"><div class="titre" style="font-size:14px">{nom}</div><div class="src">{src}</div></div>'
              f'<span class="carre" style="width:30px;height:30px">{ic("fermer", 14)}</span></div>'
              f'<div style="margin-top:8px">{puces(["Fièvre", "Mal de tête", "Toux", "Allergie", "Brûlure", "Coupure", "Nausée"], pour, petite=True)}</div>'
              f'<div class="champ" style="margin-top:8px;min-height:34px;padding:6px 10px">{note}</div></div>')
    c += (f'<div class="pr"><div class="h"><span class="libre" style="width:28px;height:28px;border-radius:6px">{ic("tel", 15)}</span>'
          '<div style="flex:1"><div class="titre" style="font-size:14px">Appeler la pharmacie de garde</div><div class="src">Proposition libre · texte et lien</div></div>'
          f'<span class="carre" style="width:30px;height:30px">{ic("fermer", 14)}</span></div>'
          f'<div style="margin-top:8px">{puces(["Fièvre", "Mal de tête", "Toux", "Allergie", "Brûlure", "Coupure", "Nausée"], {"Allergie", "Nausée"}, petite=True)}</div></div>')
    c += (f'<div style="display:flex;gap:10px;margin-top:4px"><span class="bouton">{ic("plus", 16)}Article du stock</span>'
          f'<span class="bouton">{ic("plus", 16)}Proposition libre</span></div>')
    c += '</div>'
    # Aperçu
    c += (f'<div class="col-d"><div class="seg"><span class="actif">{ic("oeil", 14)} Aperçu</span><span>Ce que voient les visiteurs</span></div>'
          '<div class="tel-cadre"><iframe src="pc1-choix-pharmacie-clair.html"></iframe></div></div>')
    c += '</div></main>'
    ecrire('c1-editeur-choix', 'clair', c, EDIT_CHOIX_CSS)


def ajouter_bloc_choix():
    c = rail() + '<main style="padding:24px 30px"><div class="tete"><h1>Pharmacie</h1></div></main>'
    c += '<div class="voile"></div><div class="dialogue" style="width:720px"><h2>Ajouter un bloc</h2><div class="muet" style="font-size:14px">Dans la page « Accueil ».</div><div class="types">'
    for ico, nom, desc, inter in [
        ('texte', 'Texte', 'Un titre, un paragraphe, une liste.', False),
        ('attention', 'Attention', 'Un encadré orange ou rouge.', False),
        ('tel', 'Numéros utiles', 'Un nom, un numéro : on appelle d’un toucher.', False),
        ('image', 'Image', 'Une photo : où est rangé quoi.', False),
        ('chevron', 'Bouton vers une page', 'Un menu : chaque bouton ouvre une page de la fiche.', False),
        ('lien', 'Lien', 'Vers un site : une notice, un tutoriel.', False),
        ('coche', 'Choix', 'Une question, des choix à toucher : la fiche propose ce qui correspond.', False),
        ('scanner', 'Scanner un code-barres', 'Le visiteur scanne un article : ce qu’en dit le stock.', True),
        ('wifi', 'Wi-Fi', 'Le nom du réseau, le mot de passe, et son QR code.', False),
    ]:
        c += f'<div class="type{" inter" if inter else ""}"><span class="t">{ic(ico, 19)}</span><div><div class="titre">{nom}</div><div class="sous">{desc}</div></div></div>'
    c += ('</div><div class="muet" style="margin-top:12px">En vert plein : le bloc qui lit le stock. Le bloc Choix propose des articles du stock '
          's’il est activé, ou des propositions libres.</div></div>')
    ecrire('c2-ajouter-un-bloc', 'clair', c, EDIT_CSS + DIALOGUE_CSS)


if __name__ == '__main__':
    p_pharmacie('clair')
    p_pharmacie('sombre')
    p_activites('clair')
    editeur_choix()
    ajouter_bloc_choix()
    print('ok')
