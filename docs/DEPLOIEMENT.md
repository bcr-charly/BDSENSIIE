# Déploiement sur Perso3 (ARISE)

Le site v2 est une application **Node.js** servie en **HTTP sur le port 1443**,
derrière le **reverse proxy Apache** de Perso3 (HTTPS côté visiteur) — comme la v1.
Aucune demande à ARISE n'est nécessaire si le reverse proxy est déjà actif pour
le site. Sinon, demander à ARISE l'activation du reverse proxy vers le port 1443.

## Prérequis côté serveur (une fois)

1. Dépôt hors de `~/html` (jamais de dépôt publié sur le web) :

   ```bash
   git clone <url-du-depot> ~/site-bds-ensiie
   cd ~/site-bds-ensiie
   npm ci --omit=dev
   ```

   `node_modules` ne contient que `mysql2` (pur JS, ~2 Mo) : le quota de
   `$VAR_HOME` (130 Mo) n'est pas concerné, l'installation se fait dans `$HOME`.

2. Fichier des secrets **hors du dépôt**, `~/env-bds.sh` (chmod 600) :

   ```bash
   export BDS_STOCKAGE=mysql
   export BDS_PORT=1443
   export BDS_BASE_URL=https://<adresse-publique-du-site>
   export BDS_MYSQL_HOST=mysql.iiens.net
   export BDS_MYSQL_PORT=3306
   export BDS_MYSQL_USER=assoce_bds
   export BDS_MYSQL_DATABASE=assoce_bds
   export BDS_MYSQL_PASSWORD=<motdepasse-mysql-de-l-asso>
   export BDS_SESSION_SECRET=<secret-aleatoire-long>
   ```

   La base MySQL de l'asso s'active sur iiens.net > Votre compte > Gérer ma base
   de données. `mysql.iiens.net:3306` n'est joignable que depuis le réseau ARISE.

3. Compte administrateur (une fois, pour la page `/scan`) :

   ```bash
   cd ~/site-bds-ensiie && . ~/env-bds.sh
   node server.js --creer-admin bds@ensiie.fr:motdepasse
   ```

4. Relance au démarrage de Perso3 : copier `deploy/startup.sh` dans `~/startup.sh`
   (ou compléter le fichier existant) et le rendre exécutable.

## Déploiement automatique (CI GitLab)

`.gitlab-ci.yml` déploie à chaque push sur `main` : SSH vers
`perso3.runner.iiens.net` (variables CI/CD `SSH_PRIVATE_KEY`, `SSH_HOST`,
`SSH_USER`), `git reset --hard origin/main`, `npm ci`, puis relance via **PM2**
(préconfiguré sur Perso3 avec `$VAR_HOME/.pm2`) :

```bash
pm2 start server.js --name bds-ensiie   # première fois
pm2 restart bds-ensiie --update-env      # ensuite
pm2 save
```

## Vérifications

```bash
curl -s http://localhost:1443/sante        # doit répondre OK (boucle locale Perso3)
pm2 logs bds-ensiie                        # journaux applicatifs
tail -f $WEBLOG_DIR/*.log                  # journaux Apache/Perso3
```

Ouvrir l'adresse HTTPS publique du site. Les QR codes des billets embarquent
`BDS_BASE_URL` : bien le régler sur l'URL publique.

## Logs et incidents

- Logs applicatifs : `pm2 logs bds-ensiie`.
- Logs web Perso3 : `$WEBLOG_DIR`.
- En cas d'erreur 500, recharger la page en consultant `pm2 logs`.
- Redémarrage de Perso3 : `~/startup.sh` relance automatiquement l'application.
