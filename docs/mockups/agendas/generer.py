"""Maquettes : relier ses agendas Google et CalDAV au foyer, dans les deux sens.

    python3 docs/mockups/agendas/generer.py && node docs/mockups/agendas/rendre.js
"""
import sys
from pathlib import Path

ICI = Path(__file__).parent
sys.path.insert(0, str(ICI.parent / 'fiches'))
import generer as f  # noqa: E402
from generer import I, ic, vig  # noqa: E402

I['echange'] = '<path d="M4 8h14l-3-3M20 16H6l3 3"/>'
I['haut'] = '<path d="M12 19V5M6 11l6-6 6 6"/>'
I['bas2'] = '<path d="M12 5v14M6 13l6 6 6-6"/>'
I['repete'] = '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>'
I['copier'] = '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'
I['nuage'] = '<path d="M7 18a5 5 0 0 1-.5-10A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z"/>'
I['externe'] = '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'
I['cle'] = '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M14 9l2 2"/>'

GOOGLE = '<svg viewBox="0 0 24 24" width="{t}" height="{t}"><path fill="#4285F4" d="M22 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.6a4.8 4.8 0 0 1-2.1 3.1v2.6h3.4c2-1.8 3.1-4.5 3.1-7.6z"/><path fill="#34A853" d="M12 22.5c2.8 0 5.2-.9 6.9-2.5l-3.4-2.6c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.7v2.7A10.5 10.5 0 0 0 12 22.5z"/><path fill="#FBBC05" d="M6.2 14.1a6.3 6.3 0 0 1 0-4V7.4H2.7a10.5 10.5 0 0 0 0 9.4z"/><path fill="#EA4335" d="M12 5.6c1.5 0 2.9.5 4 1.6l3-3A10.5 10.5 0 0 0 2.7 7.4l3.5 2.7C7 7.5 9.3 5.6 12 5.6z"/></svg>'


def google(t=22):
    return GOOGLE.format(t=t)


CSS = f.SITE_CSS + """
.carte { border:1px solid var(--trait); border-radius:8px; background:var(--surface); }
.compte { padding:16px 18px; margin-bottom:14px; }
.compte .h { display:flex; align-items:center; gap:12px; }
.logo-f { width:40px; height:40px; border-radius:8px; border:1px solid var(--trait); display:flex; align-items:center; justify-content:center; flex:none; background:var(--surface); }
.sens { display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-top:14px; }
.sens > div { border:1px solid var(--trait); border-radius:6px; padding:10px 12px; background:var(--douce); font-size:14px; }
.sens .t { display:flex; align-items:center; gap:8px; font-weight:600; margin-bottom:4px; }
.point { width:9px; height:9px; border-radius:50%; background:#16a34a; display:inline-block; box-shadow:0 0 0 3px rgba(22,163,74,.15); flex:none; }
.point.ambre { background:var(--alerte); box-shadow:0 0 0 3px rgba(180,83,9,.15); }
.journal .e { display:flex; gap:10px; padding:9px 0; border-bottom:1px solid var(--trait); font-size:14px; }
.journal .e:last-child { border-bottom:0; }
.journal .i { flex:none; width:24px; height:24px; border-radius:6px; display:flex; align-items:center; justify-content:center; background:var(--douce); color:var(--encre-douce); }
.journal .i.att { background:var(--alerte-fond); color:var(--alerte); }
.dialogue { position:absolute; top:60px; left:50%; transform:translateX(-50%); width:620px; background:var(--surface); border-radius:10px; box-shadow:0 20px 60px rgba(0,0,0,.3); padding:22px 24px; }
.dialogue h2 { margin:0 0 4px; font-size:21px; }
.choix { display:flex; align-items:center; gap:14px; padding:12px 14px; border:1px solid var(--trait); border-radius:8px; margin-top:10px; }
.choix.actif { border:2px solid var(--accent); padding:11px 13px; background:var(--accent-doux); }
.radio { width:18px; height:18px; border-radius:50%; border:2px solid var(--trait-net); flex:none; display:flex; align-items:center; justify-content:center; }
.choix.actif .radio, .radio.oui { border-color:var(--accent); }
.choix.actif .radio::after, .radio.oui::after { content:''; width:8px; height:8px; border-radius:50%; background:var(--accent); }
.case { width:18px; height:18px; border-radius:4px; border:2px solid var(--trait-net); flex:none; display:inline-flex; align-items:center; justify-content:center; }
.case.oui { background:var(--accent); border-color:var(--accent); color:#fff; }
.ligne { display:flex; align-items:center; gap:10px; padding:7px 0; font-size:14px; }
.inter { width:40px; height:24px; border-radius:12px; background:var(--trait-net); position:relative; flex:none; }
.inter::after { content:''; position:absolute; top:3px; left:3px; width:18px; height:18px; border-radius:50%; background:#fff; }
.inter.oui { background:var(--accent); } .inter.oui::after { left:19px; }
.pastille-cal { width:12px; height:12px; border-radius:3px; flex:none; }
.seg { display:inline-flex; border:1px solid var(--trait-net); border-radius:6px; overflow:hidden; font-size:14px; }
.seg span { padding:7px 14px; border-right:1px solid var(--trait-net); } .seg span:last-child { border-right:0; }
.seg span.actif { background:var(--accent-doux); color:var(--accent); font-weight:600; }
.etapes { counter-reset:e; }
.etape { display:flex; gap:12px; margin-bottom:12px; font-size:14px; }
.etape .n { flex:none; width:24px; height:24px; border-radius:50%; background:var(--accent-doux); color:var(--accent); font-weight:700; font-size:13px; display:flex; align-items:center; justify-content:center; }
.code { font-family:ui-monospace,Menlo,monospace; font-size:13px; background:var(--douce); border:1px solid var(--trait); border-radius:5px; padding:6px 8px; display:flex; align-items:center; gap:8px; }
.bilan { border:1px solid var(--trait); border-radius:8px; padding:12px 14px; margin-top:12px; }
.bilan .t { display:flex; align-items:center; gap:10px; font-weight:600; }
.bilan ul { margin:6px 0 0; padding-left:20px; font-size:14px; color:var(--encre-douce); } .bilan li { margin:2px 0; }
"""


