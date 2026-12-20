/**
 * AlerteArnaque.sn — Améliorations natives iOS / Mobile & Accessibilité
 * Sans dépendance externe, compatible GitHub Pages et navigation hors-ligne.
 */
(function () {
  'use strict';

  var toastEl = null;
  var toastTimer = null;
  var lastFocusedBeforeModal = null;

  /* 1. Toast discret aria-live="polite" */
  function showToast(message) {
    try {
      if (!toastEl) {
        toastEl = document.createElement('div');
        toastEl.className = 'aa-toast';
        toastEl.setAttribute('role', 'status');
        toastEl.setAttribute('aria-live', 'polite');
        document.body.appendChild(toastEl);
      }
      toastEl.textContent = message;
      toastEl.classList.add('is-visible');
      if (toastTimer) window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(function () {
        if (toastEl) toastEl.classList.remove('is-visible');
      }, 2400);
    } catch (_) {
      // Ignore DOM errors silently
    }
  }

  /* 2. Retour haptique léger sur appareils compatibles */
  function pulseHaptic() {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(8);
      }
    } catch (_) {
      // Ignore unsupported environments
    }
  }

  /* 3. Délégation d'événements tactile/clic (passive) */
  document.addEventListener(
    'click',
    function (event) {
      var btn = event.target && event.target.closest ? event.target.closest('button, a') : null;
      if (!btn) return;
      pulseHaptic();

      var label = (btn.textContent || '').trim();
      if (label.indexOf('Confirmation ajoutée') !== -1) {
        showToast('Signalement confirmé (+1)');
      } else if (label.indexOf('Écouter') !== -1) {
        showToast('Lecture vocale activée');
      }
    },
    { passive: true }
  );

  /* 4. Clavier virtuel iPhone/Android : garder le champ actif visible */
  var focusScrollTimer = null;
  document.addEventListener(
    'focusin',
    function (event) {
      var target = event.target;
      if (!target || !target.matches) return;

      // Attributs clavier adaptés si absents
      if (target.matches('input[type="tel"]') && !target.hasAttribute('inputmode')) {
        target.setAttribute('inputmode', 'tel');
        target.setAttribute('autocomplete', 'tel');
      }
      if (target.matches('input[type="text"]') && /vérifier|rechercher/i.test(target.placeholder || '')) {
        target.setAttribute('enterkeyhint', 'search');
      }

      if (target.matches('input, textarea, select')) {
        if (focusScrollTimer) window.clearTimeout(focusScrollTimer);
        focusScrollTimer = window.setTimeout(function () {
          try {
            target.scrollIntoView({ block: 'center', behavior: 'smooth' });
          } catch (_) {
            // Fallback browsers
          }
        }, 160);
      }
    },
    { passive: true }
  );

  /* 5. Gestion des modales / bottom sheets : blocage du scroll, Échap & piégeage du focus */
  function getActiveModalBackdrop() {
    return document.querySelector('.fixed.inset-0.z-50');
  }

  function syncModalState() {
    var modal = getActiveModalBackdrop();
    if (modal) {
      if (!document.body.classList.contains('modal-open')) {
        lastFocusedBeforeModal = document.activeElement;
        document.body.classList.add('modal-open');
        var panel = modal.firstElementChild;
        if (panel) {
          panel.setAttribute('role', 'dialog');
          panel.setAttribute('aria-modal', 'true');
          var firstFocusable = panel.querySelector(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          );
          if (firstFocusable && typeof firstFocusable.focus === 'function') {
            window.requestAnimationFrame(function () {
              firstFocusable.focus();
            });
          }
        }
      }
    } else if (document.body.classList.contains('modal-open')) {
      document.body.classList.remove('modal-open');
      if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function') {
        lastFocusedBeforeModal.focus();
      }
      lastFocusedBeforeModal = null;
    }
  }

  document.addEventListener('keydown', function (event) {
    var modal = getActiveModalBackdrop();
    if (!modal) return;

    if (event.key === 'Escape') {
      var closeBtn = modal.querySelector('button[aria-label="Fermer"]');
      if (closeBtn) closeBtn.click();
      return;
    }

    if (event.key === 'Tab') {
      var focusables = modal.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  /* 6. Intégration du logo officiel dans l'en-tête mobile et la barre latérale PC */
  function injectBrandLogos() {
    try {
      var slots = document.querySelectorAll(
        'aside > div:first-child > div:first-child, header button > div:first-child'
      );
      for (var i = 0; i < slots.length; i++) {
        var slot = slots[i];
        if (slot.getAttribute('data-aa-logo') === 'done') continue;
        slot.setAttribute('data-aa-logo', 'done');
        slot.classList.add('aa-brand-slot');
        var img = document.createElement('img');
        img.src = './assets/logo/logo-icone.png';
        img.alt = 'AlerteArnaque Sénégal';
        img.width = 40;
        img.height = 40;
        img.decoding = 'async';
        img.className = 'aa-brand-icon';
        slot.innerHTML = '';
        slot.appendChild(img);
      }
    } catch (_) {
      // Ignore DOM errors silently
    }
  }

  function onDomChange() {
    syncModalState();
    injectBrandLogos();
  }

  if (typeof MutationObserver !== 'undefined') {
    var observer = new MutationObserver(onDomChange);
    observer.observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectBrandLogos, { once: true });
  } else {
    injectBrandLogos();
  }
})();
