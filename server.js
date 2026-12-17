'use strict';

const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');

const config = require('./src/config');
const { creerStore } = require('./src/store');
const sec = require('./src/security');
const { chargerDepuis } = require('./src/content');
const { layout } = require('./src/layout');
const { creerRoutes, html } = require('./src/routes');
const pages = require('./src/pages');

const RACINE = __dirname;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const STATIQUES = [
  { prefix: '/assets/', dossier: path.join(RACINE, 'assets') },
  { prefix: '/css/', dossier: path.join(RACINE, 'public/css') },
  { prefix: '/js/', dossier: path.join(RACINE, 'public/js') },
  { prefix: '/vendor/', dossier: path.join(RACINE, 'public/vendor') },
  { prefix: '/fonts/', dossier: path.join(RACINE, 'public/fonts') },
];

async function servirStatique(res, prefix, dossier, urlPath) {
  const relatif = decodeURIComponent(urlPath.slice(prefix.length));
  const chemin = path.normalize(path.join(dossier, relatif));
  if (!chemin.startsWith(dossier)) return false;
  try {
    const data = await fsp.readFile(chemin);
    const ext = path.extname(chemin).toLowerCase();
    res.writeHead(200, {
      'Content-Type': TYPES[ext] || 'application/octet-stream',
      'Cache-Control': prefix === '/assets/' || prefix === '/fonts/' || prefix === '/vendor/' ? 'public, max-age=86400' : 'no-cache',
    });
    res.end(data);
    return true;
  } catch {
    return false;
  }
}

function lireCorps(req, limite = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const type = req.headers['content-type'] || '';
    const chunks = [];
    let taille = 0;
    req.on('data', (c) => {
      taille += c.length;
      if (taille > limite) {
        reject(new Error('Corps trop volumineux'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      const brut = Buffer.concat(chunks).toString('utf8');
      if (type.includes('application/json')) {
        try { resolve(JSON.parse(brut || '{}')); } catch { resolve({}); }
      } else {
        const out = {};
        for (const part of brut.split('&')) {
          if (!part) continue;
          const i = part.indexOf('=');
          const k = i < 0 ? part : part.slice(0, i);
          const v = i < 0 ? '' : part.slice(i + 1);
          try {
            out[decodeURIComponent(k.replace(/\+/g, ' '))] = decodeURIComponent(v.replace(/\+/g, ' '));
          } catch { /* ignore */ }
        }
        resolve(out);
      }
    });
    req.on('error', reject);
  });
}

function analyserUrl(req) {
  const u = new URL(req.url, config.baseUrl);
  const query = {};
  for (const [k, v] of u.searchParams) query[k] = v;
  req.query = query;
  req.pathname = u.pathname;
}

function matcher(pattern, pathname) {
  const pp = pattern.split('/');
  const up = pathname.split('/');
  if (pp.length !== up.length) return null;
  const params = {};
  for (let i = 0; i < pp.length; i++) {
    if (pp[i].startsWith(':')) params[pp[i].slice(1)] = decodeURIComponent(up[i]);
    else if (pp[i] !== up[i]) return null;
  }
  return params;
}

async function main() {
  const args = process.argv.slice(2);

  const store = await creerStore(config);
  const secret = config.secretSession || crypto.randomBytes(32).toString('hex');
  const contenu = chargerDepuis(path.join(RACINE, 'contenu'));

  const ctx = {
    store,
    contenu,
    secret,
    rendu(pageActive, titre, corps, req, compte) {
      return layout({
        titre,
        pageActive,
        compte: compte || null,
        corps,
        msg: req.query.msg,
        erreur: req.query.erreur,
      });
    },
  };

  if (args.includes('--creer-admin')) {
    const i = args.indexOf('--creer-admin');
    const paire = args[i + 1] || '';
    const sep = paire.indexOf(':');
    if (sep < 0) {
      console.error('Usage : node server.js --creer-admin mail:motdepasse');
      process.exit(1);
    }
    const mail = paire.slice(0, sep).trim().toLowerCase();
    const mdp = paire.slice(sep + 1);
    const existant = await store.compteParMail(mail);
    if (existant) {
      console.error(`Un compte existe déjà pour ${mail}.`);
      process.exit(1);
    }
    await store.creerCompte({ mail, motDePasse: sec.hacherMotDePasse(mdp), prenom: 'Admin', nom: 'BDS', role: 'admin' });
    console.log(`Compte administrateur créé : ${mail}`);
    process.exit(0);
  }

  const routes = creerRoutes(ctx);

  const serveur = http.createServer(async (req, res) => {
    try {
      analyserUrl(req);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      res.setHeader('Content-Security-Policy',
        "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; media-src 'self' blob:; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'");

      if (req.method === 'POST') {
        const site = req.headers['sec-fetch-site'];
        if (site && site !== 'same-origin' && site !== 'same-site' && site !== 'none') {
          res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
          return res.end('Requête intersite refusée.');
        }
        req.body = await lireCorps(req);
      }

      if (req.method === 'GET' || req.method === 'HEAD') {
        for (const s of STATIQUES) {
          if (req.pathname.startsWith(s.prefix)) {
            if (await servirStatique(res, s.prefix, s.dossier, req.pathname)) return;
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            return res.end('Introuvable');
          }
        }
        if (req.pathname === '/favicon.ico') {
          if (await servirStatique(res, '/assets/', path.join(RACINE, 'assets'), '/assets/logo.png')) return;
        }
      }

      for (const r of routes) {
        if (r.method !== req.method) continue;
        const params = matcher(r.pattern, req.pathname);
        if (params) return r.handler(req, res, params);
      }

      html(res, 404, ctx.rendu('', 'Introuvable', pages.page404(), req));
    } catch (err) {
      console.error('[erreur]', req.method, req.url, err);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Erreur interne.');
      }
    }
  });

  setInterval(() => { store.purgerSessionsExpirees().catch(() => {}); }, 3600 * 1000).unref();

  serveur.listen(config.port, config.hote, () => {
    console.log(`BDS ENSIIE v2 — écoute sur http://${config.hote}:${config.port} (stockage : ${config.stockage})`);
  });
}

main().catch((err) => {
  console.error('Échec du démarrage :', err.message);
  process.exit(1);
});
