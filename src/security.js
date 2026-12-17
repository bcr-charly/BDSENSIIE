'use strict';

const crypto = require('crypto');

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const TAILLE_CLE = 32;

function hacherMotDePasse(mdp) {
  const sel = crypto.randomBytes(16);
  const cle = crypto.scryptSync(mdp, sel, TAILLE_CLE, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P });
  return `scrypt$${SCRYPT_N}$${sel.toString('hex')}$${cle.toString('hex')}`;
}

function verifierMotDePasse(mdp, stocke) {
  if (typeof stocke !== 'string') return false;
  const parts = stocke.split('$');
  if (parts.length !== 4 || parts[0] !== 'scrypt') return false;
  const n = parseInt(parts[1], 10);
  if (!Number.isInteger(n) || n <= 0 || n > 1 << 22) return false;
  let sel, cle;
  try {
    sel = Buffer.from(parts[2], 'hex');
    cle = Buffer.from(parts[3], 'hex');
  } catch { return false; }
  if (cle.length !== TAILLE_CLE) return false;
  const derivee = crypto.scryptSync(mdp, sel, TAILLE_CLE, { N: n, r: SCRYPT_R, p: SCRYPT_P });
  return crypto.timingSafeEqual(derivee, cle);
}

function signer(secret, valeur) {
  return crypto.createHmac('sha256', secret).update(valeur).digest('hex');
}

function signatureValide(secret, valeur, sig) {
  const attendu = Buffer.from(signer(secret, valeur));
  const recu = Buffer.from(String(sig || ''));
  return attendu.length === recu.length && crypto.timingSafeEqual(attendu, recu);
}

const NOM_COOKIE = 'bds_session';
const DUREE_SESSION_MS = 12 * 3600 * 1000;

function cookieSession(valeur) {
  return `${NOM_COOKIE}=${encodeURIComponent(valeur)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DUREE_SESSION_MS / 1000}`;
}

function cookieEfface() {
  return `${NOM_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

function lireCookies(req) {
  const out = {};
  const brut = req.headers.cookie;
  if (!brut) return out;
  for (const part of brut.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    try { out[k] = decodeURIComponent(v); } catch { out[k] = v; }
  }
  return out;
}

module.exports = {
  hacherMotDePasse,
  verifierMotDePasse,
  signer,
  signatureValide,
  NOM_COOKIE,
  DUREE_SESSION_MS,
  cookieSession,
  cookieEfface,
  lireCookies,
};
