/* ==========================================================================
   Tema Aleatório — aplicação (JS puro, sem dependências)
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     Metadados e banco de temas
     ------------------------------------------------------------------------ */
  const { categories: CATEGORIES, modes: MODES, depths: DEPTHS } = window.TA_META;
  const I18N = window.TA_I18N;
  const CAT_BY_ID = new Map(CATEGORIES.map(c => [c.id, c]));
  const MODE_BY_ID = new Map(MODES.map(m => [m.id, m]));
  const DEPTH_BY_ID = new Map(DEPTHS.map(d => [d.id, d]));

  const TOPICS = [];
  const bank = window.TOPIC_BANK || {};
  CATEGORIES.forEach(cat => {
    (bank[cat.id] || []).forEach((row, i) => {
      TOPICS.push({
        id: cat.id + ':' + i,
        cat: cat.id,
        mode: row[0],
        depth: row[1],
        pt: row[2],
        en: row[3]
      });
    });
  });
  const TOPIC_BY_ID = new Map(TOPICS.map(tp => [tp.id, tp]));
  const TOTAL_TOPICS = TOPICS.length;

  /* ------------------------------------------------------------------------
     Armazenamento local (à prova de falhas)
     ------------------------------------------------------------------------ */
  const KEYS = {
    lang: 'ta_lang',
    theme: 'ta_theme',
    filters: 'ta_filters_v1',
    saved: 'ta_saved_v1',
    recent: 'ta_recent_v1'
  };

  const store = {
    get(key, fallback) {
      try {
        const raw = window.localStorage.getItem(key);
        return raw == null ? fallback : JSON.parse(raw);
      } catch (err) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(key, JSON.stringify(value));
      } catch (err) { /* modo privado / armazenamento cheio: segue sem persistir */ }
    }
  };

  /* ------------------------------------------------------------------------
     Utilidades
     ------------------------------------------------------------------------ */
  const $ = id => document.getElementById(id);

  function esc(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmt(template, vars) {
    return String(template).replace(/\{(\w+)\}/g, (m, key) => (key in vars ? vars[key] : m));
  }

  function t(key) {
    const dict = I18N[state.lang] || I18N.pt;
    return key in dict ? dict[key] : key;
  }

  function topicText(tp) {
    return tp[state.lang] || tp.pt;
  }

  function sample(arr, n) {
    const copy = arr.slice();
    const out = [];
    const count = Math.min(n, copy.length);
    for (let i = 0; i < count; i++) {
      const j = i + Math.floor(Math.random() * (copy.length - i));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
      out.push(copy[i]);
    }
    return out;
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function sanitizeIds(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    list.forEach(id => {
      if (typeof id === 'string' && TOPIC_BY_ID.has(id) && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    });
    return out;
  }

  /* ------------------------------------------------------------------------
     Estado
     ------------------------------------------------------------------------ */
  // categories vazio = todas as categorias
  const DEFAULT_FILTERS = { mode: 'all', categories: [], depth: 'all', count: 3 };

  function sanitizeCategories(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    list.forEach(id => {
      if (typeof id === 'string' && CAT_BY_ID.has(id) && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    });
    // seleção completa equivale a "todas"
    return out.length === CATEGORIES.length ? [] : out;
  }

  function loadFilters() {
    const raw = store.get(KEYS.filters, null);
    const f = Object.assign({}, DEFAULT_FILTERS);
    if (raw && typeof raw === 'object') {
      if (MODES.some(m => m.id === raw.mode)) f.mode = raw.mode;
      if (Array.isArray(raw.categories)) {
        f.categories = sanitizeCategories(raw.categories);
      } else if (raw.category && raw.category !== 'all' && CAT_BY_ID.has(raw.category)) {
        // migra o formato antigo de categoria única
        f.categories = sanitizeCategories([raw.category]);
      }
      if (DEPTHS.some(d => d.id === raw.depth)) f.depth = raw.depth;
      const c = Number(raw.count);
      if (Number.isFinite(c)) f.count = Math.max(1, Math.min(10, Math.round(c)));
    }
    return f;
  }

  function detectLang() {
    const stored = store.get(KEYS.lang, null);
    if (stored === 'pt' || stored === 'en') return stored;
    // Se o português estiver entre os idiomas preferidos do navegador, abre em PT;
    // caso contrário, inglês se disponível; senão, português como padrão.
    const list = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language || 'pt'];
    const norm = list.map(l => String(l || '').toLowerCase());
    if (norm.some(l => l.indexOf('pt') === 0)) return 'pt';
    if (norm.some(l => l.indexOf('en') === 0)) return 'en';
    return 'pt';
  }

  function detectTheme() {
    const stored = store.get(KEYS.theme, null);
    if (stored === 'light' || stored === 'dark') return stored;
    const prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
    return prefersLight ? 'light' : 'dark';
  }

  const state = {
    lang: detectLang(),
    theme: detectTheme(),
    filters: loadFilters(),
    saved: sanitizeIds(store.get(KEYS.saved, [])),
    recent: sanitizeIds(store.get(KEYS.recent, [])),
    results: [],
    qotdId: null,
    drawerTab: 'saved',
    wheel: {
      topics: [],
      rotation: 0,
      spinning: false,
      selected: null,
      dirty: false,
      token: 0
    }
  };

  /* ------------------------------------------------------------------------
     Elementos
     ------------------------------------------------------------------------ */
  const el = {
    modeChips: $('mode-chips'),
    categoryMulti: $('category-multi'),
    categoryToggle: $('category-toggle'),
    categoryToggleText: $('category-toggle-text'),
    categoryPanel: $('category-panel'),
    categoryList: $('category-list'),
    categoryAll: $('category-all'),
    depthSeg: $('depth-seg'),
    countMinus: $('count-minus'),
    countPlus: $('count-plus'),
    countValue: $('count-value'),
    genForm: $('gen-form'),
    genBtn: $('generate-btn'),
    genDice: $('gen-dice'),
    genLabel: $('generate-label'),
    matchInfo: $('match-info'),
    resultsSection: $('resultados'),
    results: $('results'),
    resultsCount: $('results-count'),
    copyAll: $('copy-all'),
    clearResults: $('clear-results'),
    qotdDate: $('qotd-date'),
    qotdTopic: $('qotd-topic'),
    qotdActions: $('qotd-actions'),
    wheel: $('wheel'),
    wheelWrap: document.querySelector('.wheel-wrap'),
    wheelResult: $('wheel-result'),
    spinBtn: $('spin-btn'),
    spinLabel: $('spin-label'),
    timerRing: $('timer-ring'),
    timerProgress: $('timer-progress'),
    timerDisplay: $('timer-display'),
    timerCaption: $('timer-caption'),
    timerPresets: $('timer-presets'),
    timerToggle: $('timer-toggle'),
    timerToggleLabel: $('timer-toggle-label'),
    timerReset: $('timer-reset'),
    themeToggle: $('theme-toggle'),
    metaTheme: document.querySelector('meta[name="theme-color"]'),
    metaDesc: document.querySelector('meta[name="description"]'),
    openLibBtn: $('open-drawer'),
    closeLibBtn: $('close-drawer'),
    drawer: $('drawer'),
    overlay: $('overlay'),
    drawerTabs: Array.prototype.slice.call(document.querySelectorAll('.drawer-tab')),
    panelSaved: $('panel-saved'),
    panelRecent: $('panel-recent'),
    tabSavedCount: $('tab-saved-count'),
    tabRecentCount: $('tab-recent-count'),
    savedCount: $('saved-count'),
    toast: $('toast'),
    year: $('year'),
    langBtns: Array.prototype.slice.call(document.querySelectorAll('.lang-btn'))
  };

  /* ------------------------------------------------------------------------
     Ícones e botões de ação
     ------------------------------------------------------------------------ */
  const ICON = {
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.8l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.6l-5.8 3.1 1.1-6.5L2.6 9.6l6.5-.9L12 2.8z"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.2"/><path d="M5.5 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v.5"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.4 10.8l7.2-4.2M8.4 13.2l7.2 4.2"/></svg>',
    swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>'
  };

  function actionButtonsInner(id, opts) {
    opts = opts || {};
    const saved = state.saved.indexOf(id) !== -1;
    let html = '';
    if (opts.save) {
      html += '<button type="button" class="card-action' + (saved ? ' is-saved' : '') + '" data-action="save" data-id="' + id + '" aria-pressed="' + (saved ? 'true' : 'false') + '">' +
        ICON.star + '<span class="action-label">' + esc(saved ? t('actionSaved') : t('actionSave')) + '</span></button>';
    }
    if (opts.copy) {
      html += '<button type="button" class="card-action" data-action="copy" data-id="' + id + '">' +
        ICON.copy + '<span class="action-label">' + esc(t('actionCopy')) + '</span></button>';
    }
    if (opts.share) {
      html += '<button type="button" class="card-action" data-action="share" data-id="' + id + '">' +
        ICON.share + '<span class="action-label">' + esc(t('actionShare')) + '</span></button>';
    }
    if (opts.remove) {
      html += '<button type="button" class="card-action" data-action="remove" data-id="' + id + '">' +
        ICON.trash + '<span class="action-label">' + esc(t('actionRemove')) + '</span></button>';
    }
    if (opts.swap) {
      html += '<button type="button" class="card-action action-swap" data-action="swap" data-id="' + id + '" data-index="' + opts.index + '">' +
        ICON.swap + '<span class="action-label">' + esc(t('actionSwap')) + '</span></button>';
    }
    return html;
  }

  function actionButtonsHTML(id, opts) {
    return '<div class="card-actions">' + actionButtonsInner(id, opts) + '</div>';
  }

  /* ------------------------------------------------------------------------
     Toast
     ------------------------------------------------------------------------ */
  let toastTimer = 0;
  function showToast(message) {
    if (!el.toast) return;
    el.toast.textContent = message;
    el.toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.toast.classList.remove('show'), 2600);
  }

  /* ------------------------------------------------------------------------
     Filtros
     ------------------------------------------------------------------------ */
  function persistFilters() {
    store.set(KEYS.filters, state.filters);
  }

  function renderModeChips() {
    el.modeChips.innerHTML = MODES.map(m =>
      '<button type="button" class="chip" data-mode="' + m.id + '" aria-pressed="' + (state.filters.mode === m.id ? 'true' : 'false') + '">' +
      '<span class="chip-emoji" aria-hidden="true">' + m.emoji + '</span>' + esc(m[state.lang]) + '</button>'
    ).join('');
  }

  /* --- Categorias (seleção múltipla; lista vazia = todas) --- */
  function isCategoryChecked(id) {
    const sel = state.filters.categories;
    return sel.length === 0 || sel.indexOf(id) !== -1;
  }

  function categoryOptionHTML(c) {
    return '<label class="multi-option">' +
      '<input type="checkbox" class="multi-check" value="' + c.id + '"' + (isCategoryChecked(c.id) ? ' checked' : '') + '>' +
      '<span class="multi-box" aria-hidden="true"></span>' +
      '<span class="multi-emoji" aria-hidden="true">' + c.emoji + '</span>' +
      '<span class="multi-name">' + esc(c[state.lang]) + '</span>' +
      '</label>';
  }

  function categoryGroupHTML(groupId, titleKey) {
    const wantBr = groupId === 'br';
    const items = CATEGORIES.filter(c => (c.group === 'br') === wantBr);
    return '<div class="multi-group">' +
      '<p class="multi-group-title">' + esc(t(titleKey)) + '</p>' +
      items.map(categoryOptionHTML).join('') +
      '</div>';
  }

  function updateCategoryControl() {
    const sel = state.filters.categories;
    const allSelected = sel.length === 0;
    Array.prototype.forEach.call(el.categoryList.querySelectorAll('input[type="checkbox"]'), input => {
      input.checked = allSelected || sel.indexOf(input.value) !== -1;
    });
    el.categoryAll.classList.toggle('is-active', allSelected);
    el.categoryAll.setAttribute('aria-pressed', allSelected ? 'true' : 'false');
    let label;
    if (allSelected) {
      label = t('allCategories');
    } else if (sel.length === 1) {
      const c = CAT_BY_ID.get(sel[0]);
      label = c ? c.emoji + ' ' + c[state.lang] : t('allCategories');
    } else {
      label = fmt(t('categoriesSelected'), { n: sel.length });
    }
    el.categoryToggleText.textContent = label;
    el.categoryToggle.classList.toggle('has-filter', !allSelected);
  }

  function buildCategoryList() {
    el.categoryList.innerHTML = categoryGroupHTML('br', 'groupBr') + categoryGroupHTML('world', 'groupWorld');
    updateCategoryControl();
  }

  function openCategoryPanel(open) {
    const next = open !== undefined ? open : el.categoryPanel.hidden;
    el.categoryPanel.hidden = !next;
    el.categoryToggle.setAttribute('aria-expanded', next ? 'true' : 'false');
    el.categoryMulti.classList.toggle('is-open', next);
    if (next) {
      const first = el.categoryList.querySelector('input[type="checkbox"]');
      if (first) window.setTimeout(() => { if (!el.categoryPanel.hidden) first.focus(); }, 30);
    }
  }

  function readCategoryChecks() {
    const checked = {};
    Array.prototype.forEach.call(el.categoryList.querySelectorAll('input[type="checkbox"]'), input => {
      if (input.checked) checked[input.value] = true;
    });
    // nenhuma marcada (ou todas) equivale a "todas as categorias"
    return CATEGORIES.filter(c => checked[c.id]).map(c => c.id);
  }

  function onCategoriesChanged() {
    persistFilters();
    updateCategoryControl();
    renderMatchInfo();
    markWheelDirty();
  }

  function renderDepthSeg() {
    el.depthSeg.innerHTML = DEPTHS.map(d =>
      '<button type="button" class="seg-btn" data-depth="' + d.id + '" aria-pressed="' + (state.filters.depth === d.id ? 'true' : 'false') + '">' +
      esc(d[state.lang]) + '</button>'
    ).join('');
  }

  function renderCount() {
    el.countValue.textContent = String(state.filters.count);
    el.countMinus.disabled = state.filters.count <= 1;
    el.countPlus.disabled = state.filters.count >= 10;
  }

  function renderGenerateLabel() {
    const n = state.filters.count;
    el.genLabel.textContent = n === 1 ? t('genOne') : fmt(t('genMany'), { n: n });
  }

  function getPool() {
    const f = state.filters;
    return TOPICS.filter(tp =>
      (f.mode === 'all' || tp.mode === f.mode) &&
      (f.categories.length === 0 || f.categories.indexOf(tp.cat) !== -1) &&
      (f.depth === 'all' || tp.depth === f.depth)
    );
  }

  function renderMatchInfo() {
    const n = getPool().length;
    el.matchInfo.innerHTML = n ? fmt(t('matchInfo'), { n: n }) : esc(t('matchNone'));
    el.matchInfo.classList.toggle('is-empty', n === 0);
    el.genBtn.disabled = n === 0;
  }

  function onFiltersChanged() {
    persistFilters();
    Array.prototype.forEach.call(el.modeChips.children, btn => {
      btn.setAttribute('aria-pressed', btn.dataset.mode === state.filters.mode ? 'true' : 'false');
    });
    Array.prototype.forEach.call(el.depthSeg.children, btn => {
      btn.setAttribute('aria-pressed', btn.dataset.depth === state.filters.depth ? 'true' : 'false');
    });
    renderCount();
    renderGenerateLabel();
    renderMatchInfo();
    markWheelDirty();
  }

  /* ------------------------------------------------------------------------
     Sorteio e resultados
     ------------------------------------------------------------------------ */
  function animateDice() {
    el.genDice.classList.remove('rolling');
    void el.genDice.offsetWidth;
    el.genDice.classList.add('rolling');
  }

  function addRecent(ids) {
    const merged = ids.concat(state.recent).filter((id, i, arr) => arr.indexOf(id) === i);
    state.recent = sanitizeIds(merged).slice(0, 30);
    store.set(KEYS.recent, state.recent);
    renderDrawer();
  }

  function scrollToResultsIfNeeded() {
    if (!el.resultsSection) return;
    const rect = el.resultsSection.getBoundingClientRect();
    if (rect.top > window.innerHeight - 130) {
      el.resultsSection.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }
  }

  function handleGenerate() {
    animateDice();
    const pool = getPool();
    if (!pool.length) {
      showToast(t('toastNoTopics'));
      return;
    }
    const chosen = sample(pool, state.filters.count);
    state.results = chosen.map(tp => tp.id);
    addRecent(state.results);
    renderResults({ animate: true });
    scrollToResultsIfNeeded();
  }

  function topicCardHTML(tp, opts) {
    opts = opts || {};
    const c = CAT_BY_ID.get(tp.cat);
    const d = DEPTH_BY_ID.get(tp.depth);
    const m = MODE_BY_ID.get(tp.mode);
    const delay = opts.animate ? ' style="animation-delay:' + Math.min((opts.index || 0) * 70, 490) + 'ms"' : '';
    return '<article class="topic-card' + (opts.animate ? '' : ' no-anim') + '" data-id="' + tp.id + '"' + (opts.index != null ? ' data-index="' + opts.index + '"' : '') + delay + '>' +
      '<div class="card-meta">' +
        '<span class="badge badge-cat">' + c.emoji + ' ' + esc(c[state.lang]) + '</span>' +
        '<span class="badge badge-depth depth-' + tp.depth + '">' + esc(d[state.lang]) + '</span>' +
        '<span class="badge badge-mode">' + m.emoji + ' ' + esc(m[state.lang]) + '</span>' +
      '</div>' +
      '<p class="topic-text">' + esc(topicText(tp)) + '</p>' +
      actionButtonsHTML(tp.id, { save: true, copy: true, share: true, swap: opts.index != null, index: opts.index }) +
    '</article>';
  }

  function emptyStateHTML() {
    return '<div class="empty-state">' +
      '<div class="empty-icon" aria-hidden="true">🎲</div>' +
      '<h3>' + esc(t('emptyTitle')) + '</h3>' +
      '<p>' + esc(t('emptyText')) + '</p>' +
    '</div>';
  }

  function renderResults(opts) {
    opts = opts || {};
    const ids = state.results.filter(id => TOPIC_BY_ID.has(id));
    const has = ids.length > 0;
    el.resultsCount.hidden = !has;
    el.resultsCount.textContent = String(ids.length);
    el.copyAll.hidden = !has;
    el.clearResults.hidden = !has;
    el.results.classList.toggle('single', ids.length === 1);
    el.results.classList.toggle('is-empty', !has);
    if (!has) {
      el.results.innerHTML = emptyStateHTML();
      return;
    }
    el.results.innerHTML = ids.map((id, i) => topicCardHTML(TOPIC_BY_ID.get(id), {
      index: i,
      animate: opts.animate !== false
    })).join('');
  }

  function swapTopic(index) {
    if (!Number.isInteger(index) || index < 0 || index >= state.results.length) return;
    const currentId = state.results[index];
    const fullPool = getPool();
    // prefere um tema que ainda não esteja entre os sorteados na tela
    let pool = fullPool.filter(tp => state.results.indexOf(tp.id) === -1);
    if (!pool.length) pool = fullPool.filter(tp => tp.id !== currentId);
    if (!pool.length) {
      showToast(t('toastSwapNone'));
      return;
    }
    const tp = pool[Math.floor(Math.random() * pool.length)];
    state.results[index] = tp.id;
    addRecent([tp.id]);
    const oldCard = el.results.querySelector('.topic-card[data-index="' + index + '"]');
    if (oldCard) {
      const holder = document.createElement('div');
      holder.innerHTML = topicCardHTML(tp, { index: index, animate: true });
      const newCard = holder.firstElementChild;
      if (newCard) oldCard.replaceWith(newCard);
      else renderResults({ animate: false });
    } else {
      renderResults({ animate: false });
    }
  }

  function clearResults() {
    state.results = [];
    renderResults({ animate: false });
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        // Alguns navegadores deixam a promessa pendente sem ativação do usuário: não trava o botão.
        await Promise.race([
          navigator.clipboard.writeText(text),
          new Promise((resolve, reject) => window.setTimeout(() => reject(new Error('clipboard-timeout')), 700))
        ]);
        return true;
      }
    } catch (err) { /* tenta o fallback abaixo */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (err) {
      return false;
    }
  }

  async function copyTopic(id) {
    const tp = TOPIC_BY_ID.get(id);
    if (!tp) return;
    const ok = await copyText(topicText(tp));
    showToast(ok ? t('toastCopied') : t('toastCopyFail'));
  }

  async function copyAllResults() {
    const texts = state.results.map(id => TOPIC_BY_ID.get(id)).filter(Boolean).map(topicText);
    if (!texts.length) return;
    const ok = await copyText(texts.join('\n\n'));
    showToast(ok ? t('toastCopiedAll') : t('toastCopyFail'));
  }

  async function shareTopic(id) {
    const tp = TOPIC_BY_ID.get(id);
    if (!tp) return;
    const text = topicText(tp);
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Tema Aleatório', text: text, url: window.location.href });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const ok = await copyText(text + '\n\n' + t('sharePrefix') + ' ' + window.location.href);
    showToast(ok ? t('toastShareCopied') : t('toastCopyFail'));
  }

  /* ------------------------------------------------------------------------
     Salvos
     ------------------------------------------------------------------------ */
  function persistSaved() {
    store.set(KEYS.saved, state.saved);
  }

  function syncSaveButtons(id) {
    const saved = state.saved.indexOf(id) !== -1;
    const buttons = document.querySelectorAll('[data-action="save"][data-id="' + id + '"]');
    Array.prototype.forEach.call(buttons, btn => {
      btn.classList.toggle('is-saved', saved);
      btn.setAttribute('aria-pressed', saved ? 'true' : 'false');
      const label = btn.querySelector('.action-label');
      if (label) label.textContent = saved ? t('actionSaved') : t('actionSave');
    });
  }

  function renderSavedBadge() {
    const count = state.saved.length;
    el.savedCount.textContent = String(count);
    el.savedCount.hidden = count === 0;
    el.tabSavedCount.textContent = String(count);
    el.tabRecentCount.textContent = String(state.recent.length);
  }

  function toggleSave(id) {
    if (!TOPIC_BY_ID.has(id)) return;
    const idx = state.saved.indexOf(id);
    if (idx === -1) {
      state.saved.unshift(id);
      showToast(t('toastSaved'));
    } else {
      state.saved.splice(idx, 1);
      showToast(t('toastUnsaved'));
    }
    persistSaved();
    syncSaveButtons(id);
    renderDrawer();
    renderSavedBadge();
  }

  function removeSaved(id) {
    const idx = state.saved.indexOf(id);
    if (idx === -1) return;
    state.saved.splice(idx, 1);
    persistSaved();
    syncSaveButtons(id);
    renderDrawer();
    renderSavedBadge();
    showToast(t('toastUnsaved'));
  }

  /* ------------------------------------------------------------------------
     Biblioteca (drawer)
     ------------------------------------------------------------------------ */
  function savedItemHTML(id, type) {
    const tp = TOPIC_BY_ID.get(id);
    if (!tp) return '';
    const c = CAT_BY_ID.get(tp.cat);
    const d = DEPTH_BY_ID.get(tp.depth);
    const inner = type === 'saved'
      ? actionButtonsInner(id, { copy: true, remove: true })
      : actionButtonsInner(id, { save: true, copy: true });
    return '<article class="saved-item" data-id="' + id + '">' +
      '<div class="saved-item-meta">' +
        '<span class="badge badge-cat">' + c.emoji + ' ' + esc(c[state.lang]) + '</span>' +
        '<span class="badge badge-depth depth-' + tp.depth + '">' + esc(d[state.lang]) + '</span>' +
      '</div>' +
      '<p class="saved-item-text">' + esc(topicText(tp)) + '</p>' +
      '<div class="card-actions">' + inner + '</div>' +
    '</article>';
  }

  function libraryEmptyHTML(icon, title, text) {
    return '<div class="saved-empty">' +
      '<div class="empty-icon" aria-hidden="true">' + icon + '</div>' +
      '<strong>' + esc(title) + '</strong>' +
      '<span>' + esc(text) + '</span>' +
    '</div>';
  }

  function renderDrawer() {
    const saved = state.saved.filter(id => TOPIC_BY_ID.has(id));
    const recent = state.recent.filter(id => TOPIC_BY_ID.has(id));
    renderSavedBadge();
    el.panelSaved.innerHTML = saved.length
      ? saved.map(id => savedItemHTML(id, 'saved')).join('')
      : libraryEmptyHTML('⭐', t('savedEmptyTitle'), t('savedEmptyText'));
    el.panelRecent.innerHTML = recent.length
      ? recent.map(id => savedItemHTML(id, 'recent')).join('')
      : libraryEmptyHTML('🕘', t('recentEmptyTitle'), t('recentEmptyText'));
  }

  function setDrawerTab(tab) {
    state.drawerTab = tab === 'recent' ? 'recent' : 'saved';
    el.drawerTabs.forEach(btn => {
      const active = btn.dataset.tab === state.drawerTab;
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.tabIndex = active ? 0 : -1;
    });
    el.panelSaved.hidden = state.drawerTab !== 'saved';
    el.panelRecent.hidden = state.drawerTab !== 'recent';
  }

  let lastFocused = null;

  function openLibrary(tab) {
    const active = document.activeElement;
    lastFocused = active && active !== document.body ? active : el.openLibBtn;
    renderDrawer();
    setDrawerTab(tab || state.drawerTab);
    el.overlay.hidden = false;
    void el.overlay.offsetWidth;
    el.overlay.classList.add('open');
    el.drawer.classList.add('open');
    el.drawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
    window.setTimeout(() => el.closeLibBtn.focus(), 80);
  }

  function closeLibrary() {
    if (!el.drawer.classList.contains('open')) return;
    el.drawer.classList.remove('open');
    el.overlay.classList.remove('open');
    el.drawer.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
    window.setTimeout(() => {
      if (!el.drawer.classList.contains('open')) el.overlay.hidden = true;
    }, 300);
    if (lastFocused && typeof lastFocused.focus === 'function') {
      try { lastFocused.focus(); } catch (err) { /* ignore */ }
    }
  }

  function trapFocus(event) {
    if (event.key !== 'Tab' || !el.drawer.classList.contains('open')) return;
    const focusables = el.drawer.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])');
    const list = Array.prototype.filter.call(focusables, node => node.offsetParent !== null);
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ------------------------------------------------------------------------
     Tema do dia
     ------------------------------------------------------------------------ */
  function qotdEntry() {
    const now = new Date();
    const key = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    let hash = 2166136261;
    for (let i = 0; i < key.length; i++) {
      hash ^= key.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const index = (hash >>> 0) % TOTAL_TOPICS;
    return { topic: TOPICS[index], date: now };
  }

  function renderQotd() {
    if (!TOPICS.length) return;
    const entry = qotdEntry();
    state.qotdId = entry.topic.id;
    const locale = state.lang === 'pt' ? 'pt-BR' : 'en-US';
    let dateLabel;
    try {
      dateLabel = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(entry.date);
    } catch (err) {
      dateLabel = entry.date.toLocaleDateString();
    }
    el.qotdDate.textContent = t('qotdToday') + ' · ' + dateLabel;
    el.qotdTopic.textContent = topicText(entry.topic);
    el.qotdActions.innerHTML = actionButtonsInner(entry.topic.id, { save: true, copy: true, share: true });
  }

  /* ------------------------------------------------------------------------
     Idioma e tema
     ------------------------------------------------------------------------ */
  function applyI18n() {
    document.querySelectorAll('[data-i18n]').forEach(node => {
      const key = node.getAttribute('data-i18n');
      const dict = I18N[state.lang] || I18N.pt;
      if (key in dict) node.innerHTML = dict[key];
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(node => {
      const key = node.getAttribute('data-i18n-aria');
      const dict = I18N[state.lang] || I18N.pt;
      if (key in dict) node.setAttribute('aria-label', dict[key]);
    });
  }

  function applyLanguage() {
    document.documentElement.lang = state.lang === 'pt' ? 'pt-BR' : 'en';
    document.title = t('docTitle');
    if (el.metaDesc) el.metaDesc.setAttribute('content', t('metaDesc'));
    el.langBtns.forEach(btn => btn.setAttribute('aria-pressed', btn.dataset.lang === state.lang ? 'true' : 'false'));
    applyI18n();
    renderModeChips();
    buildCategoryList();
    renderDepthSeg();
    renderCount();
    renderGenerateLabel();
    renderResults({ animate: false });
    renderMatchInfo();
    renderQotd();
    renderDrawer();
    renderWheelForLanguage();
    renderTimerForLanguage();
  }

  function setLanguage(lang) {
    if (lang !== 'pt' && lang !== 'en') return;
    if (lang === state.lang) return;
    state.lang = lang;
    store.set(KEYS.lang, lang);
    applyLanguage();
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    if (el.metaTheme) el.metaTheme.setAttribute('content', state.theme === 'light' ? '#faf6ef' : '#0c1022');
  }

  function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    store.set(KEYS.theme, state.theme);
    applyTheme();
  }

  /* ------------------------------------------------------------------------
     Roleta de temas
     ------------------------------------------------------------------------ */
  const WHEEL_COLORS = ['#FFB347', '#FF7A59', '#FF5C8A', '#C084FC', '#60A5FA', '#2DD4BF', '#A3E635', '#F472B6'];
  const WHEEL_SEGMENTS = 6;
  const WHEEL_C = 150;                    // viewBox 300x300: centro exato (150,150)
  const WHEEL_R = 143;
  const WHEEL_FS = 12;
  const WHEEL_CAPS = [13, 13, 12];        // largura máxima (em caracteres) de cada linha
  const WHEEL_ANCHOR_R = 132;             // início do texto perto da borda
  const WHEEL_LINE_H = 15;                // espaçamento entre linhas (perpendicular ao raio)

  // Quebra o tema em até 3 linhas curtas para caber no setor, sem cortar palavras no meio.
  function wrapWheelLabel(text, caps) {
    const words = String(text).trim().split(/\s+/);
    const lines = [];
    let idx = 0;
    while (idx < words.length && lines.length < caps.length) {
      const li = lines.length;
      const cap = caps[li];
      const rest = words.slice(idx).join(' ');
      if (rest.length <= cap) {
        lines.push(rest);
        break;
      }
      let line = '';
      while (idx < words.length) {
        const next = line ? line + ' ' + words[idx] : words[idx];
        if (next.length > cap) break;
        line = next;
        idx++;
      }
      if (!line) {
        // palavra sozinha maior que a linha: corta com reticências e encerra
        lines.push(words[idx].slice(0, Math.max(1, cap - 1)) + '…');
        return lines;
      }
      const isLast = li === caps.length - 1;
      if (isLast && idx < words.length) {
        line = line.length < cap ? line + '…' : line.slice(0, Math.max(1, cap - 1)).trimEnd() + '…';
      }
      lines.push(line);
    }
    return lines;
  }

  function wheelSVG(picks) {
    const n = picks.length;
    const cx = WHEEL_C;
    const cy = WHEEL_C;
    const r = WHEEL_R;
    let out = '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 2.6) + '" fill="none" stroke="rgba(255,255,255,.3)" stroke-width="5.2"/>';
    if (n === 1) {
      out += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + WHEEL_COLORS[0] + '"/>';
    } else {
      const seg = 360 / n;
      for (let i = 0; i < n; i++) {
        const a0 = (i * seg - 90) * Math.PI / 180;
        const a1 = ((i + 1) * seg - 90) * Math.PI / 180;
        const x0 = (cx + r * Math.cos(a0)).toFixed(2);
        const y0 = (cy + r * Math.sin(a0)).toFixed(2);
        const x1 = (cx + r * Math.cos(a1)).toFixed(2);
        const y1 = (cy + r * Math.sin(a1)).toFixed(2);
        const large = seg > 180 ? 1 : 0;
        out += '<path d="M' + cx + ' ' + cy + ' L' + x0 + ' ' + y0 + ' A' + r + ' ' + r + ' 0 ' + large + ' 1 ' + x1 + ' ' + y1 + ' Z" fill="' +
          WHEEL_COLORS[i % WHEEL_COLORS.length] + '" stroke="rgba(255,255,255,.5)" stroke-width="1.4"/>';
      }
    }
    const seg = 360 / n;
    for (let i = 0; i < n; i++) {
      const midDeg = i * seg + seg / 2 - 90;
      const mid = midDeg * Math.PI / 180;
      // O texto corre no sentido do raio. No lado esquerdo ele é invertido (rotação + 180°)
      // e passa a ser ancorado pela borda externa, para nunca ficar de cabeça para baixo.
      const flip = Math.cos(mid) < -0.001;
      const rot = (flip ? midDeg + 180 : midDeg).toFixed(2);
      const anchor = flip ? 'start' : 'end';
      const lines = wrapWheelLabel(topicText(picks[i]), WHEEL_CAPS);
      const x = (cx + (flip ? -WHEEL_ANCHOR_R : WHEEL_ANCHOR_R)).toFixed(2);
      lines.forEach((line, li) => {
        // linhas paralelas, deslocadas perpendicularmente ao raio
        const y = (cy + (li - (lines.length - 1) / 2) * WHEEL_LINE_H).toFixed(2);
        out += '<text x="' + x + '" y="' + y + '" transform="rotate(' + rot + ' ' + cx + ' ' + cy + ')" text-anchor="' + anchor + '" dominant-baseline="central" font-family="\'Plus Jakarta Sans\', system-ui, sans-serif" font-size="' + WHEEL_FS + '" font-weight="700" fill="#231326">' + esc(line) + '</text>';
      });
    }
    return out;
  }

  function renderWheelResult(animate) {
    const w = state.wheel;
    if (!w.selected || !TOPIC_BY_ID.has(w.selected)) {
      el.wheelResult.innerHTML = '';
      el.wheelResult.classList.remove('is-new');
      return;
    }
    const tp = TOPIC_BY_ID.get(w.selected);
    el.wheelResult.innerHTML =
      '<p class="wheel-result-label">' + esc(t('wheelResultLabel')) + '</p>' +
      '<p class="wheel-result-text">' + esc(topicText(tp)) + '</p>' +
      actionButtonsHTML(tp.id, { save: true, copy: true });
    if (animate) {
      el.wheelResult.classList.remove('is-new');
      void el.wheelResult.offsetWidth;
      el.wheelResult.classList.add('is-new');
    }
  }

  function buildWheel() {
    const w = state.wheel;
    w.dirty = false;
    const pool = getPool();
    const picks = sample(pool, Math.min(WHEEL_SEGMENTS, pool.length));
    w.topics = picks;
    w.selected = null;
    w.rotation = 0;
    el.wheel.style.transition = 'none';
    el.wheel.style.transform = 'rotate(0deg)';
    if (!picks.length) {
      el.wheel.innerHTML = '<circle cx="150" cy="150" r="143" fill="var(--surface-2)"/>' +
        '<text x="150" y="150" text-anchor="middle" dominant-baseline="central" font-size="13" font-weight="700" fill="var(--muted)">' + esc(t('wheelEmptyShort')) + '</text>';
      el.spinBtn.disabled = true;
      el.spinLabel.textContent = t('spin');
    } else {
      el.wheel.innerHTML = wheelSVG(picks);
      el.spinBtn.disabled = false;
      el.spinLabel.textContent = t('spin');
    }
    el.wheel.setAttribute('aria-label', t('wheelAria'));
    void el.wheel.getBoundingClientRect();
    renderWheelResult(false);
  }

  function markWheelDirty() {
    const w = state.wheel;
    if (w.spinning) { w.dirty = true; return; }
    buildWheel();
  }

  function renderWheelForLanguage() {
    // Se estiver girando, mantém os rótulos atuais e marca para reconstruir no próximo giro.
    if (state.wheel.spinning) {
      state.wheel.dirty = true;
      el.wheel.setAttribute('aria-label', t('wheelAria'));
      return;
    }
    buildWheel();
  }

  function spinWheel() {
    const w = state.wheel;
    if (w.spinning) return;
    if (w.dirty) buildWheel(); // aplica filtros/idioma alterados durante o giro anterior
    if (!w.topics.length) { showToast(t('toastNoTopics')); return; }
    w.spinning = true;
    w.selected = null;
    w.token += 1;
    const token = w.token;
    el.spinBtn.disabled = true;
    el.spinLabel.textContent = t('spinning');
    el.wheelResult.innerHTML = '';
    el.wheelResult.classList.remove('is-new');
    const n = w.topics.length;
    const seg = 360 / n;
    const index = Math.floor(Math.random() * n);
    const current = w.rotation;
    const targetMod = ((-(index * seg + seg / 2)) % 360 + 360) % 360;
    const delta = (targetMod - (current % 360) + 360) % 360;
    const final = current + 360 * 6 + delta;
    const duration = prefersReducedMotion() ? 0 : 4400;
    el.wheel.style.transition = duration ? 'transform ' + duration + 'ms cubic-bezier(.12,.8,.12,1)' : 'none';
    el.wheel.style.transform = 'rotate(' + final + 'deg)';
    w.rotation = final;
    window.setTimeout(() => { if (token === w.token) finishSpin(index); }, duration + 90);
  }

  function finishSpin(index) {
    const w = state.wheel;
    w.spinning = false;
    const tp = w.topics[index];
    w.selected = tp ? tp.id : null;
    w.rotation = ((w.rotation % 360) + 360) % 360;
    el.wheel.style.transition = 'none';
    el.wheel.style.transform = 'rotate(' + w.rotation + 'deg)';
    el.spinBtn.disabled = !w.topics.length;
    el.spinLabel.textContent = w.selected ? t('spinAgain') : t('spin');
    renderWheelResult(true);
    if (w.selected) addRecent([w.selected]);
  }

  /* ------------------------------------------------------------------------
     Cronômetro de oratória
     ------------------------------------------------------------------------ */
  const TIMER_R = 66;
  const TIMER_CIRC = 2 * Math.PI * TIMER_R;
  const TIMER_PRESETS = [60, 120, 180, 300];
  const timer = { total: 120, remaining: 120, running: false, done: false, endAt: 0, raf: 0 };
  let audioCtx = null;

  function formatTime(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  function renderTimerPresets() {
    el.timerPresets.innerHTML = TIMER_PRESETS.map(sec =>
      '<button type="button" class="preset" data-seconds="' + sec + '" aria-pressed="' + (timer.total === sec ? 'true' : 'false') + '">' +
      esc(fmt(t('timerMin'), { n: sec / 60 })) + '</button>'
    ).join('');
  }

  function stopTimerLoop() {
    if (timer.raf) {
      window.cancelAnimationFrame(timer.raf);
      timer.raf = 0;
    }
  }

  function renderTimer() {
    const ratio = timer.total > 0 ? Math.max(0, Math.min(1, timer.remaining / timer.total)) : 0;
    el.timerDisplay.textContent = formatTime(timer.remaining);
    el.timerCaption.textContent = timer.done ? t('timerDone') : t('timerCaption');
    el.timerProgress.style.strokeDasharray = String(TIMER_CIRC);
    el.timerProgress.style.strokeDashoffset = String(TIMER_CIRC * (1 - ratio));
    el.timerRing.classList.toggle('is-done', timer.done);
    const canResume = !timer.done && timer.remaining > 0 && timer.remaining < timer.total;
    el.timerToggleLabel.textContent = timer.running ? t('timerPause') : (canResume ? t('timerResume') : t('timerStart'));
    Array.prototype.forEach.call(el.timerPresets.children, btn => {
      btn.setAttribute('aria-pressed', Number(btn.dataset.seconds) === timer.total ? 'true' : 'false');
    });
  }

  function setTimerTotal(seconds) {
    stopTimerLoop();
    timer.total = seconds;
    timer.remaining = seconds;
    timer.running = false;
    timer.done = false;
    renderTimer();
  }

  function playBeep() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx = audioCtx || new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const t0 = audioCtx.currentTime;
      [0, 0.28, 0.56].forEach((offset, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = i === 2 ? 1046 : 784;
        gain.gain.setValueAtTime(0.0001, t0 + offset);
        gain.gain.exponentialRampToValueAtTime(0.22, t0 + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + 0.22);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(t0 + offset);
        osc.stop(t0 + offset + 0.24);
      });
    } catch (err) { /* áudio indisponível: o aviso visual continua */ }
  }

  function finishTimer() {
    stopTimerLoop();
    timer.remaining = 0;
    timer.running = false;
    timer.done = true;
    renderTimer();
    playBeep();
    showToast(t('timerDoneToast'));
  }

  function timerLoop() {
    if (!timer.running) return;
    const left = (timer.endAt - performance.now()) / 1000;
    if (left <= 0) {
      finishTimer();
      return;
    }
    timer.remaining = left;
    renderTimer();
    timer.raf = window.requestAnimationFrame(timerLoop);
  }

  function startTimer() {
    if (timer.running) return;
    if (timer.done || timer.remaining <= 0) {
      timer.remaining = timer.total;
      timer.done = false;
    }
    timer.running = true;
    timer.endAt = performance.now() + timer.remaining * 1000;
    renderTimer();
    timer.raf = window.requestAnimationFrame(timerLoop);
  }

  function pauseTimer() {
    if (!timer.running) return;
    timer.remaining = Math.max(0, (timer.endAt - performance.now()) / 1000);
    timer.running = false;
    stopTimerLoop();
    renderTimer();
  }

  function toggleTimer() {
    if (timer.running) pauseTimer();
    else startTimer();
  }

  function renderTimerForLanguage() {
    renderTimerPresets();
    renderTimer();
  }

  /* ------------------------------------------------------------------------
     Eventos
     ------------------------------------------------------------------------ */
  function bindEvents() {
    el.genForm.addEventListener('submit', event => {
      event.preventDefault();
      handleGenerate();
    });

    el.modeChips.addEventListener('click', event => {
      const btn = event.target.closest('[data-mode]');
      if (!btn) return;
      const mode = btn.dataset.mode;
      if (mode === state.filters.mode) return;
      state.filters.mode = mode;
      onFiltersChanged();
    });

    el.depthSeg.addEventListener('click', event => {
      const btn = event.target.closest('[data-depth]');
      if (!btn) return;
      const depth = btn.dataset.depth;
      if (depth === state.filters.depth) return;
      state.filters.depth = depth;
      onFiltersChanged();
    });

    el.categoryToggle.addEventListener('click', () => openCategoryPanel());
    el.categoryAll.addEventListener('click', () => {
      state.filters.categories = [];
      onCategoriesChanged();
      openCategoryPanel(false);
      el.categoryToggle.focus();
    });
    el.categoryList.addEventListener('change', () => {
      state.filters.categories = sanitizeCategories(readCategoryChecks());
      onCategoriesChanged();
    });
    el.categoryMulti.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !el.categoryPanel.hidden) {
        event.stopPropagation();
        openCategoryPanel(false);
        el.categoryToggle.focus();
      }
    });

    el.countMinus.addEventListener('click', () => {
      if (state.filters.count <= 1) return;
      state.filters.count -= 1;
      persistFilters();
      renderCount();
      renderGenerateLabel();
    });

    el.countPlus.addEventListener('click', () => {
      if (state.filters.count >= 10) return;
      state.filters.count += 1;
      persistFilters();
      renderCount();
      renderGenerateLabel();
    });

    el.copyAll.addEventListener('click', copyAllResults);
    el.clearResults.addEventListener('click', clearResults);

    el.spinBtn.addEventListener('click', spinWheel);

    el.timerToggle.addEventListener('click', toggleTimer);
    el.timerReset.addEventListener('click', () => setTimerTotal(timer.total));
    el.timerPresets.addEventListener('click', event => {
      const btn = event.target.closest('[data-seconds]');
      if (!btn) return;
      const seconds = Number(btn.dataset.seconds);
      if (!Number.isFinite(seconds) || seconds === timer.total) return;
      setTimerTotal(seconds);
    });

    el.themeToggle.addEventListener('click', toggleTheme);
    el.langBtns.forEach(btn => btn.addEventListener('click', () => setLanguage(btn.dataset.lang)));

    el.openLibBtn.addEventListener('click', () => openLibrary());
    el.closeLibBtn.addEventListener('click', closeLibrary);
    el.overlay.addEventListener('click', closeLibrary);
    el.drawerTabs.forEach(btn => btn.addEventListener('click', () => setDrawerTab(btn.dataset.tab)));
    el.drawer.addEventListener('keydown', trapFocus);

    document.addEventListener('click', event => {
      if (!el.categoryPanel.hidden && !el.categoryMulti.contains(event.target)) openCategoryPanel(false);
      const btn = event.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;
      if (action === 'swap') {
        swapTopic(Number(btn.dataset.index));
        return;
      }
      if (!id || !TOPIC_BY_ID.has(id)) return;
      if (action === 'save') toggleSave(id);
      else if (action === 'copy') copyTopic(id);
      else if (action === 'share') shareTopic(id);
      else if (action === 'remove') removeSaved(id);
    });

    document.addEventListener('keydown', event => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape' && el.drawer.classList.contains('open')) {
        closeLibrary();
        return;
      }
      if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
        const target = event.target;
        if (target && target.closest && target.closest('button, a, input, select, textarea, summary, [contenteditable="true"], [role="tab"]')) return;
        if (el.drawer.classList.contains('open')) return;
        event.preventDefault();
        handleGenerate();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Inicialização
     ------------------------------------------------------------------------ */
  function init() {
    applyTheme();
    applyLanguage();
    bindEvents();
    try { window.localStorage.removeItem('ta_drawn_v1'); } catch (err) { /* ignora */ }
    if (el.year) el.year.textContent = String(new Date().getFullYear());
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