def tete(titre, plus=True, fil=None):
    c = f'<div class="fil" style="display:flex;align-items:center;gap:6px;color:var(--gris);font-size:14px;margin-bottom:6px">{ic("retour", 16)}{fil}</div>' if fil else ''
    return c + f'<div class="tete"><h1>{titre}</h1>' + (f'<span class="carre plein">{ic("plus", 20)}</span>' if plus else '') + '</div>'


def ecrire(nom, theme, corps):
    f.JETONS[theme]  # noqa
    html = f"""<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>{nom}</title>
<style>{f.base_css(f.JETONS[theme])}{CSS}</style></head><body>{corps}</body></html>"""
    html = html.replace('« ', '« ').replace(' »', ' »')
    (ICI / f'{nom}-{theme}.html').write_text(html)


def rail():
    return f.rail('').replace('<div class="moi">', '<div class="moi" style="background:var(--rail-actif);border-radius:6px;padding:10px 6px">')


# ── 1. Mes agendas ─────────────────────────────────────────────────────
def mes_agendas(theme):
    c = rail() + '<main>' + tete('Mes agendas')
    c += ('<div class="muet" style="font-size:14px;max-width:820px;margin-bottom:14px">Vos agendas restent les vôtres : vous choisissez ce que le foyer en voit, '
          'et vous les retirez quand vous voulez. Le serveur les synchronise toutes les 15 minutes.</div>')
    c += '<div style="display:flex;gap:22px;flex:1;min-height:0"><div style="flex:1;min-width:0">'
    # Google
    c += (f'<div class="carte compte"><div class="h"><span class="logo-f">{google()}</span>'
          '<div style="flex:1"><div class="titre" style="font-size:16px">Google Agenda</div><div class="sous">marie.dupont@gmail.com</div></div>'
          '<span class="point"></span><span class="muet" style="margin-right:8px">À jour · il y a 4 min</span>'
          f'<span class="carre" title="Synchroniser">{ic("tourner", 17)}</span><span class="bouton">Réglages</span></div>')
    c += ('<div class="sens"><div><div class="t">' + ic('bas2', 16) + 'Vers le foyer</div>'
          '<span class="pastille-cal" style="background:#7986cb;display:inline-block;vertical-align:-1px"></span> Perso · '
          '<span class="pastille-cal" style="background:#f4511e;display:inline-block;vertical-align:-1px"></span> Travail'
          '<div class="sous" style="margin-top:3px">Le foyer voit « Marie — occupée », sans titre · 34 événements</div></div>'
          '<div><div class="t">' + ic('echange', 16) + 'Avec le foyer, dans les deux sens</div>'
          f'<span class="pastille-cal" style="background:#0f766e;display:inline-block;vertical-align:-1px"></span> Agenda « Maison des Dupont » dans Google'
          '<div class="sous" style="margin-top:3px">Les rendez-vous où je participe · 12 rendez-vous</div></div></div></div>')
    # CalDAV en erreur
    c += (f'<div class="carte compte" style="border-color:var(--alerte)"><div class="h"><span class="logo-f" style="color:var(--encre-douce)">{ic("nuage", 22)}</span>'
          '<div style="flex:1"><div class="titre" style="font-size:16px">Nextcloud</div><div class="sous">cloud.dupont.fr · marie</div></div>'
          '<span class="point ambre"></span><span class="muet" style="margin-right:8px">En pause depuis le 6 déc.</span>'
          '<span class="bouton plein">Saisir le mot de passe</span></div>'
          f'<div class="attention" style="margin-top:12px">{ic("attention", 18)}<div>Nextcloud refuse le mot de passe : il a sans doute été changé ou révoqué. '
          'La synchronisation attend ; les rendez-vous déjà importés restent affichés.</div></div></div>')
    c += ('<div class="muet" style="font-size:13px;margin-top:6px">Vous avez aussi lié l’agenda de votre téléphone dans l’app ? Le foyer y apparaîtrait deux fois '
          '(une fois par l’app, une fois par Google) : gardez l’un des deux.</div>')
    c += '</div>'
    # Journal
    c += '<div style="width:340px;flex:none"><div class="section" style="margin-top:0">Derniers échanges</div><div class="carte journal" style="padding:4px 14px">'
    for icone, cls, t, h in [
        ('haut', '', '« Kiné — Paul » ajouté depuis Google', 'Aujourd’hui, 10:42'),
        ('bas2', '', '3 rendez-vous du foyer mis à jour dans Google', 'Aujourd’hui, 10:40'),
        ('bas2', '', '2 événements de « Travail » importés en « occupée »', 'Aujourd’hui, 10:40'),
        ('attention', 'att', '« Réunion parents » fait partie d’une série : elle se change ici, sur le site. Google a été remis comme avant.', 'Hier, 18:05'),
        ('repete', 'att', '« Piscine » se répète : la série reste dans Google, sans aller au foyer.', 'Lundi, 09:12'),
        ('attention', 'att', 'Nextcloud : mot de passe refusé. Synchronisation en pause.', '6 déc., 22:15'),
    ]:
        c += f'<div class="e"><span class="i {cls}">{ic(icone, 14)}</span><div><div>{t}</div><div class="sous">{h}</div></div></div>'
    c += '</div></div></div></main>'
    ecrire('1-mes-agendas', theme, c)


