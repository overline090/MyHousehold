#!/bin/sh
# MyHousehold — le démarrage du conteneur du serveur.
#
# Il démarre en root pour deux choses seulement :
#   - donner le dossier de données au serveur ;
#   - lancer, à côté, l'outil de mise à jour, quand le conteneur a accès
#     à Docker (socket monté et MH_DOSSIER donné) : c'est lui qui met le
#     serveur à jour, seul.
# Le serveur, lui, tourne ensuite sans droits (utilisateur node) : il n'a
# pas la main sur Docker ; il ne parle à l'outil que par deux fichiers du
# dossier de données.
set -e

DONNEES="${MH_DATA_DIR:-/data}"
mkdir -p "$DONNEES"
chown node:node "$DONNEES" 2>/dev/null || true

# Avant la 0.10, « COMPOSE_PROFILES » sans « maj » voulait dire : pas de
# mises à jour automatiques. On garde ce choix tant que MH_MAJ n'est pas donné.
if [ -z "${MH_MAJ:-}" ] && [ -n "${COMPOSE_PROFILES+x}" ]; then
  case ",$COMPOSE_PROFILES," in *,maj,*) ;; *) MH_MAJ=non ;; esac
fi

if [ -S /var/run/docker.sock ] && [ -n "${MH_DOSSIER:-}" ] && [ -f "$MH_DOSSIER/.env" ] && [ "${MH_MAJ:-oui}" != non ]; then
  # L'heure des mises à jour est celle du foyer ; le serveur, lui, garde la sienne.
  TZ="${MH_DEFAULT_TIMEZONE:-UTC}" MH_MODE=docker MH_DONNEES="$DONNEES" MH_DANS_LE_SERVEUR=1 myhousehold-maj &
fi

if [ $# -eq 0 ]; then
  set -- sh -c 'node node_modules/prisma/build/index.js migrate deploy && exec node dist/main.js'
fi
exec setpriv --reuid=node --regid=node --init-groups "$@"
