/* Majesty theme — storefront interactions */
(function () {
  'use strict';

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  /* Drawers ---------------------------------------------------------------- */

  let lastFocus = null;

  function openDrawer(name) {
    const drawer = $(`[data-drawer="${name}"]`);
    if (!drawer) return;
    $$('[data-drawer].is-open').forEach(closeDrawer);
    lastFocus = document.activeElement;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-locked');
    const focusTarget = $('input[type="search"]', drawer) || $('.drawer__panel', drawer);
    window.setTimeout(() => focusTarget && focusTarget.focus(), 50);
    if (name === 'menu') $$('[data-menu-open]').forEach((b) => b.setAttribute('aria-expanded', 'true'));
  }

  function closeDrawer(drawer) {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    if (!$('[data-drawer].is-open')) document.body.classList.remove('is-locked');
    $$('[data-menu-open]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    if (lastFocus) lastFocus.focus();
  }

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (target.closest('[data-menu-open]')) { event.preventDefault(); openDrawer('menu'); return; }
    if (target.closest('[data-search-open]')) { event.preventDefault(); openDrawer('search'); return; }
    if (target.closest('[data-cart-open]') && window.theme.cartType === 'drawer') { event.preventDefault(); openDrawer('cart'); return; }
    const close = target.closest('[data-drawer-close]');
    if (close) { closeDrawer(close.closest('[data-drawer]')); }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      const open = $('[data-drawer].is-open');
      if (open) closeDrawer(open);
    }
  });

  /* Header ----------------------------------------------------------------- */

  const header = $('[data-header]');
  if (header) {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      header.classList.toggle('is-scrolled', y > 40);
      if (header.classList.contains('site-header--sticky')) {
        header.classList.toggle('is-hidden', y > lastY && y > 300 && !header.matches(':hover'));
      }
      lastY = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* Announcement bar ------------------------------------------------------- */

  $$('[data-announcement]').forEach((bar) => {
    const messages = $$('.announcement-bar__message', bar);
    if (messages.length < 2) return;
    let index = 0;
    const delay = (parseInt(bar.dataset.autoplay, 10) || 5) * 1000;
    window.setInterval(() => {
      messages[index].classList.remove('is-active');
      index = (index + 1) % messages.length;
      messages[index].classList.add('is-active');
    }, delay);
  });

  /* Slideshows (hero + testimonials) -------------------------------------- */

  $$('[data-slideshow]').forEach((slideshow) => {
    const slides = $$('[data-slide]', slideshow);
    const dots = $$('[data-slide-to]', slideshow);
    if (slides.length < 2) return;
    let index = 0;
    let timer = null;
    const delay = (parseInt(slideshow.dataset.autoplay, 10) || 0) * 1000;

    const goTo = (next) => {
      index = (next + slides.length) % slides.length;
      slides.forEach((slide, i) => {
        slide.classList.toggle('is-active', i === index);
        slide.setAttribute('aria-hidden', i === index ? 'false' : 'true');
        $$('[data-reveal]', slide).forEach((el) => el.classList.toggle('is-visible', i === index));
      });
      dots.forEach((dot, i) => dot.classList.toggle('is-active', i === index));
    };

    const start = () => {
      if (!delay) return;
      stop();
      timer = window.setInterval(() => goTo(index + 1), delay);
    };
    const stop = () => { if (timer) window.clearInterval(timer); };

    dots.forEach((dot) => dot.addEventListener('click', () => { goTo(parseInt(dot.dataset.slideTo, 10)); start(); }));
    const prev = $('[data-slide-prev]', slideshow);
    const next = $('[data-slide-next]', slideshow);
    if (prev) prev.addEventListener('click', () => { goTo(index - 1); start(); });
    if (next) next.addEventListener('click', () => { goTo(index + 1); start(); });
    slideshow.addEventListener('mouseenter', stop);
    slideshow.addEventListener('mouseleave', start);

    // Theme editor: show the block being edited.
    document.addEventListener('shopify:block:select', (event) => {
      const slide = event.target.closest('[data-slide]');
      if (slide && slideshow.contains(slide)) { stop(); goTo(parseInt(slide.dataset.slide, 10)); }
    });

    goTo(0);
    start();
  });

  /* Reveal on scroll ------------------------------------------------------- */

  if (document.body.classList.contains('has-animations') && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    $$('[data-reveal]').forEach((el) => {
      if (!el.closest('[data-slide]')) observer.observe(el);
    });
  } else {
    $$('[data-reveal]').forEach((el) => el.classList.add('is-visible'));
  }
  document.addEventListener('shopify:section:load', () => $$('[data-reveal]').forEach((el) => el.classList.add('is-visible')));

  /* Money ----------------------------------------------------------------- */

  function formatMoney(cents) {
    const format = window.theme.moneyFormat || '${{amount}}';
    const value = (cents / 100).toFixed(2);
    const [whole, decimals] = value.split('.');
    const withCommas = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return format.replace(/\{\{\s*(\w+)\s*\}\}/, (_, key) => {
      switch (key) {
        case 'amount_no_decimals': return withCommas;
        case 'amount_with_comma_separator': return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${decimals}`;
        case 'amount_no_decimals_with_comma_separator': return whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        default: return `${withCommas}.${decimals}`;
      }
    });
  }

  /* Product page ---------------------------------------------------------- */

  $$('[data-product]').forEach((productEl) => {
    const variantsScript = $('[data-variants]', productEl);
    const form = $('[data-product-form]', productEl);
    const idInput = form ? $('[data-variant-id]', form) : null;
    const addButton = form ? $('[data-add-to-cart]', form) : null;
    const addText = form ? $('[data-add-to-cart-text]', form) : null;
    const priceEl = $('[data-price]', productEl);
    const gallery = $('[data-gallery]', productEl);

    if (variantsScript && form) {
      const variants = JSON.parse(variantsScript.textContent);
      const fieldsets = $$('.variant-option', productEl);

      productEl.addEventListener('change', (event) => {
        if (!event.target.matches('.variant-option input')) return;
        const selected = fieldsets.map((fs) => {
          const checked = $('input:checked', fs);
          const label = $('[data-option-value]', fs);
          if (label && checked) label.textContent = checked.value;
          return checked ? checked.value : null;
        });
        const variant = variants.find((v) => v.options.every((opt, i) => opt === selected[i]));

        if (!variant) {
          addButton.disabled = true;
          addText.textContent = window.theme.strings.unavailable;
          return;
        }

        idInput.value = variant.id;
        addButton.disabled = !variant.available;
        addText.textContent = variant.available ? window.theme.strings.addToCart : window.theme.strings.soldOut;

        if (priceEl) {
          const onSale = variant.compare_at_price && variant.compare_at_price > variant.price;
          priceEl.classList.toggle('price--on-sale', !!onSale);
          priceEl.innerHTML = `<span class="price__current">${formatMoney(variant.price)}</span>` +
            (onSale ? `<s class="price__compare">${formatMoney(variant.compare_at_price)}</s>` : '');
        }

        const url = new URL(window.location.href);
        url.searchParams.set('variant', variant.id);
        window.history.replaceState({}, '', url.toString());

        if (variant.featured_media && gallery) {
          const media = $(`[data-media-id="${variant.featured_media.id}"]`, gallery);
          if (media) {
            if (window.matchMedia('(max-width: 989px)').matches) {
              gallery.scrollTo({ left: media.offsetLeft - gallery.offsetLeft, behavior: 'smooth' });
            } else {
              media.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }
        }
      });
    }

    // Quantity stepper
    $$('[data-qty-step]', productEl).forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = btn.parentElement.querySelector('input');
        input.value = Math.max(1, (parseInt(input.value, 10) || 1) + parseInt(btn.dataset.qtyStep, 10));
      });
    });

    // Mobile gallery dots
    const dots = $$('.product__gallery-dot', productEl);
    if (gallery && dots.length) {
      gallery.addEventListener('scroll', () => {
        const i = Math.round(gallery.scrollLeft / gallery.clientWidth);
        dots.forEach((dot, n) => dot.classList.toggle('is-active', n === i));
      }, { passive: true });
    }

    // Ajax add to cart
    if (form && window.theme.cartType === 'drawer') {
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const errorEl = $('[data-form-error]', form);
        addButton.setAttribute('aria-busy', 'true');
        addButton.disabled = true;
        try {
          const formData = new FormData(form);
          formData.append('sections', 'cart-drawer');
          const response = await fetch(window.theme.routes.cart_add_url, {
            method: 'POST',
            headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            body: formData
          });
          const data = await response.json();
          if (!response.ok || data.status) {
            errorEl.textContent = data.description || data.message || 'Error';
            errorEl.hidden = false;
            return;
          }
          errorEl.hidden = true;
          renderCartDrawer(data.sections && data.sections['cart-drawer']);
          openDrawer('cart');
        } catch (e) {
          form.submit();
        } finally {
          addButton.removeAttribute('aria-busy');
          addButton.disabled = false;
        }
      });
    }
  });

  /* Cart drawer ----------------------------------------------------------- */

  function renderCartDrawer(html) {
    if (!html) return;
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    const fresh = $('#CartDrawer', parsed);
    const current = $('#CartDrawer');
    if (!fresh || !current) return;
    const wasOpen = current.classList.contains('is-open');
    $('.drawer__panel', current).replaceWith($('.drawer__panel', fresh));
    if (wasOpen) current.classList.add('is-open');
    updateCartCount();
  }

  async function updateCartCount() {
    try {
      const cart = await (await fetch(`${window.theme.routes.cart_url}.js`)).json();
      $$('[data-cart-count]').forEach((el) => {
        el.textContent = cart.item_count;
        el.classList.toggle('is-empty', cart.item_count === 0);
      });
    } catch (e) { /* ignore */ }
  }

  document.addEventListener('click', async (event) => {
    const btn = event.target.closest('#CartDrawer [data-qty-change]');
    if (!btn) return;
    const panel = btn.closest('.drawer__panel');
    panel.setAttribute('data-cart-loading', '');
    try {
      const response = await fetch(window.theme.routes.cart_change_url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ line: parseInt(btn.dataset.line, 10), quantity: parseInt(btn.dataset.qtyChange, 10), sections: ['cart-drawer'] })
      });
      const data = await response.json();
      renderCartDrawer(data.sections && data.sections['cart-drawer']);
    } finally {
      const live = $('#CartDrawer .drawer__panel');
      if (live) live.removeAttribute('data-cart-loading');
    }
  });

  /* Product recommendations ---------------------------------------------- */

  $$('[data-recommendations]').forEach(async (el) => {
    if (el.children.length && el.querySelector('.product-card')) return;
    try {
      const html = await (await fetch(el.dataset.url)).text();
      const parsed = new DOMParser().parseFromString(html, 'text/html');
      const fresh = $('[data-recommendations]', parsed);
      if (fresh && fresh.innerHTML.trim()) el.innerHTML = fresh.innerHTML;
    } catch (e) { /* ignore */ }
  });

  /* Collection filters ---------------------------------------------------- */

  $$('[data-filter-form]').forEach((form) => {
    $$('[data-autosubmit]', form).forEach((select) => select.addEventListener('change', () => form.submit()));
    $$('input[type="checkbox"]', form).forEach((input) => input.addEventListener('change', () => form.submit()));
  });

  /* Customer login: toggle recover form ---------------------------------- */

  const recover = $('#RecoverForm');
  const login = $('#LoginForm');
  if (recover && login) {
    const show = (isRecover) => { recover.hidden = !isRecover; login.hidden = isRecover; };
    if (window.location.hash === '#recover') show(true);
    $$('[data-toggle-recover]').forEach((link) => link.addEventListener('click', (event) => {
      event.preventDefault();
      show(recover.hidden);
    }));
  }

  /* Address forms: preselect country ------------------------------------- */

  $$('select[data-default]').forEach((select) => {
    if (select.dataset.default) select.value = select.dataset.default;
  });
})();