def fond_agendas():
    return rail() + '<main>' + tete('Mes agendas') + '</main><div class="voile"></div>'


# ── 2. Lier un agenda ──────────────────────────────────────────────────
def lier(theme):
    c = fond_agendas() + '<div class="dialogue"><h2>Lier un agenda</h2>'
    c += '<div class="muet" style="font-size:14px">Il reste à vous : le foyer n’en voit que ce que vous choisissez à l’étape suivante.</div>'
    c += (f'<div class="choix actif"><span class="radio"></span><span class="logo-f">{google()}</span><div style="flex:1"><div class="titre">Google Agenda</div>'
          '<div class="sous">Vous vous connectez chez Google ; MyHousehold ne voit jamais votre mot de passe.</div></div></div>')
    c += (f'<div class="choix"><span class="radio"></span><span class="logo-f" style="color:var(--encre-douce)">{ic("nuage", 22)}</span><div style="flex:1"><div class="titre">CalDAV</div>'
          '<div class="sous">Nextcloud, iCloud, Fastmail, Baïkal, Radicale… avec un mot de passe d’application.</div></div></div>')
    c += ('<div class="muet" style="margin-top:12px">Outlook et Microsoft 365 ne parlent pas CalDAV : ils ne peuvent pas encore être liés.</div>')
    c += ('<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px"><span class="bouton">Annuler</span>'
          f'<span class="bouton plein">{ic("externe", 16)}Continuer chez Google</span></div></div>')
    ecrire('2-lier', theme, c)


