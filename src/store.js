'use strict';

const crypto = require('crypto');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');

function nouvelId(n = 16) {
  return crypto.randomBytes(n).toString('hex');
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS comptes (
  id CHAR(32) PRIMARY KEY,
  mail VARCHAR(255) NOT NULL UNIQUE,
  mot_de_passe VARCHAR(255) NOT NULL,
  prenom VARCHAR(100) NOT NULL,
  nom VARCHAR(100) NOT NULL,
  role ENUM('admin','membre') NOT NULL DEFAULT 'membre',
  adhesion_jusqua DATE NULL,
  cree_le DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS sessions (
  id CHAR(64) PRIMARY KEY,
  compte_id CHAR(32) NOT NULL,
  expire DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS billets (
  id CHAR(32) PRIMARY KEY,
  token CHAR(64) NOT NULL UNIQUE,
  compte_id CHAR(32) NOT NULL,
  type ENUM('adhesion','evenement') NOT NULL,
  evenement VARCHAR(255) NULL,
  statut ENUM('valide','utilise') NOT NULL DEFAULT 'valide',
  cree_le DATETIME NOT NULL,
  utilise_le DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS inscriptions (
  id CHAR(32) PRIMARY KEY,
  compte_id CHAR(32) NOT NULL,
  evenement VARCHAR(255) NOT NULL,
  billet_id CHAR(32) NOT NULL,
  cree_le DATETIME NOT NULL,
  UNIQUE KEY uniq_compte_evenement (compte_id, evenement)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

class StoreMySQL {
  constructor(cfg) {
    const mysql = require('mysql2/promise');
    this.pool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      charset: 'utf8mb4',
      waitForConnections: true,
      connectionLimit: 5,
      namedPlaceholders: false,
    });
  }

  async init() {
    const conn = await this.pool.getConnection();
    try {
      for (const stmt of SCHEMA.split(';')) {
        const s = stmt.trim();
        if (s) await conn.query(s);
      }
    } finally {
      conn.release();
    }
  }

  async query(sql, params) {
    const [rows] = await this.pool.query(sql, params);
    return rows;
  }

  // --- comptes ---
  async compteParMail(mail) {
    const rows = await this.query('SELECT * FROM comptes WHERE mail = ? LIMIT 1', [mail]);
    return rows[0] || null;
  }
  async compteParId(id) {
    const rows = await this.query('SELECT * FROM comptes WHERE id = ? LIMIT 1', [id]);
    return rows[0] || null;
  }
  async creerCompte({ mail, motDePasse, prenom, nom, role = 'membre' }) {
    const c = { id: nouvelId(), mail, mot_de_passe: motDePasse, prenom, nom, role, adhesion_jusqua: null, cree_le: new Date() };
    await this.query('INSERT INTO comptes (id, mail, mot_de_passe, prenom, nom, role, adhesion_jusqua, cree_le) VALUES (?,?,?,?,?,?,?,?)',
      [c.id, c.mail, c.mot_de_passe, c.prenom, c.nom, c.role, c.adhesion_jusqua, c.cree_le]);
    return c;
  }
  async majCompte(id, champs) {
    const sets = Object.keys(champs).map(k => `${k} = ?`).join(', ');
    await this.query(`UPDATE comptes SET ${sets} WHERE id = ?`, [...Object.values(champs), id]);
  }
  async compterComptes() {
    const rows = await this.query('SELECT COUNT(*) AS n FROM comptes');
    return rows[0].n;
  }

  // --- sessions ---
  async creerSession(compteId, dureeMs) {
    const id = crypto.randomBytes(18).toString('hex');
    const expire = new Date(Date.now() + dureeMs);
    await this.query('INSERT INTO sessions (id, compte_id, expire) VALUES (?,?,?)', [id, compteId, expire]);
    return { id, compte_id: compteId, expire };
  }
  async sessionParId(id) {
    const rows = await this.query('SELECT * FROM sessions WHERE id = ? LIMIT 1', [id]);
    return rows[0] || null;
  }
  async supprimerSession(id) {
    await this.query('DELETE FROM sessions WHERE id = ?', [id]);
  }
  async purgerSessionsExpirees() {
    await this.query('DELETE FROM sessions WHERE expire < NOW()');
  }

  // --- billets ---
  async creerBillet({ compteId, type, evenement = null }) {
    const b = { id: nouvelId(), token: crypto.randomBytes(32).toString('hex'), compte_id: compteId, type, evenement, statut: 'valide', cree_le: new Date(), utilise_le: null };
    await this.query('INSERT INTO billets (id, token, compte_id, type, evenement, statut, cree_le, utilise_le) VALUES (?,?,?,?,?,?,?,?)',
      [b.id, b.token, b.compte_id, b.type, b.evenement, b.statut, b.cree_le, b.utilise_le]);
    return b;
  }
  async billetParToken(token) {
    const rows = await this.query('SELECT * FROM billets WHERE token = ? LIMIT 1', [token]);
    return rows[0] || null;
  }
  async billetsDuCompte(compteId) {
    return this.query('SELECT * FROM billets WHERE compte_id = ? ORDER BY cree_le DESC', [compteId]);
  }
  async billetAdhesionActif(compteId) {
    const rows = await this.query("SELECT * FROM billets WHERE compte_id = ? AND type = 'adhesion' AND statut = 'valide' ORDER BY cree_le DESC LIMIT 1", [compteId]);
    return rows[0] || null;
  }
  async marquerBilletUtilise(id) {
    await this.query("UPDATE billets SET statut = 'utilise', utilise_le = NOW() WHERE id = ? AND statut = 'valide'", [id]);
  }

  // --- inscriptions ---
  async inscriptionExiste(compteId, evenement) {
    const rows = await this.query('SELECT * FROM inscriptions WHERE compte_id = ? AND evenement = ? LIMIT 1', [compteId, evenement]);
    return rows[0] || null;
  }
  async creerInscription({ compteId, evenement, billetId }) {
    const i = { id: nouvelId(), compte_id: compteId, evenement, billet_id: billetId, cree_le: new Date() };
    await this.query('INSERT INTO inscriptions (id, compte_id, evenement, billet_id, cree_le) VALUES (?,?,?,?,?)',
      [i.id, i.compte_id, i.evenement, i.billet_id, i.cree_le]);
    return i;
  }
  async inscriptionsDuCompte(compteId) {
    return this.query('SELECT * FROM inscriptions WHERE compte_id = ? ORDER BY cree_le DESC', [compteId]);
  }
}

// Backend fichiers (développement local sans MySQL) : mêmes méthodes, JSON plats.
class StoreFichiers {
  constructor(dossier) {
    this.dossier = dossier;
    this.tables = {};
  }
  async init() {
    await fsp.mkdir(this.dossier, { recursive: true });
    for (const t of ['comptes', 'sessions', 'billets', 'inscriptions']) {
      try {
        this.tables[t] = JSON.parse(await fsp.readFile(path.join(this.dossier, t + '.json'), 'utf8'));
      } catch {
        this.tables[t] = [];
      }
    }
  }
  async sauver(t) {
    const tmp = path.join(this.dossier, '.' + t + '.tmp');
    await fsp.writeFile(tmp, JSON.stringify(this.tables[t], null, 2));
    await fsp.rename(tmp, path.join(this.dossier, t + '.json'));
  }
  async query() { throw new Error('query brut non supporté en stockage fichiers'); }

  async compteParMail(mail) { return this.tables.comptes.find(c => c.mail === mail) || null; }
  async compteParId(id) { return this.tables.comptes.find(c => c.id === id) || null; }
  async creerCompte({ mail, motDePasse, prenom, nom, role = 'membre' }) {
    const c = { id: nouvelId(), mail, mot_de_passe: motDePasse, prenom, nom, role, adhesion_jusqua: null, cree_le: new Date().toISOString() };
    this.tables.comptes.push(c); await this.sauver('comptes'); return c;
  }
  async majCompte(id, champs) {
    const c = this.tables.comptes.find(x => x.id === id);
    Object.assign(c, champs); await this.sauver('comptes');
  }
  async compterComptes() { return this.tables.comptes.length; }

  async creerSession(compteId, dureeMs) {
    const s = { id: crypto.randomBytes(18).toString('hex'), compte_id: compteId, expire: new Date(Date.now() + dureeMs).toISOString() };
    this.tables.sessions.push(s); await this.sauver('sessions'); return s;
  }
  async sessionParId(id) { return this.tables.sessions.find(s => s.id === id) || null; }
  async supprimerSession(id) {
    this.tables.sessions = this.tables.sessions.filter(s => s.id !== id); await this.sauver('sessions');
  }
  async purgerSessionsExpirees() {
    const now = Date.now();
    this.tables.sessions = this.tables.sessions.filter(s => new Date(s.expire).getTime() >= now);
    await this.sauver('sessions');
  }

  async creerBillet({ compteId, type, evenement = null }) {
    const b = { id: nouvelId(), token: crypto.randomBytes(32).toString('hex'), compte_id: compteId, type, evenement, statut: 'valide', cree_le: new Date().toISOString(), utilise_le: null };
    this.tables.billets.push(b); await this.sauver('billets'); return b;
  }
  async billetParToken(token) { return this.tables.billets.find(b => b.token === token) || null; }
  async billetsDuCompte(compteId) { return this.tables.billets.filter(b => b.compte_id === compteId).sort((a, b) => b.cree_le.localeCompare(a.cree_le)); }
  async billetAdhesionActif(compteId) {
    return this.tables.billets.find(b => b.compte_id === compteId && b.type === 'adhesion' && b.statut === 'valide') || null;
  }
  async marquerBilletUtilise(id) {
    const b = this.tables.billets.find(x => x.id === id);
    if (b && b.statut === 'valide') { b.statut = 'utilise'; b.utilise_le = new Date().toISOString(); await this.sauver('billets'); }
  }

  async inscriptionExiste(compteId, evenement) {
    return this.tables.inscriptions.find(i => i.compte_id === compteId && i.evenement === evenement) || null;
  }
  async creerInscription({ compteId, evenement, billetId }) {
    const i = { id: nouvelId(), compte_id: compteId, evenement, billet_id: billetId, cree_le: new Date().toISOString() };
    this.tables.inscriptions.push(i); await this.sauver('inscriptions'); return i;
  }
  async inscriptionsDuCompte(compteId) { return this.tables.inscriptions.filter(i => i.compte_id === compteId); }
}

async function creerStore(config) {
  if (config.stockage === 'mysql') {
    const s = new StoreMySQL(config.mysql);
    await s.init();
    return s;
  }
  const s = new StoreFichiers(config.dossierDonnees);
  await s.init();
  return s;
}

module.exports = { creerStore, nouvelId };
