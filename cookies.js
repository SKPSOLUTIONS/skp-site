/* ============================================
   SKP SOLUTIONS — Gestion du consentement (cookies et contenus externes)
   Choix conservé 6 mois dans le navigateur (localStorage).
   Aucun contenu soumis à consentement n'est chargé avant accord.
   ============================================ */
(function () {
  'use strict';

  var CLE = 'skp_consentement';
  var VERSION = 2;
  var DUREE_MS = 182 * 24 * 60 * 60 * 1000; // environ 6 mois (recommandation CNIL)

  var CATEGORIES = {
    externe: {
      titre: 'Contenus externes (Google Maps, YouTube)',
      texte: "Affiche la carte Google Maps de ma fiche d'établissement et les vidéos YouTube du blog. Google peut alors déposer des cookies et recevoir votre adresse IP."
    }
  };

  /* ---------- Stockage ---------- */
  function lire() {
    try {
      var brut = window.localStorage.getItem(CLE);
      if (!brut) return null;
      var d = JSON.parse(brut);
      if (!d || d.v !== VERSION || !d.t || (Date.now() - d.t) > DUREE_MS) return null;
      return d;
    } catch (e) { return null; }
  }
  function ecrire(choix) {
    var d = { v: VERSION, t: Date.now(), choix: choix };
    try { window.localStorage.setItem(CLE, JSON.stringify(d)); } catch (e) {}
    return d;
  }
  function tout(valeur) {
    var c = {};
    Object.keys(CATEGORIES).forEach(function (k) { c[k] = valeur; });
    return c;
  }
  function accorde(cat) {
    var d = lire();
    return !!(d && d.choix && d.choix[cat]);
  }

  /* ---------- Contenus soumis à consentement ---------- */
  // <div class="consent-embed" data-consent="externe" data-src="URL" data-title="Titre"> ... </div>
  function appliquer() {
    var blocs = document.querySelectorAll('.consent-embed[data-consent]');
    Array.prototype.forEach.call(blocs, function (bloc) {
      var cat = bloc.getAttribute('data-consent');
      var deja = bloc.querySelector('iframe');
      if (accorde(cat)) {
        if (!deja) {
          var f = document.createElement('iframe');
          f.src = bloc.getAttribute('data-src');
          f.title = bloc.getAttribute('data-title') || 'Contenu externe';
          f.loading = 'lazy';
          f.referrerPolicy = 'no-referrer-when-downgrade';
          f.setAttribute('allowfullscreen', ''); f.allow = 'encrypted-media; picture-in-picture; fullscreen';
          bloc.classList.add('consent-embed--actif');
          bloc.appendChild(f);
        }
      } else if (deja) {
        deja.parentNode.removeChild(deja);
        bloc.classList.remove('consent-embed--actif');
      }
    });
  }

  /* ---------- Interface ---------- */
  var panneau = null;
  var dernierFocus = null;

  function construire() {
    if (panneau) return panneau;
    panneau = document.createElement('div');
    panneau.className = 'cookies';
    panneau.setAttribute('role', 'dialog');
    panneau.setAttribute('aria-modal', 'false');
    panneau.setAttribute('aria-labelledby', 'cookies-titre');
    panneau.setAttribute('aria-describedby', 'cookies-texte');

    var lignes = Object.keys(CATEGORIES).map(function (k) {
      return '<label class="cookies__choix">' +
        '<input type="checkbox" data-cat="' + k + '">' +
        '<span><strong>' + CATEGORIES[k].titre + '</strong><br>' + CATEGORIES[k].texte + '</span>' +
        '</label>';
    }).join('');

    panneau.innerHTML =
      '<div class="cookies__boite">' +
        '<p class="cookies__titre" id="cookies-titre">Vos choix sur les cookies</p>' +
        '<p class="cookies__texte" id="cookies-texte">Ce site ne dépose aucun cookie publicitaire ni de mesure d\u2019audience. ' +
        'Avec votre accord, il affiche des contenus externes (carte Google Maps, vidéos YouTube) qui peuvent déposer des cookies. ' +
        'Vous pouvez modifier votre choix à tout moment via le lien \u00ab\u00a0Gérer les cookies\u00a0\u00bb en bas de page. ' +
        '<a href="confidentialite.html#cookies">En savoir plus</a></p>' +
        '<div class="cookies__details" hidden>' +
          '<label class="cookies__choix cookies__choix--fixe">' +
            '<input type="checkbox" checked disabled>' +
            '<span><strong>Strictement nécessaires</strong><br>Mémorisation de votre choix sur les cookies pendant 6 mois. Toujours actif.</span>' +
          '</label>' +
          lignes +
        '</div>' +
        '<div class="cookies__actions">' +
          '<button type="button" class="cookies__btn" data-action="refuser">Tout refuser</button>' +
          '<button type="button" class="cookies__btn" data-action="personnaliser">Personnaliser</button>' +
          '<button type="button" class="cookies__btn" data-action="enregistrer" hidden>Enregistrer mes choix</button>' +
          '<button type="button" class="cookies__btn" data-action="accepter">Tout accepter</button>' +
        '</div>' +
      '</div>';

    panneau.addEventListener('click', function (e) {
      var a = e.target.getAttribute && e.target.getAttribute('data-action');
      if (!a) return;
      if (a === 'refuser') { ecrire(tout(false)); fermer(); }
      else if (a === 'accepter') { ecrire(tout(true)); fermer(); }
      else if (a === 'personnaliser') { details(true); }
      else if (a === 'enregistrer') {
        var c = {};
        Array.prototype.forEach.call(panneau.querySelectorAll('input[data-cat]'), function (i) {
          c[i.getAttribute('data-cat')] = i.checked;
        });
        ecrire(c); fermer();
      }
    });
    panneau.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && lire()) fermer();
    });
    document.body.appendChild(panneau);
    return panneau;
  }

  function details(ouvert) {
    var p = construire();
    p.querySelector('.cookies__details').hidden = !ouvert;
    p.querySelector('[data-action="personnaliser"]').hidden = ouvert;
    p.querySelector('[data-action="enregistrer"]').hidden = !ouvert;
    var d = lire();
    Array.prototype.forEach.call(p.querySelectorAll('input[data-cat]'), function (i) {
      i.checked = !!(d && d.choix && d.choix[i.getAttribute('data-cat')]);
    });
  }

  function ouvrir(avecDetails) {
    dernierFocus = document.activeElement;
    var p = construire();
    details(!!avecDetails);
    p.classList.add('cookies--ouvert');
    document.documentElement.classList.add('cookies-visible');
    var premier = p.querySelector('button:not([hidden])');
    if (premier) premier.focus();
  }

  function fermer() {
    if (panneau) panneau.classList.remove('cookies--ouvert');
    document.documentElement.classList.remove('cookies-visible');
    appliquer();
    if (dernierFocus && dernierFocus.focus) { try { dernierFocus.focus(); } catch (e) {} }
  }

  /* ---------- Démarrage ---------- */
  function init() {
    appliquer();
    if (!lire()) ouvrir(false);

    document.addEventListener('click', function (e) {
      var cible = e.target.closest ? e.target.closest('[data-cookies-ouvrir]') : null;
      if (cible) { e.preventDefault(); ouvrir(true); return; }
      var active = e.target.closest ? e.target.closest('[data-consent-activer]') : null;
      if (active) {
        e.preventDefault();
        var d = lire();
        var c = (d && d.choix) ? d.choix : tout(false);
        c[active.getAttribute('data-consent-activer')] = true;
        ecrire(c);
        fermer();
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