# ── 3. CalDAV ──────────────────────────────────────────────────────────
def caldav(theme):
    c = fond_agendas() + '<div class="dialogue"><h2>Lier un agenda CalDAV</h2>'
    c += '<div class="lib">Service</div><div class="seg"><span class="actif">Nextcloud</span><span>iCloud</span><span>Fastmail</span><span>Autre</span></div>'
    c += '<div class="lib">Adresse du serveur</div><div class="champ">https://cloud.dupont.fr</div>'
    c += '<div class="muet" style="margin-top:4px">L’adresse de votre Nextcloud suffit : le serveur trouve les agendas tout seul.</div>'
    c += '<div style="display:flex;gap:12px"><div style="flex:1"><div class="lib">Identifiant</div><div class="champ">marie</div></div>'
    c += '<div style="flex:1"><div class="lib">Mot de passe d’application</div><div class="champ">•••• •••• •••• ••••</div></div></div>'
    c += ('<div class="muet" style="margin-top:6px">Dans Nextcloud : Paramètres › Sécurité › « Créer un mot de passe d’application ». '
          'Pas votre mot de passe habituel : celui-ci se révoque seul, sans tout changer.</div>')
    c += (f'<div class="attention" style="margin-top:12px;background:var(--accent-doux);color:var(--encre-douce)">{ic("cadenas", 18)}<div>Chiffré sur le serveur. '
          'Personne ne peut le relire, pas même vous ni l’administrateur : pour le changer, on le saisit de nouveau.</div></div>')
    c += ('<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px"><span class="bouton">Retour</span>'
          '<span class="bouton plein">Vérifier et continuer</span></div></div>')
    ecrire('3-caldav', theme, c)


# ── 4. Google sans adresse publique : coller l'adresse ─────────────────
def google_coller(theme):
    c = fond_agendas() + '<div class="dialogue"><h2>Connexion à Google</h2>'
    c += '<div class="muet" style="font-size:14px">Ce serveur n’a pas d’adresse sur Internet : Google ne peut pas y revenir tout seul. Une étape de plus, une seule fois.</div>'
    c += '<div class="etapes" style="margin-top:16px">'
    c += (f'<div class="etape"><span class="n">1</span><div style="flex:1">Connectez-vous dans l’onglet que Google vient d’ouvrir, et acceptez.'
          f'<div style="margin-top:6px"><span class="bouton">{ic("externe", 16)}Rouvrir Google</span></div></div></div>')
    c += ('<div class="etape"><span class="n">2</span><div style="flex:1">Google finit sur une page qui <b>ne s’ouvre pas</b> (« localhost… ») : c’est normal. '
          'Copiez l’adresse de cette page, dans la barre du navigateur.</div></div>')
    c += ('<div class="etape"><span class="n">3</span><div style="flex:1">Collez-la ici :'
          '<div class="champ" style="margin-top:6px;font-family:ui-monospace,Menlo,monospace;font-size:13px">http://localhost/?state=5Hq…&amp;code=4/0AeanS0…&amp;scope=…</div>'
          f'<div class="sous" style="margin-top:4px;color:var(--accent)">{ic("coche", 13)} Adresse reconnue</div></div></div></div>')
    c += ('<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px"><span class="bouton">Annuler</span>'
          '<span class="bouton plein">Continuer</span></div></div>')
    ecrire('4-google-coller', theme, c)


