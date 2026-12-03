(function () {
  'use strict';

  var films = Array.isArray(window.FILMS) ? window.FILMS : [];
  var grid = document.getElementById('grid');
  var qInput = document.getElementById('q');
  var clearBtn = document.getElementById('clear');
  var sortSel = document.getElementById('sort');
  var chips = document.getElementById('chips');
  var countEl = document.getElementById('count');
  var resetBtn = document.getElementById('reset');
  var moreWrap = document.getElementById('morewrap');
  var moreBtn = document.getElementById('more');
  var empty = document.getElementById('empty');
  var emptyReset = document.getElementById('empty-reset');
  var themeBtn = document.getElementById('theme');
  var BATCH = 120;

  var state = { q: '', decade: 'all', sort: 'curated' };
  var filtered = [];
  var shown = 0;
  var renderToken = 0;

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function normalize(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[\u0623\u0625\u0622]/g, '\u0627')
      .replace(/\u0649/g, '\u064a')
      .replace(/\u0629/g, '\u0647');
  }

  function fmt(n) {
    return Number(n).toLocaleString('en-US');
  }

  function hueFor(str) {
    var h = 0;
    for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 360;
    return h;
  }

  function fallbackHTML(f) {
    return '<span class="fallback" style="--h:' + hueFor(f.t) + '">' +
      '<span class="fb-top">' + esc(f.y || '') + '</span>' +
      '<span class="fb-title">' + esc(f.t) + '</span>' +
      '<span class="fb-bottom">CINEMA ARCHIVE</span>' +
      '</span>';
  }

  function sizeHTML(f) {
    return f.s ? '<span class="size">' + f.s.toFixed(1) + ' GB</span>' : '';
  }

  function cardHTML(f, idx, eager) {
    var poster = f.src
      ? '<img src="' + esc(f.src) + '" alt="بوستر فيلم ' + esc(f.t) + '" ' +
        (eager ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"') +
        ' decoding="async">'
      : fallbackHTML(f);

    return '<a class="card" data-i="' + idx + '" href="' + esc(f.l) + '" target="_blank" rel="noopener noreferrer" ' +
      'aria-label="فتح صفحة فيلم ' + esc(f.t) + ' على أرشيف الإنترنت">' +
      '<span class="poster">' + poster + sizeHTML(f) +
      '<span class="open" aria-hidden="true">\u2197</span></span>' +
      '<span class="info"><span class="title">' + esc(f.t) + '</span>' +
      '<span class="meta"><span class="y">' + (f.y || '') + '</span><span class="dot">\u00b7</span>' +
      '<span class="dir">' + esc(f.d) + '</span></span></span></a>';
  }

  /* ---------- theme ---------- */
  function syncThemeLabel() {
    themeBtn.setAttribute('aria-label',
      document.documentElement.dataset.theme === 'dark' ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي');
  }
  syncThemeLabel();
  themeBtn.addEventListener('click', function () {
    var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
    syncThemeLabel();
  });

  /* ---------- filter / sort ---------- */
  function buildList() {
    var tokens = normalize(state.q).trim().split(/\s+/).filter(Boolean);

    filtered = films.filter(function (f) {
      if (state.decade !== 'all' && (f.y - (f.y % 10)) !== state.decade) return false;
      if (!tokens.length) return true;
      var hay = normalize(f.t + ' ' + f.d + ' ' + (f.y || ''));
      return tokens.every(function (t) { return hay.indexOf(t) !== -1; });
    });

    if (state.sort === 'curated') {
      /* keep the source list order */
    } else if (state.sort === 'newest') {
      filtered.sort(function (a, b) { return (b.y || 0) - (a.y || 0) || a.t.localeCompare(b.t); });
    } else if (state.sort === 'oldest') {
      filtered.sort(function (a, b) { return (a.y || 9999) - (b.y || 9999) || a.t.localeCompare(b.t); });
    } else if (state.sort === 'title') {
      filtered.sort(function (a, b) { return a.t.localeCompare(b.t, 'en', { sensitivity: 'base' }); });
    } else if (state.sort === 'size') {
      filtered.sort(function (a, b) { return (b.s || 0) - (a.s || 0); });
    }
  }

  function updateCount() {
    var n = filtered.length;
    if (!n) {
      countEl.textContent = 'لا نتائج';
    } else if (state.q || state.decade !== 'all') {
      countEl.textContent = fmt(n) + ' فيلم من أصل ' + fmt(films.length);
    } else {
      countEl.textContent = fmt(n) + ' فيلم';
    }
    var dirty = !!state.q || state.decade !== 'all';
    resetBtn.hidden = !dirty;
    empty.hidden = n !== 0;
  }

  function markLoaded(img) {
    if (img.complete && img.naturalWidth > 0) img.classList.add('is-loaded');
  }

  function attachLoadHandlers() {
    var imgs = grid.querySelectorAll('img:not(.is-loaded)');
    for (var i = 0; i < imgs.length; i++) markLoaded(imgs[i]);
  }

  grid.addEventListener('load', function (e) {
    if (e.target && e.target.tagName === 'IMG') e.target.classList.add('is-loaded');
  }, true);

  grid.addEventListener('error', function (e) {
    var img = e.target;
    if (!img || img.tagName !== 'IMG') return;
    var card = img.closest('.card');
    var f = card && filtered[+card.dataset.i];
    if (!f) return;
    var poster = img.closest('.poster');
    if (!poster) return;
    poster.innerHTML = fallbackHTML(f) + sizeHTML(f) + '<span class="open" aria-hidden="true">\u2197</span>';
  }, true);

  function renderFirst() {
    renderToken++;
    shown = 0;
    grid.innerHTML = filtered.length ? cardHTML(filtered[0], 0, true) : '';
    shown = filtered.length ? 1 : 0;
    var start = 1;
    var end = Math.min(filtered.length, BATCH);
    if (end > start) {
      var html = '';
      for (var i = start; i < end; i++) html += cardHTML(filtered[i], i, i < 8);
      grid.insertAdjacentHTML('beforeend', html);
      shown = end;
    }
    moreWrap.hidden = shown >= filtered.length;
    attachLoadHandlers();
    updateCount();
  }

  function renderNext() {
    if (shown >= filtered.length) return;
    var end = Math.min(filtered.length, shown + BATCH);
    var html = '';
    for (var i = shown; i < end; i++) html += cardHTML(filtered[i], i, false);
    grid.insertAdjacentHTML('beforeend', html);
    shown = end;
    moreWrap.hidden = shown >= filtered.length;
    attachLoadHandlers();
  }

  function apply() {
    buildList();
    renderFirst();
  }

  /* ---------- controls ---------- */
  var t;
  qInput.addEventListener('input', function () {
    state.q = qInput.value;
    clearBtn.hidden = !state.q;
    clearTimeout(t);
    t = setTimeout(apply, 90);
  });

  clearBtn.addEventListener('click', function () {
    qInput.value = '';
    state.q = '';
    clearBtn.hidden = true;
    qInput.focus();
    apply();
  });

  sortSel.addEventListener('change', function () {
    state.sort = sortSel.value;
    apply();
  });

  function setDecade(dec) {
    state.decade = dec;
    var all = chips.querySelectorAll('.chip');
    for (var i = 0; i < all.length; i++) {
      all[i].classList.toggle('is-on', all[i].dataset.decade === String(dec));
    }
    apply();
  }

  chips.addEventListener('click', function (e) {
    var chip = e.target.closest('.chip');
    if (!chip) return;
    setDecade(chip.dataset.decade === 'all' ? 'all' : Number(chip.dataset.decade));
  });

  function resetAll() {
    qInput.value = '';
    state.q = '';
    clearBtn.hidden = true;
    setDecade('all');
    qInput.focus();
  }
  resetBtn.addEventListener('click', resetAll);
  emptyReset.addEventListener('click', resetAll);

  moreBtn.addEventListener('click', renderNext);

  /* ---------- build decade chips ---------- */
  (function buildChips() {
    var set = {};
    films.forEach(function (f) { if (f.y) set[f.y - (f.y % 10)] = true; });
    var decades = Object.keys(set).map(Number).sort(function (a, b) { return b - a; });
    var html = '<button class="chip is-on" type="button" data-decade="all">الكل</button>';
    decades.forEach(function (d) {
      html += '<button class="chip" type="button" data-decade="' + d + '">' + d + 's</button>';
    });
    chips.innerHTML = html;
  })();

  document.getElementById('year').textContent = new Date().getFullYear();

  apply();
})();
