#!/bin/bash
# Relance du site BDS ENSIIE v2 au démarrage de Perso3 (voir ~/startup.sh).
# Les secrets (MySQL, session, URL publique) sont dans ~/env-bds.sh, hors dépôt.
set -e

cd ~/site-bds-ensiie || exit 1

[ -f "$HOME/env-bds.sh" ] && . "$HOME/env-bds.sh"

export BDS_STOCKAGE=mysql
export BDS_PORT=1443

if pm2 describe bds-ensiie >/dev/null 2>&1; then
  pm2 restart bds-ensiie --update-env
else
  pm2 start server.js --name bds-ensiie --cwd "$PWD" --update-env
fi
pm2 save