# ── 5. Choisir ce qui se partage ───────────────────────────────────────
def reglages(theme):
    c = rail() + '<main style="overflow:hidden">' + tete(f'<span class="logo-f">{google(22)}</span>Google Agenda <span class="sous" style="font-size:15px;font-weight:400">marie.dupont@gmail.com</span>', plus=False, fil='Mes agendas')
    c += '<div style="display:flex;gap:22px;margin-top:8px">'
    # Vers le foyer
    c += '<div class="carte" style="flex:1;padding:16px 18px"><div class="t" style="display:flex;gap:8px;align-items:center;font-weight:700;font-size:16px">' + ic('bas2', 18) + 'Vers le foyer</div>'
    c += '<div class="muet" style="margin:2px 0 8px">Le foyer voit quand vous êtes pris. Ces événements y sont en lecture seule.</div>'
    for oui, coul, nom in [(True, '#7986cb', 'Perso'), (True, '#f4511e', 'Travail'), (False, '#33b679', 'Anniversaires'), (False, '#8e24aa', 'Jours fériés en France')]:
        c += f'<div class="ligne"><span class="case{" oui" if oui else ""}">{ic("coche", 12, 3) if oui else ""}</span><span class="pastille-cal" style="background:{coul}"></span>{nom}</div>'
    c += '<div class="lib" style="margin-top:12px">Ce que le foyer en voit</div>'
    c += ('<div class="choix actif" style="margin-top:4px"><span class="radio"></span><div><div class="titre">Que je suis occupée</div>'
          '<div class="sous">« Marie — occupée », de 14 h à 15 h. Ni titre, ni lieu.</div></div></div>')
    c += ('<div class="choix" style="margin-top:6px"><span class="radio"></span><div><div class="titre">Le titre et le lieu</div>'
          '<div class="sous">Sauf les événements marqués privés dans Google : ceux-là restent « occupée ».</div></div></div>')
    c += '</div>'
    # Dans les deux sens
    c += '<div class="carte" style="flex:1;padding:16px 18px"><div style="display:flex;gap:8px;align-items:center;font-weight:700;font-size:16px">' + ic('echange', 18) + '<span style="flex:1">Avec le foyer, dans les deux sens</span><span class="inter oui"></span></div>'
    c += ('<div class="muet" style="margin:2px 0 10px">MyHousehold crée dans votre compte un agenda à lui, « Maison des Dupont ». '
          'Ce que vous y ajoutez, changez ou supprimez revient au foyer. Il ne touche à aucun autre agenda.</div>')
    c += '<div class="lib">Les rendez-vous du foyer qui y vont</div>'
    c += ('<div class="choix actif" style="margin-top:4px"><span class="radio"></span><div><div class="titre">Ceux où je participe</div>'
          '<div class="sous">12 rendez-vous à venir</div></div></div>')
    c += ('<div class="choix" style="margin-top:6px"><span class="radio"></span><div><div class="titre">Tous ceux du foyer</div>'
          '<div class="sous">31 rendez-vous à venir</div></div></div>')
    c += '<div class="lib" style="margin-top:12px">Ce que j’y ajoute est</div>'
    c += '<div class="seg"><span class="actif">Visible par le foyer</span><span>Privé</span></div>'
    c += ('<div class="muet" style="margin-top:12px">Une fois d’une série, un rendez-vous importé, ou un changement que votre statut ne permet pas : '
          'Google est remis comme avant, et c’est noté dans « Derniers échanges ».</div>')
    c += '</div></div>'
    c += ('<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px"><span class="bouton">Annuler</span>'
          '<span class="bouton plein">Voir ce qui va se passer</span></div>')
    c += '</main>'
    ecrire('5-reglages', theme, c)


# ── 6. L'essai à blanc ─────────────────────────────────────────────────
def essai(theme):
    c = fond_agendas() + '<div class="dialogue" style="width:660px"><h2>Ce qui va se passer</h2>'
    c += ('<div class="muet" style="font-size:14px">Un essai à blanc : rien n’a encore été écrit, ni ici ni chez Google. '
          'C’est ce que fera la première synchronisation.</div>')
    c += ('<div class="bilan"><div class="t">' + ic('bas2', 18) + 'Vers le foyer : 34 événements, en « Marie — occupée »</div><ul>'
          '<li>Perso : 21 · Travail : 13, sur les 90 jours à venir</li><li>Rien n’est modifié dans Google</li></ul></div>')
    c += ('<div class="bilan"><div class="t">' + ic('echange', 18) + 'Dans Google : un nouvel agenda « Maison des Dupont »</div><ul>'
          '<li>12 rendez-vous du foyer copiés : Dentiste — Lou (mar. 10), Réunion parents (jeu. 12)…</li>'
          '<li>Aucun autre agenda touché : Perso, Travail, Anniversaires restent tels quels</li></ul></div>')
    c += ('<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px"><span class="bouton">Retour</span>'
          '<span class="bouton plein">Activer la synchronisation</span></div></div>')
    ecrire('6-essai', theme, c)


# ── 7. Les suppressions en masse ───────────────────────────────────────
def suppressions(theme):
    c = rail() + '<main>' + tete('Mes agendas')
    c += (f'<div class="attention" style="font-size:15px;align-items:center;padding:12px 14px">{ic("attention", 20)}<div style="flex:1">'
          '<b>12 rendez-vous ont disparu d’un coup de « Maison des Dupont », dans Google.</b><br>'
          'Rien n’a bougé au foyer. Les supprimer aussi pour tout le foyer ?</div>'
          '<span class="bouton">Les garder</span><span class="bouton danger">Supprimer du foyer</span></div>')
    c += '<div class="muet" style="margin-top:8px">Garder : ils reviennent dans Google à la prochaine synchronisation. Ce bandeau s’affiche sur toutes vos pages jusqu’à votre réponse.</div>'
    c += '</main>'
    ecrire('7-suppressions', theme, c)


