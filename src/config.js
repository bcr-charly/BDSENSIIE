'use strict';

const env = process.env;

function requis(name, defaut) {
  const v = env[name];
  if (v === undefined || v === '') return defaut;
  return v;
}

const config = {
  port: parseInt(requis('BDS_PORT', '1443'), 10),
  hote: requis('BDS_HOST', '0.0.0.0'),
  nomSite: requis('BDS_NOM_SITE', 'BDS ENSIIE'),
  baseUrl: requis('BDS_BASE_URL', '').replace(/\/+$/, ''),
  stockage: requis('BDS_STOCKAGE', env.BDS_MYSQL_HOST ? 'mysql' : 'fichiers'),
  dossierDonnees: requis('BDS_DONNEES', 'data'),
  secretSession: requis('BDS_SESSION_SECRET', ''),
  mysql: {
    host: requis('BDS_MYSQL_HOST', 'mysql.iiens.net'),
    port: parseInt(requis('BDS_MYSQL_PORT', '3306'), 10),
    user: requis('BDS_MYSQL_USER', ''),
    password: requis('BDS_MYSQL_PASSWORD', ''),
    database: requis('BDS_MYSQL_DATABASE', ''),
  },
};

if (!config.baseUrl) config.baseUrl = `http://localhost:${config.port}`;
if (!config.secretSession) {
  console.warn('[config] BDS_SESSION_SECRET non défini : secret éphémère généré (sessions invalidées à chaque redémarrage).');
}

module.exports = config;
