'use strict';

/* Menu mobile */
(function () {
  const bouton = document.getElementById('menu-bouton');
  const nav = document.getElementById('nav');
  if (!bouton || !nav) return;
  bouton.addEventListener('click', () => {
    const ouvert = nav.classList.toggle('ouvert');
    bouton.setAttribute('aria-expanded', String(ouvert));
    bouton.setAttribute('aria-label', ouvert ? 'Fermer le menu' : 'Ouvrir le menu');
  });
})();

/* Apparition au défilement */
(function () {
  const cibles = document.querySelectorAll('.carte, .actu-carte, .stat, .section-tete');
  if (!('IntersectionObserver' in window)) return;
  cibles.forEach(el => el.classList.add('reveler'));
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add('visible');
        io.unobserve(e.target);
      }
    }
  }, { threshold: 0.12 });
  cibles.forEach(el => io.observe(el));
})();

/* Rendu des QR codes des billets (qrcode-generator, local) */
(function () {
  const zones = document.querySelectorAll('.billet-qr[data-qr]');
  if (!zones.length || typeof qrcode !== 'function') return;
  zones.forEach(zone => {
    const token = zone.getAttribute('data-qr');
    const url = `${window.location.origin}/billet/${token}`;
    try {
      const qr = qrcode(0, 'M');
      qr.addData(url);
      qr.make();
      const img = document.createElement('img');
      img.src = qr.createDataURL(6, 2);
      img.alt = '';
      zone.appendChild(img);
      zone.title = url;
    } catch (err) {
      zone.textContent = 'QR indisponible';
    }
  });
})();

/* Page de scan : caméra + jsQR + validation serveur */
(function () {
  const video = document.getElementById('scan-video');
  const canvas = document.getElementById('scan-canvas');
  const aide = document.getElementById('scan-aide');
  const resultat = document.getElementById('scan-resultat');
  if (!video || typeof jsQR !== 'function') return;

  let actif = true;
  let dernierToken = '';
  let enCours = false;

  function afficher(html) {
    resultat.innerHTML = html;
  }

  async function valider(token) {
    enCours = true;
    try {
      const rep = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await rep.json();
      if (data.ok) {
        afficher(`<p class="ok">Billet validé ✔</p>
          <p><strong>${data.compte || ''}</strong></p>
          <p>${data.type === 'adhesion' ? 'Adhérent BDS' : 'Événement : ' + (data.evenement || '')}</p>`);
      } else if (data.deja) {
        afficher(`<p class="ko">Billet déjà utilisé</p>
          <p><strong>${data.compte || ''}</strong></p>
          <p>${data.type === 'adhesion' ? 'Adhérent BDS' : 'Événement : ' + (data.evenement || '')}</p>`);
      } else {
        afficher(`<p class="ko">${data.erreur || 'Billet invalide'}</p>`);
      }
    } catch {
      afficher('<p class="ko">Erreur réseau — réessaie.</p>');
    } finally {
      enCours = false;
    }
  }

  function boucle() {
    if (!actif) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA && !enCours) {
      const w = video.videoWidth;
      const h = video.videoHeight;
      if (w && h) {
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(video, 0, 0, w, h);
        const image = ctx.getImageData(0, 0, w, h);
        const code = jsQR(image.data, w, h);
        if (code && code.data) {
          const m = code.data.match(/\/billet\/([0-9a-f]{64})\b/i);
          const token = m ? m[1] : code.data;
          if (token !== dernierToken) {
            dernierToken = token;
            valider(token);
          }
        }
      }
    }
    requestAnimationFrame(boucle);
  }

  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
    .then(stream => {
      video.srcObject = stream;
      return video.play();
    })
    .then(() => {
      aide.textContent = 'Place le QR code du billet devant la caméra.';
      boucle();
    })
    .catch(() => {
      aide.textContent = 'Caméra indisponible : autorise l’accès caméra puis recharge la page.';
    });

  window.addEventListener('beforeunload', () => {
    actif = false;
    const stream = video.srcObject;
    if (stream) stream.getTracks().forEach(t => t.stop());
  });
})();