# ── 8. Administration › Agendas : configurer Google ────────────────────
def admin(theme):
    c = f.rail('admin') + '<main style="overflow:hidden">' + tete('Administration', plus=False)
    c += ('<div class="seg" style="margin:4px 0 14px"><span>Membres</span><span>Statuts</span><span>Réglages</span><span>Plugins</span>'
          '<span class="actif">Agendas</span><span>Serveur</span></div>')
    c += '<div style="display:flex;gap:22px"><div class="carte" style="flex:1.25;padding:16px 18px">'
    c += f'<div style="display:flex;align-items:center;gap:10px;font-weight:700;font-size:17px">{google(22)}<span style="flex:1">Google Agenda</span><span class="etq ambre">Pas encore configuré</span></div>'
    c += ('<div class="muet" style="margin:4px 0 12px">Google demande que chaque serveur ait ses propres identifiants. Compter un quart d’heure, une seule fois : '
          'ensuite, chacun lie son agenda depuis « Mes agendas ».</div>')
    c += '<div class="etapes">'
    for n, t in [
        (1, 'Sur <b>console.cloud.google.com</b>, créer un projet, puis activer « Google Calendar API ».'),
        (2, 'Écran de consentement : type <b>Externe</b>, puis le passer <b>« En production »</b>. En « Test », Google coupe les accès au bout de 7 jours.'),
        (3, 'Identifiants › Créer › ID client OAuth, type <b>Application de bureau</b> : ce serveur n’a pas d’adresse sur Internet.'),
        (4, 'Coller ici l’ID client et le code secret.'),
    ]:
        c += f'<div class="etape"><span class="n">{n}</span><div style="flex:1">{t}</div></div>'
    c += '</div>'
    c += '<div style="display:flex;gap:12px"><div style="flex:1"><div class="lib">ID client</div><div class="champ">8125…apps.googleusercontent.com</div></div>'
    c += '<div style="flex:1"><div class="lib">Code secret du client</div><div class="champ">••••••••••••••••</div></div></div>'
    c += '<div style="display:flex;justify-content:flex-end;margin-top:14px"><span class="bouton plein">Enregistrer</span></div>'
    c += '</div><div style="flex:1;display:flex;flex-direction:column;gap:14px">'
    c += ('<div class="carte" style="padding:14px 16px"><div class="titre">Ce que Google affichera</div>'
          '<div class="muet" style="margin-top:4px">« Google n’a pas validé cette application » : c’est attendu, l’application est la vôtre. '
          'On passe par « Paramètres avancés › Accéder à … ».</div></div>')
    c += ('<div class="carte" style="padding:14px 16px"><div class="titre">Ce que MyHousehold demande</div>'
          '<ul style="margin:6px 0 0;padding-left:18px;font-size:14px;color:var(--encre-douce)"><li>Voir les agendas (pour « occupé »)</li>'
          '<li>Créer un agenda à lui et le gérer : jamais les autres</li></ul></div>')
    c += ('<div class="carte" style="padding:14px 16px"><div class="titre">CalDAV</div>'
          '<div class="muet" style="margin-top:4px">Rien à configurer : chacun saisit son serveur et un mot de passe d’application.</div></div>')
    c += ('<div class="carte" style="padding:14px 16px"><div class="titre">Si ce serveur a une adresse sur Internet</div>'
          '<div class="muet" style="margin-top:4px">Type « Application Web », avec cette adresse de retour :</div>'
          f'<div class="code" style="margin-top:6px"><span style="flex:1">https://maison.dupont.fr/calendars/google/callback</span>{ic("copier", 15)}</div></div>')
    c += '</div></div></main>'
    ecrire('8-admin-google', theme, c)


if __name__ == '__main__':
    mes_agendas('clair')
    mes_agendas('sombre')
    lier('clair')
    caldav('clair')
    google_coller('clair')
    reglages('clair')
    essai('clair')
    suppressions('clair')
    admin('clair')
    print('ok')
