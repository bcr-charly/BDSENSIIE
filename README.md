# Site BDS ENSIIE — v2

Site web du bureau des sports de l'ENSIIE : vitrine (sports, compétitions, équipe,
actus, événements, adhésion) + espace membre (inscription, profil, billets QR) +
contrôle des billets par QR code. Déployé sur **Perso3 (ARISE)**.

## Stack

- **Node.js ≥ 20**, un seul processus HTTP (bibliothèque standard), une seule
  dépendance : `mysql2` (MySQL/MariaDB de Perso3, `mysql.iiens.net:3306`).
- Thème clair aux couleurs du logo (blanc/crème, orange `#F26A21`, brun `#7A241B`),
  fixé dans `public/css/style.css` — aucune configuration de couleurs.
- Polices auto-hébergées (Barlow / Barlow Condensed), QR codes générés côté client
  (`qrcode-generator`) et lus côté caméra (`jsQR`) : aucun appel externe à l'exécution.

## Lancer en local

```sh
npm ci
BDS_PORT=8080 BDS_STOCKAGE=fichiers node server.js   # stockage JSON local, sans MySQL
# http://localhost:8080
```

Créer un compte administrateur (pour la page `/scan`) :

```sh
node server.js --creer-admin admin@ensiie.fr:motdepasse
```

## Configuration (variables d'environnement, jamais dans le dépôt)

| Variable | Rôle | Défaut |
|---|---|---|
| `BDS_PORT` | port HTTP (1443 derrière le reverse proxy Apache de Perso3) | `1443` |
| `BDS_STOCKAGE` | `mysql` en production, `fichiers` en local | selon `BDS_MYSQL_HOST` |
| `BDS_MYSQL_HOST` / `BDS_MYSQL_PORT` | hôte MySQL ARISE | `mysql.iiens.net` / `3306` |
| `BDS_MYSQL_USER` / `BDS_MYSQL_PASSWORD` / `BDS_MYSQL_DATABASE` | base de l'asso (format `assoce_<nom>`) | — |
| `BDS_SESSION_SECRET` | secret de signature des cookies de session | éphémère (avertissement) |
| `BDS_BASE_URL` | URL publique, embarquée dans les QR codes | `http://localhost:<port>` |

En production, ces variables sont dans `~/env-bds.sh` sur Perso3 (hors dépôt,
hors de `~/html`). Voir `docs/DEPLOIEMENT.md`.

## Architecture

```
server.js            point d'entrée HTTP (statique, parsing, routage, en-têtes sécurité)
src/config.js        configuration par variables d'environnement
src/store.js         stockage : MySQL (prod) ou fichiers JSON (local) — mêmes méthodes
src/security.js      mots de passe scrypt, cookies de session signés HMAC-SHA256
src/content.js       chargement des contenus JSON (contenu/)
src/layout.js        gabarit HTML (en-tête, navigation, pied)
src/pages.js         templates des pages
src/routes.js        routes HTTP et API
public/              css, js client, polices, librairies QR (vendor)
contenu/*.json       contenus éditables (actus, sports, équipe, compétitions, événements, adhésion)
assets/              logo et photos
data/                stockage fichiers (local uniquement, gitignoré)
```

### Modèle de données (MySQL, créé automatiquement au démarrage)

- `comptes` — id, mail (unique), mot_de_passe (scrypt), prenom, nom, role (`admin`/`membre`), adhesion_jusqua
- `sessions` — id, compte_id, expire (purge automatique toutes les heures)
- `billets` — id, token (64 hex, unique), compte_id, type (`adhesion`/`evenement`), evenement, statut (`valide`/`utilise`)
- `inscriptions` — id, compte_id, evenement, billet_id (unique par compte+événement)

### Fonctionnalités

- **Inscription / connexion** : formulaires classiques, redirection 303, cookie
  `HttpOnly; SameSite=Lax` signé HMAC, session 12 h en base.
- **Profil** : `/moncompte` permet de modifier prénom, nom, e-mail et mot de passe.
- **Billets QR** : chaque adhésion ou inscription à un événement crée un billet
  avec un token aléatoire ; le QR (contenu : `<base_url>/billet/<token>`) est affiché
  dans « Mon compte » et rendu localement en JS.
- **Contrôle à l'entrée** : `/scan` (admin) ouvre la caméra, décode le QR avec jsQR
  et valide le billet via `POST /api/scan` (un billet ne passe qu'une fois).
- **Contenus** : éditables dans `contenu/*.json`, rechargés à chaque démarrage.

## Déploiement

Voir [`docs/DEPLOIEMENT.md`](docs/DEPLOIEMENT.md) : push sur `main` → CI GitLab →
SSH vers Perso3 → `npm ci` → PM2 relance l'app sur le port 1443 (reverse proxy
Apache HTTPS). `deploy/startup.sh` relance l'app au redémarrage de Perso3.

## Licence

MIT — voir [LICENSE](LICENSE).
