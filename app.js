/* ==========================================================================
   DUO SPACE — Dynamic Template Gallery, Admin Dashboard, Y2K Love Page & Publish
   ========================================================================== */

const LEGACY_STORAGE_KEY = 'duo_space_config_v1';
const TOKENS_KEY = 'duo_space_edit_tokens_v1';
const CURRENT_ID_KEY = 'duo_space_current_project_id';
const DB_NAME = 'duo_space_db';
const DB_STORE = 'projects';

const DEFAULT_CONFIG = {
  theme: 'y2k',
  customTemplateId: '',
  customHtml: '',
  profile: {
    photoSingle: 'https://i.pinimg.com/736x/d4/a5/81/d4a5813cb0aecaacb0b4931e96b489b8.jpg',
    photoP2: 'https://i.pinimg.com/736x/d4/a5/81/d4a5813cb0aecaacb0b4931e96b489b8.jpg',
    photoP3: 'https://i.pinimg.com/736x/82/69/8b/82698bb683126bf5a24961dff06e60ad.jpg',
    photoP4: 'https://i.pinimg.com/736x/6b/3d/a5/6b3da5de747be85fa60ed8ec0b898277.jpg',
    p2Name: 'FAVORITE',
    dateLabel: 'FOR MY FAV HUMAN',
    startDate: '2024-12-28',
    tagline:
      'One of the 10 things I love about today is having you here in my life. Thank you for making every single moment brighter.',
  },
  note: {
    title: 'A LITTLE NOTE FOR YOU',
    body:
      'No matter how busy or loud the world gets, I hope you always remember how deeply you are loved, appreciated, and adored. Thank you for being my favorite person in every universe.',
  },
  music: {
    song: 'OUR FAVORITE SONG.MP3',
    artist: 'Side A • Forever Repeat',
    audioUrl: '',
  },
  qa: {
    title: '10 THINGS I LOVE ABOUT YOU',
    items: [
      { q: '#1', a: 'Your smile instantly makes my whole day better.' },
      { q: '#2', a: 'The way you laugh at the tiniest jokes.' },
      { q: '#3', a: 'How safe and calm I feel whenever I am with you.' },
      { q: '#4', a: 'Your kindness to everyone around you.' },
      { q: '#5', a: 'All the late-night talks we never want to end.' },
      { q: '#6', a: 'How you always know how to cheer me up.' },
      { q: '#7', a: 'Your cute little habits that I secretly adore.' },
      { q: '#8', a: 'The way you believe in me even when I doubt myself.' },
      { q: '#9', a: 'Every random adventure feels magical with you.' },
      { q: '#10', a: 'Simply because you are my favorite person ever.' },
    ],
  },
  moods: [
    { key: 'hug', label: 'Need a hug', reply: 'Sending you the tightest, warmest virtual hug right now. You are always safe with me.' },
    { key: 'matcha', label: 'Craving matcha', reply: 'Consider this your official sign: iced matcha date is officially on my treat list!' },
    { key: 'sleepy', label: 'Sleepyhead', reply: 'Get cozy, drink some water, and rest well tonight. Sweetest dreams, my favorite person.' },
    { key: 'miss', label: 'Miss u already', reply: 'I miss you even more! Counting down the moments until I get to see your smile again.' },
  ],
  bucket: [
    'Go cafe hopping',
    'Watch sunset together',
    'Matching keychains IRL',
    'Late night drive',
  ],
  coupons: [
    { title: 'Free Iced Matcha Date', code: 'CODE: MATCHA-FOR-2' },
    { title: '1x Movie Night Pick', code: 'CODE: COZY-CINEMA' },
    { title: 'Unlimited Tight Hugs', code: 'CODE: FOREVER-HUG' },
  ],
  quiz: [
    { q: 'What is our absolute favorite vibe for a date?', opts: ['Cozy cafe hopping & matching drinks', 'Running a marathon at 5 AM', 'Silent library stare-down'], answer: 0 },
    { q: 'What happens when both keychain halves snap together?', opts: ['Nothing at all', 'One complete sparkling heart', 'A loud alarm clock'], answer: 1 },
    { q: 'Who is my favorite person in the whole universe?', opts: ['You, obviously!', 'Still you!', '100% you!'], answer: -1 },
  ],
};

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function mergeWithDefaults(parsed) {
  return {
    ...deepClone(DEFAULT_CONFIG),
    ...parsed,
    profile: { ...DEFAULT_CONFIG.profile, ...(parsed.profile || {}) },
    note: { ...DEFAULT_CONFIG.note, ...(parsed.note || {}) },
    music: { ...DEFAULT_CONFIG.music, ...(parsed.music || {}) },
    qa: { ...DEFAULT_CONFIG.qa, ...(parsed.qa || {}) },
  };
}

// ==========================================================================
// INDEXEDDB MULTI-PROJECT STORE (Supports 100+ Archives)
// ==========================================================================
let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DB_STORE)) {
        db.createObjectStore(DB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function dbGetAllProjects() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readonly');
    const req = tx.objectStore(DB_STORE).getAll();
    req.onsuccess = () => {
      const list = req.result || [];
      list.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      resolve(list);
    };
    req.onerror = () => reject(req.error);
  });
}

async function dbPutProject(project) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).put(project);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function dbDeleteProject(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function makeProjectRecord(name, templateId = 'y2k', configOverride = null) {
  const cfg = configOverride ? mergeWithDefaults(configOverride) : deepClone(DEFAULT_CONFIG);
  cfg.customTemplateId = templateId === 'y2k' ? '' : templateId;
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : `p_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: name || cfg.profile.dateLabel || 'My Love Page',
    publishedSlug: '',
    updatedAt: new Date().toISOString(),
    config: cfg,
  };
}

let templates = [];
let projects = [];
let verifiedAdminPin = '';
let activeHomeCategory = 'all';
let currentProject = null;
let state = window.__DUO_CONFIG__ ? mergeWithDefaults(window.__DUO_CONFIG__) : deepClone(DEFAULT_CONFIG);
let siteSettings = window.__SITE_SETTINGS__ || {
  ownerHandle: '@bujajg',
  channelHandle: '@kurapzka',
  channelUrl: 'https://t.me/kurapzka',
  requireJoin: true,
};
let pendingCreateTpl = null;
let isPreviewMode = Boolean(window.__VIEW_ONLY__);
let isTemplatePreviewOnly = false;
let isInlineEditMode = false;
let activeSwapImg = null;

const JOINED_KEY = 'duo_space_joined_ch_v1';

const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderWatermarkPill() {
  const pill = $('duo-wm-pill');
  if (!pill) return;
  const onHome = !$('gallery-home').classList.contains('hidden');
  if (onHome || window.__NO_WM__) {
    pill.classList.add('hidden');
    return;
  }
  const owner = escapeHtml(siteSettings.ownerHandle || '@bujajg');
  const ownerClean = owner.replace(/^@/, '');
  const ch = escapeHtml(siteSettings.channelHandle || '');
  const chUrl = escapeHtml(siteSettings.channelUrl || 'https://t.me/bujajg');

  pill.innerHTML = `
    <a href="https://bujajg.my.id/" target="_blank" rel="noopener noreferrer" style="color:#1a1a1a;text-decoration:none;">Buat web skrg: <span class="wm-owner">bujajg.my.id</span></a>
    <span>•</span>
    <span>by <a href="https://t.me/${ownerClean}" target="_blank" rel="noopener noreferrer" class="wm-owner">${owner}</a></span>
    ${ch ? `<span>•</span><a href="${chUrl}" target="_blank" rel="noopener noreferrer" class="wm-ch">${ch}</a>` : ''}
  `;
  pill.classList.remove('hidden');
}

function getEditableRootDoc() {
  if (state.customHtml) {
    return $('custom-template-frame')?.contentDocument || null;
  }
  return document;
}

function stripInlineEditAttrs(root) {
  if (!root) return;
  root.querySelectorAll('[data-inline-editable]').forEach((el) => {
    el.removeAttribute('contenteditable');
    el.removeAttribute('data-inline-editable');
    el.style.outline = '';
    el.style.outlineOffset = '';
  });
  root.querySelectorAll('img[data-inline-img], image[data-inline-img]').forEach((img) => {
    img.removeAttribute('data-inline-img');
    img.style.outline = '';
    img.style.cursor = '';
  });
}

function applyInlineEditMode(enabled) {
  isInlineEditMode = enabled;
  const btn = $('toggle-inline-edit-btn');
  if (btn) {
    btn.textContent = enabled ? 'Edit Langsung: ON' : 'Edit Langsung';
    btn.style.background = enabled ? '#ff3e9d' : '';
    btn.style.color = enabled ? '#ffffff' : '';
  }

  const doc = getEditableRootDoc();
  if (!doc) return;
  const container = state.customHtml ? doc.body : $('y2k-view');
  if (!container) return;

  if (!enabled) {
    stripInlineEditAttrs(container);
    if (state.customHtml && doc.documentElement) {
      state.customHtml = '<!DOCTYPE html>\n' + doc.documentElement.outerHTML;
      saveConfig();
    }
    return;
  }

  const textTags = new Set(['H1', 'H2', 'H3', 'H4', 'P', 'SPAN', 'A', 'BUTTON', 'SMALL', 'STRONG', 'DIV', 'LABEL', 'FOOTER']);
  container.querySelectorAll('*').forEach((el) => {
    const tagLower = el.tagName.toLowerCase();
    if (tagLower === 'image') {
      el.setAttribute('data-inline-img', '1');
      el.style.outline = '2.5px dashed #ff3e9d';
      el.style.cursor = 'pointer';
      if (!el.dataset.inlineImgBound) {
        el.dataset.inlineImgBound = '1';
        el.addEventListener('click', (e) => {
          if (!isInlineEditMode) return;
          e.preventDefault();
          e.stopPropagation();
          activeSwapImg = el;
          const curHref = el.getAttribute('href') || '';
          $('inp-swap-url').value = curHref.startsWith('data:') ? '' : curHref;
          $('img-swap-modal').classList.remove('hidden');
        });
      }
      return;
    }
    if (el.closest('svg') || el.tagName === 'SVG' || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
    if (el.tagName === 'IMG') {
      el.setAttribute('data-inline-img', '1');
      el.style.outline = '2.5px dashed #ff3e9d';
      el.style.cursor = 'pointer';
      if (!el.dataset.inlineImgBound) {
        el.dataset.inlineImgBound = '1';
        el.addEventListener('click', (e) => {
          if (!isInlineEditMode) return;
          e.preventDefault();
          e.stopPropagation();
          activeSwapImg = el;
          $('inp-swap-url').value = el.src.startsWith('data:') ? '' : el.src;
          $('img-swap-modal').classList.remove('hidden');
        });
      }
      return;
    }

    if (!textTags.has(el.tagName)) return;
    const hasDirectText = Array.from(el.childNodes).some(
      (n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim().length > 0
    );
    if (!hasDirectText) return;

    el.setAttribute('contenteditable', 'true');
    el.setAttribute('data-inline-editable', '1');
    el.style.outline = '1.5px dashed rgba(255, 62, 157, 0.7)';
    el.style.outlineOffset = '2px';

    if (!el.dataset.inlineTextBound) {
      el.dataset.inlineTextBound = '1';
      el.addEventListener('click', (e) => {
        if (!isInlineEditMode) return;
        if (el.tagName === 'A' || el.tagName === 'BUTTON' || el.closest('a, button')) {
          e.preventDefault();
        }
      });
      el.addEventListener('input', () => {
        if (state.customHtml && doc.documentElement) {
          clearTimeout(saveTimer);
          saveTimer = setTimeout(() => {
            const clone = doc.documentElement.cloneNode(true);
            stripInlineEditAttrs(clone);
            state.customHtml = '<!DOCTYPE html>\n' + clone.outerHTML;
            saveConfig();
          }, 300);
        }
      });
    }
  });
}

function showHomeGallery() {
  if (isInlineEditMode) applyInlineEditMode(false);
  $('gallery-home').classList.remove('hidden');
  $('y2k-view').classList.add('hidden');
  $('custom-template-frame').classList.add('hidden');
  $('floating-toolbar').classList.add('hidden');
  $('exit-preview-btn').classList.add('hidden');
  $('editor-drawer').classList.remove('is-open');
  renderWatermarkPill();
}

function showArchiveCanvas() {
  $('gallery-home').classList.add('hidden');
  renderView();
}

async function fetchTemplates() {
  try {
    const res = await fetch('/api/templates', { cache: 'no-store' });
    const data = await res.json();
    templates = data.templates || [];
  } catch {
    templates = [
      {
        id: 'y2k',
        name: 'Y2K Love Page',
        description: 'Pink Nokia phone (Photo & Chat), 10 Flip Cards, Spinning CD, Love Meter & Guestbook.',
        isBuiltin: true,
        coverImage: '',
      },
    ];
  }
  renderHomeTemplates();
  renderAdminTemplatesList();
  renderAdminCategoriesManager();
}

async function fetchSiteSettings() {
  try {
    const res = await fetch('/api/settings', { cache: 'no-store' });
    const data = await res.json();
    if (data.settings) siteSettings = data.settings;
  } catch {}
  renderHomeCategoryPills();
  renderHomeTemplates();
  renderAdminCategoriesManager();
  if ($('inp-set-owner')) $('inp-set-owner').value = siteSettings.ownerHandle || '@bujajg';
  if ($('inp-set-channel')) $('inp-set-channel').value = siteSettings.channelHandle || '';
  if ($('inp-set-url')) $('inp-set-url').value = siteSettings.channelUrl || '';
  if ($('inp-set-reqjoin')) $('inp-set-reqjoin').checked = Boolean(siteSettings.requireJoin);
  if ($('bot-token-status')) {
    $('bot-token-status').textContent = siteSettings.hasBotToken ? 'Sudah aktif ✓' : 'Belum diset';
    $('bot-token-status').style.color = siteSettings.hasBotToken ? '#15803d' : '#71717a';
  }
  const chLink = $('home-channel-info-link');
  if (chLink) {
    chLink.textContent = siteSettings.channelHandle || '@kurapzka';
    chLink.href = siteSettings.channelUrl || 'https://t.me/bujajg';
  }
  const reqLink = $('home-req-owner-link');
  if (reqLink) {
    const ow = siteSettings.ownerHandle || '@bujajg';
    reqLink.textContent = ow;
    reqLink.href = `https://t.me/${ow.replace(/^@/, '')}`;
  }
  if ($('inp-set-donatetext')) $('inp-set-donatetext').value = siteSettings.donateText || '';
  if ($('inp-set-qris')) $('inp-set-qris').value = siteSettings.qrisImage || '';
  const qPrev = $('qris-set-preview');
  if (qPrev) {
    if (siteSettings.qrisImage) {
      qPrev.src = siteSettings.qrisImage;
      qPrev.classList.remove('hidden');
    } else {
      qPrev.src = '';
      qPrev.classList.add('hidden');
    }
  }
}

async function initStore() {
  renderWatermarkPill();

  if (window.__VIEW_ONLY__) {
    showArchiveCanvas();
    return;
  }

  if (window.__ADMIN_PAGE__) {
    $('gallery-home')?.classList.add('hidden');
    $('y2k-view')?.classList.add('hidden');
    $('custom-template-frame')?.classList.add('hidden');
    $('floating-toolbar')?.classList.add('hidden');
    $('duo-wm-pill')?.classList.add('hidden');
    const adminModal = $('admin-modal');
    if (adminModal) {
      adminModal.classList.add('admin-fullpage');
      adminModal.classList.remove('hidden');
    }
    const closeBtn = $('close-admin-btn');
    if (closeBtn) {
      closeBtn.textContent = '← Galeri';
      closeBtn.style.cssText = 'width:auto;height:auto;padding:6px 14px;border-radius:999px;font-size:12px;font-weight:700;';
    }
    window.__renderAdminTurnstile?.();
    await Promise.all([fetchTemplates(), fetchSiteSettings()]);
    return;
  }

  projects = await dbGetAllProjects();
  updateProjectBadges();
  await Promise.all([fetchTemplates(), fetchSiteSettings()]);
  showHomeGallery();

  const urlParams = new URLSearchParams(window.location.search);
  const editSlugParam = (urlParams.get('edit') || '').trim().toLowerCase();
  if (editSlugParam) {
    const editTokenParam = urlParams.get('token') || getEditTokens()[editSlugParam] || '';
    try {
      const res = await fetch(`/api/pages/${encodeURIComponent(editSlugParam)}/load`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ editToken: editTokenParam }),
      });
      const data = await res.json();
      if (res.ok && data.config) {
        if (data.editToken) saveEditToken(data.slug, data.editToken);
        let proj = projects.find((p) => p.publishedSlug === data.slug);
        if (!proj) {
          const tplId = data.config.customTemplateId || data.config.theme || 'y2k';
          proj = makeProjectRecord(data.slug, tplId, data.config);
          proj.publishedSlug = data.slug;
          projects.unshift(proj);
        } else {
          proj.config = mergeWithDefaults(data.config);
        }
        await dbPutProject(proj);
        currentProject = proj;
        localStorage.setItem(CURRENT_ID_KEY, proj.id);
        state = mergeWithDefaults(proj.config);
        isTemplatePreviewOnly = false;
        isPreviewMode = false;
        loadedFrameSignature = '';
        updateProjectBadges();
        showArchiveCanvas();
        syncEditorInputs();
        $('editor-drawer').classList.add('is-open');
        $('editor-drawer').setAttribute('aria-hidden', 'false');
        window.history.replaceState({}, '', '/');
      }
    } catch {}
  }
}

function updateProjectBadges() {
  if ($('projects-count-badge')) $('projects-count-badge').textContent = projects.length;
  if ($('projects-total-text')) $('projects-total-text').textContent = projects.length;
  if ($('home-archives-count')) $('home-archives-count').textContent = projects.length;
}

let saveTimer = null;
function saveConfig() {
  if (window.__VIEW_ONLY__ || isTemplatePreviewOnly || !currentProject) return;
  currentProject.config = deepClone(state);
  currentProject.name = `${state.profile.dateLabel || 'Love Page'} (${state.profile.p2Name || 'Fav'})`;
  currentProject.updatedAt = new Date().toISOString();

  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    dbPutProject(currentProject).catch((err) => console.warn('IndexedDB save failed:', err));
  }, 150);
}

function getEditTokens() {
  try {
    return JSON.parse(localStorage.getItem(TOKENS_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveEditToken(slug, token) {
  if (state.customHtml) {
    const frameDoc = $('custom-template-frame')?.contentDocument;
    if (frameDoc?.documentElement) {
      const clone = frameDoc.documentElement.cloneNode(true);
      stripInlineEditAttrs(clone);
      state.customHtml = '<!DOCTYPE html>\n' + clone.outerHTML;
    }
  }

  const tokens = getEditTokens();
  tokens[slug] = token;
  localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens));
}

// ==========================================================================
// HOME TEMPLATE GALLERY & ADMIN DASHBOARD
// ==========================================================================
function getGalleryCategories() {
  const base = Array.isArray(siteSettings.galleryCategories) && siteSettings.galleryCategories.length
    ? [...siteSettings.galleryCategories]
    : ['Bucin', 'Birthday', 'Price List', 'RNK'];
  templates.forEach((t) => {
    if (t.category && !base.includes(t.category)) base.push(t.category);
  });
  return base;
}

function renderHomeCategoryPills() {
  const wrap = $('home-category-pills');
  if (!wrap) return;
  const cats = getGalleryCategories();
  wrap.innerHTML = '';

  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = `mini-btn ${activeHomeCategory === 'all' ? 'primary' : ''}`;
  allBtn.style.cssText = 'padding:7px 14px;font-size:12px;font-weight:700;border-width:1.5px;border-color:#1a1a1a;';
  allBtn.textContent = `Semua (${templates.length})`;
  allBtn.addEventListener('click', () => {
    activeHomeCategory = 'all';
    renderHomeCategoryPills();
    renderHomeTemplates();
  });
  wrap.appendChild(allBtn);

  cats.forEach((cat) => {
    const count = templates.filter((t) => (t.category || 'Bucin') === cat).length;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `mini-btn ${activeHomeCategory === cat ? 'primary' : ''}`;
    btn.style.cssText = 'padding:7px 14px;font-size:12px;font-weight:700;border-width:1.5px;border-color:#1a1a1a;';
    btn.textContent = `${cat} (${count})`;
    btn.addEventListener('click', () => {
      activeHomeCategory = cat;
      renderHomeCategoryPills();
      renderHomeTemplates();
    });
    wrap.appendChild(btn);
  });
}

function renderAdminCategoriesManager() {
  const listEl = $('admin-gallery-cats-list');
  const selEl = $('inp-tpl-category');
  const cats = Array.isArray(siteSettings.galleryCategories) && siteSettings.galleryCategories.length
    ? siteSettings.galleryCategories
    : ['Bucin', 'Birthday', 'Price List', 'RNK'];

  if (selEl) {
    const prev = selEl.value;
    selEl.innerHTML = '';
    cats.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      selEl.appendChild(opt);
    });
    if (prev && cats.includes(prev)) selEl.value = prev;
  }

  if (!listEl) return;
  listEl.innerHTML = '';
  cats.forEach((c) => {
    const pill = document.createElement('span');
    pill.style.cssText = 'display:inline-flex;align-items:center;gap:6px;background:#f4f4f5;border:1.5px solid #1a1a1a;border-radius:999px;padding:3px 10px;font-size:11.5px;font-weight:700;';
    pill.innerHTML = `<span>${escapeHtml(c)}</span><button type="button" style="border:none;background:none;color:#b91c1c;font-weight:800;cursor:pointer;padding:0;" title="Hapus kategori">✕</button>`;
    pill.querySelector('button').addEventListener('click', async () => {
      const nextCats = cats.filter((x) => x !== c);
      if (!nextCats.length) return;
      const pin = verifiedAdminPin || $('inp-admin-pin').value.trim();
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin, galleryCategories: nextCats }),
      });
      if (res.ok) {
        const d = await res.json();
        siteSettings = d.settings;
        renderAdminCategoriesManager();
        renderAdminTemplatesList();
        renderHomeCategoryPills();
      }
    });
    listEl.appendChild(pill);
  });
}

function renderHomeTemplates() {
  const grid = $('home-templates-grid');
  if (!grid) return;
  renderHomeCategoryPills();
  grid.innerHTML = '';

  const filtered = activeHomeCategory === 'all'
    ? templates
    : templates.filter((t) => (t.category || 'Bucin') === activeHomeCategory);

  if (!filtered.length) {
    grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:#52525b;font-size:13px;padding:24px 0;">Belum ada template di kategori ini.</p>';
    return;
  }

  filtered.forEach((tpl) => {
    const card = document.createElement('article');
    card.className = 'tpl-square-card';

    let coverHtml = '';
    if (tpl.coverImage) {
      coverHtml = `<div class="tpl-square-box"><img src="${escapeHtml(tpl.coverImage)}" alt="${escapeHtml(tpl.name)}" class="tpl-cover-img" /></div>`;
    } else if (tpl.id === 'y2k') {
      coverHtml = `
        <div class="tpl-square-box box-y2k">
          <div class="mini-y2k-bar">
            <span>FOR MY FAV HUMAN</span><span>10 THINGS</span><span>LOVE 100%</span>
          </div>
          <div class="mini-y2k-body">
            <div class="mini-y2k-phone">
              <div class="mini-y2k-screen">NOKIA ♥</div>
              <div class="mini-y2k-keypad"></div>
            </div>
            <div class="mini-y2k-wins">
              <div class="mini-y2k-win lime">10 things I Love</div>
              <div class="mini-y2k-win">♪ TRACK 01</div>
              <div class="mini-y2k-win dark">730 DAYS</div>
            </div>
          </div>
        </div>
      `;
    } else if (tpl.id === 'keychain') {
      coverHtml = `
        <div class="tpl-square-box box-keychain">
          <div class="mini-kc-card">
            <div class="mini-kc-hearts">
              <div class="mini-kc-half"></div>
              <div class="mini-kc-half right"></div>
            </div>
            <div class="mini-kc-pill">SNAP TOGETHER ♥</div>
          </div>
        </div>
      `;
    } else if (tpl.id === 'zine') {
      coverHtml = `
        <div class="tpl-square-box box-zine">
          <div class="mini-zn-side">
            <div class="mini-zn-pic"></div>
            <div class="mini-zn-lines"></div>
          </div>
          <div class="mini-zn-main">
            <div class="mini-zn-banner">SOMETHING about you!</div>
            <div class="mini-zn-chat"><span></span><span></span></div>
          </div>
        </div>
      `;
    } else if (tpl.id === 'mine') {
      coverHtml = `
        <div class="tpl-square-box box-mine">
          <div class="mini-mn-house">
            <div class="mini-mn-roof">Will You Be Mine?</div>
            <div class="mini-mn-body">
              <div class="mini-mn-photo"></div>
              <div class="mini-mn-btn">YES, I WILL! ♥</div>
            </div>
          </div>
        </div>
      `;
    } else {
      const previewSrc = tpl.staticFile
        ? tpl.staticFile
        : `/api/templates/${encodeURIComponent(tpl.id)}/html`;
      coverHtml = `
        <div class="tpl-square-box" style="position:relative;overflow:hidden;background:#fff5fa;">
          <iframe src="${escapeHtml(previewSrc)}" loading="lazy" tabindex="-1" title="${escapeHtml(tpl.name)}" style="position:absolute;top:0;left:0;width:300%;height:300%;transform:scale(0.333333);transform-origin:0 0;border:0;pointer-events:none;"></iframe>
        </div>
      `;
    }

    card.innerHTML = `
      ${coverHtml}
      <div class="tpl-square-info">
        <div class="tpl-title-row">
          <h3>${escapeHtml(tpl.name)}</h3>
          ${tpl.isBuiltin ? '<span class="tpl-tag">Featured</span>' : ''}
        </div>
        <p>${escapeHtml(tpl.description || '')}</p>
        <div class="tpl-square-actions">
          <button type="button" class="btn-secondary btn-tpl-preview">Preview</button>
          <button type="button" class="btn-primary btn-tpl-create">Create</button>
        </div>
      </div>
    `;

    card.querySelector('.btn-tpl-preview').addEventListener('click', async () => {
      isTemplatePreviewOnly = true;
      isPreviewMode = true;
      if (tpl.staticFile) {
        const res = await fetch(tpl.staticFile);
        const html = await res.text();
        state = deepClone(DEFAULT_CONFIG);
        state.customTemplateId = tpl.id;
        state.customHtml = html;
        showArchiveCanvas();
      } else if (tpl.isBuiltin) {
        state = deepClone(DEFAULT_CONFIG);
        showArchiveCanvas();
      } else {
        const res = await fetch(`/api/templates/${tpl.id}`);
        const full = await res.json();
        state = deepClone(DEFAULT_CONFIG);
        state.customTemplateId = tpl.id;
        state.customHtml = full.html || '';
        showArchiveCanvas();
      }
    });

    async function proceedCreateTemplate(tplObj) {
      fetch('/api/track-create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId: tplObj.id, templateName: tplObj.name }),
      }).catch(() => {});

      let customHtml = '';
      if (tplObj.staticFile) {
        const res = await fetch(tplObj.staticFile);
        customHtml = await res.text();
      } else if (!tplObj.isBuiltin) {
        const res = await fetch(`/api/templates/${tplObj.id}`);
        const full = await res.json();
        customHtml = full.html || '';
      }
      const newProj = makeProjectRecord(`${tplObj.name} #${projects.length + 1}`, tplObj.id);
      newProj.config.customHtml = customHtml;
      await dbPutProject(newProj);
      projects.unshift(newProj);
      currentProject = newProj;
      localStorage.setItem(CURRENT_ID_KEY, newProj.id);
      state = mergeWithDefaults(newProj.config);
      isTemplatePreviewOnly = false;
      isPreviewMode = false;
      updateProjectBadges();
      showArchiveCanvas();
      syncEditorInputs();
      $('editor-drawer').classList.add('is-open');
      $('editor-drawer').setAttribute('aria-hidden', 'false');
    }

    card.querySelector('.btn-tpl-create').addEventListener('click', async () => {
      await proceedCreateTemplate(tpl);
    });

    grid.appendChild(card);
  });
}

function renderAdminTemplatesList() {
  const listEl = $('admin-templates-list');
  if (!listEl) return;
  listEl.innerHTML = '';

  templates.forEach((tpl) => {
    const row = document.createElement('div');
    row.className = 'project-row';
    row.style.flexDirection = 'column';
    row.style.alignItems = 'stretch';
    row.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
        <div class="project-meta">
          <p class="project-title">${escapeHtml(tpl.name)} ${tpl.isBuiltin ? '(Built-in)' : ''} <span style="font-size:10px;background:#FDF0B2;border:1px solid #1a1a1a;padding:1px 7px;border-radius:999px;margin-left:4px;">${escapeHtml(tpl.category || 'Bucin')}</span></p>
          <div class="project-sub">${escapeHtml(tpl.description || '')}</div>
        </div>
        <div class="project-actions">
          <select class="sel-edit-cat" style="padding:4px 8px;border:1px solid #d4d4d8;border-radius:999px;font-size:11px;background:#fff;font-weight:600;"></select>
          <button type="button" class="mini-btn act-edit-cover">Edit Cover</button>
          <button type="button" class="mini-btn danger act-del-tpl">Delete</button>
        </div>
      </div>
      <div class="edit-cover-box hidden" style="margin-top:10px;padding-top:10px;border-top:1px dashed #e4e4e7;">
        <input type="text" class="inp-edit-cover" value="${escapeHtml(tpl.coverImage || '')}" placeholder="Paste URL gambar atau drag/Ctrl+V di kotak bawah..." style="width:100%;padding:7px 10px;border:1.5px solid #1a1a1a;border-radius:8px;font-size:12px;" />
        <div class="drop-edit-cover" tabindex="0" style="margin-top:6px;border:2px dashed #d4d4d8;border-radius:10px;padding:10px;text-align:center;background:#fafafa;cursor:pointer;font-size:11.5px;color:#52525b;">
          Tarik &amp; lepas gambar, klik pilih file, atau <strong>Ctrl+V</strong> di sini
          <img class="prev-edit-cover ${tpl.coverImage ? '' : 'hidden'}" src="${escapeHtml(tpl.coverImage || '')}" alt="Cover" style="margin:6px auto 0;max-height:90px;border-radius:6px;border:1px solid #1a1a1a;object-fit:cover;" />
        </div>
        <input type="file" class="file-edit-cover hidden" accept="image/*" />
        <div style="display:flex;align-items:center;gap:6px;margin-top:8px;">
          <button type="button" class="mini-btn primary act-save-cover">Simpan Cover</button>
          <button type="button" class="mini-btn act-cancel-cover">Batal</button>
          <span class="cover-row-msg" style="font-size:11px;font-weight:600;"></span>
        </div>
      </div>
    `;

    const selCat = row.querySelector('.sel-edit-cat');
    if (selCat) {
      const cats = getGalleryCategories();
      cats.forEach((c) => {
        const o = document.createElement('option');
        o.value = c;
        o.textContent = c;
        if ((tpl.category || 'Bucin') === c) o.selected = true;
        selCat.appendChild(o);
      });
      selCat.addEventListener('change', async () => {
        const pin = verifiedAdminPin || $('inp-admin-pin').value.trim();
        const res = await fetch(`/api/templates/${encodeURIComponent(tpl.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin, category: selCat.value }),
        });
        if (res.ok) await fetchTemplates();
      });
    }

    const editBox = row.querySelector('.edit-cover-box');
    const inpCover = row.querySelector('.inp-edit-cover');
    const dropBox = row.querySelector('.drop-edit-cover');
    const prevImg = row.querySelector('.prev-edit-cover');
    const fileInp = row.querySelector('.file-edit-cover');

    function updateRowCover(val) {
      inpCover.value = val || '';
      if (val) {
        prevImg.src = val;
        prevImg.classList.remove('hidden');
      } else {
        prevImg.src = '';
        prevImg.classList.add('hidden');
      }
    }

    row.querySelector('.act-edit-cover').addEventListener('click', () => {
      editBox.classList.toggle('hidden');
    });
    row.querySelector('.act-cancel-cover').addEventListener('click', () => {
      editBox.classList.add('hidden');
    });
    inpCover.addEventListener('input', () => updateRowCover(inpCover.value.trim()));
    dropBox.addEventListener('click', () => fileInp.click());
    fileInp.addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (f && f.type.startsWith('image/')) readFileAsDataUrl(f, updateRowCover);
    });
    dropBox.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropBox.style.borderColor = '#ff3e9d';
      dropBox.style.background = '#fff0f7';
    });
    dropBox.addEventListener('dragleave', () => {
      dropBox.style.borderColor = '#d4d4d8';
      dropBox.style.background = '#fafafa';
    });
    dropBox.addEventListener('drop', (e) => {
      e.preventDefault();
      dropBox.style.borderColor = '#d4d4d8';
      dropBox.style.background = '#fafafa';
      const f = e.dataTransfer?.files?.[0];
      if (f && f.type.startsWith('image/')) readFileAsDataUrl(f, updateRowCover);
    });
    editBox.addEventListener('paste', (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          e.preventDefault();
          readFileAsDataUrl(item.getAsFile(), updateRowCover);
          break;
        }
      }
    });

    const saveBtn = row.querySelector('.act-save-cover');
    const rowMsg = row.querySelector('.cover-row-msg');
    saveBtn.addEventListener('click', async () => {
      const pin = verifiedAdminPin || $('inp-admin-pin').value.trim();
      const statusEl = $('admin-status-msg');
      saveBtn.disabled = true;
      saveBtn.textContent = 'Menyimpan...';
      if (rowMsg) rowMsg.textContent = '';
      try {
        const res = await fetch(`/api/templates/${encodeURIComponent(tpl.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin, coverImage: inpCover.value.trim() }),
        });
        const data = await res.json();
        if (!res.ok) {
          if (rowMsg) {
            rowMsg.textContent = data.error || 'Gagal update cover.';
            rowMsg.style.color = '#b91c1c';
          }
          if (statusEl) {
            statusEl.textContent = data.error || 'Gagal update cover.';
            statusEl.className = 'slug-status is-err';
          }
          return;
        }
        if (statusEl) {
          statusEl.textContent = `Cover "${tpl.name}" berhasil diperbarui!`;
          statusEl.className = 'slug-status is-ok';
        }
        await fetchTemplates();
      } catch {
        if (rowMsg) {
          rowMsg.textContent = 'Gagal menghubungi server.';
          rowMsg.style.color = '#b91c1c';
        }
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Simpan Cover';
      }
    });

    row.querySelector('.act-del-tpl').addEventListener('click', async () => {
      const pin = $('inp-admin-pin').value.trim();
      const statusEl = $('admin-status-msg');
      if (!confirm(`Delete template "${tpl.name}"?`)) return;

      const res = await fetch(`/api/templates/${tpl.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (!res.ok) {
        statusEl.textContent = data.error || 'Failed to delete template.';
        statusEl.className = 'slug-status is-err';
        return;
      }
      statusEl.textContent = `Deleted "${tpl.name}".`;
      statusEl.className = 'slug-status is-ok';
      await fetchTemplates();
    });

    listEl.appendChild(row);
  });
}

// ==========================================================================
// RENDER Y2K VIEW OR CUSTOM TEMPLATE
// ==========================================================================
function computeDaysTogether() {
  const start = new Date(state.profile.startDate || '2024-12-28');
  const now = new Date();
  if (isNaN(start.getTime())) return 730;
  return Math.max(0, Math.floor((now - start) / (1000 * 60 * 60 * 24)));
}

function renderY2KView() {
  const totalDays = computeDaysTogether();
  $('y2k-brand-text').textContent = state.profile.dateLabel || 'FOR MY FAV HUMAN';
  $('y2k-dear-badge').textContent = `DEAR MY ${(state.profile.p2Name || 'FAVORITE').toUpperCase()}`;
  $('y2k-tagline').textContent = state.profile.tagline || DEFAULT_CONFIG.profile.tagline;
  $('nokiaPhoto').src = state.profile.photoSingle || DEFAULT_CONFIG.profile.photoSingle;

  $('y2k-song-title').textContent = state.music.song || 'OUR FAVORITE SONG.MP3';
  $('y2k-song-artist').textContent = state.music.artist || 'Side A • Forever Repeat';

  const audioEl = $('y2k-audio');
  if (state.music.audioUrl && state.music.audioUrl.trim()) {
    if (audioEl.src !== state.music.audioUrl.trim()) {
      audioEl.src = state.music.audioUrl.trim();
    }
  } else {
    audioEl.pause();
  }

  $('y2k-days-total').textContent = totalDays;
  document.querySelectorAll('.y2k-days-inline').forEach((el) => {
    el.textContent = totalDays;
  });

  $('y2k-secret-title').textContent = state.note.title || 'A LITTLE NOTE FOR YOU';
  const noteParas = (state.note.body || '')
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
  $('y2k-secret-body').innerHTML = noteParas;

  $('y2k-things-heading').lastChild.textContent = ` ${state.qa.title || '10 THINGS I LOVE ABOUT YOU'}`;
  const grid = $('flipCardsGrid');
  grid.innerHTML = '';
  (state.qa.items || []).forEach((item, index) => {
    const card = document.createElement('div');
    card.className = 'flip-card';

    const inner = document.createElement('div');
    inner.className = 'flip-card-inner';

    const front = document.createElement('div');
    front.className = 'flip-front';
    front.innerHTML =
      '<svg class="w-6 h-6 mb-2" viewBox="0 0 12 12" fill="#ff3e9d" aria-hidden="true"><path d="M2 2h3v1h2V2h3v1h1v3h-1v1H9v1H8v1H7v1H5V9H4V8H3V7H2V6H1V3h1V2z"/></svg>' +
      `<span class="font-pixel text-sm font-bold text-[#1a1a1a]">#${index + 1}</span>` +
      '<span class="font-pixel text-[8px] text-[#666] mt-1">TAP TO OPEN</span>';

    const back = document.createElement('div');
    back.className = 'flip-back';
    const backText = document.createElement('p');
    backText.className = 'text-xs font-bold leading-snug text-[#1a1a1a]';
    backText.textContent = item.a || item.q || '';
    back.appendChild(backText);

    inner.appendChild(front);
    inner.appendChild(back);
    card.appendChild(inner);

    card.addEventListener('click', () => {
      playBeep(680 + index * 20);
      card.classList.toggle('flipped');
    });

    grid.appendChild(card);
  });
}

let loadedFrameSignature = '';

function applyBentoToCustomDoc(doc) {
  // Sync Mood Check-In buttons & replies
  const moodPills = doc.querySelectorAll('.mood-pill');
  const moodBox = doc.getElementById('moodReplyBox') || doc.getElementById('moodResponseText');
  moodPills.forEach((pill, i) => {
    const m = state.moods?.[i];
    if (!m) return;
    pill.textContent = m.label;
    if (!pill.dataset.customBound) {
      pill.dataset.customBound = '1';
      pill.addEventListener('click', () => {
        const latest = state.moods?.[i];
        if (moodBox && latest) moodBox.textContent = latest.reply;
      });
    }
  });

  // Sync Bucket List
  const bucketUl = doc.getElementById('bucketList');
  if (bucketUl && Array.isArray(state.bucket)) {
    bucketUl.innerHTML = '';
    state.bucket.forEach((txt) => {
      const li = doc.createElement('li');
      li.innerHTML = `<label class="flex items-center gap-3 bg-[#FFFBFD] border border-[#F3D1DE] rounded-xl px-3.5 py-2.5 cursor-pointer hover:border-[#FF9EBB] transition"><input type="checkbox" class="bucket-check w-4 h-4 accent-[#E05286] cursor-pointer"><span class="text-sm font-bold text-[#4A3F3F]">${escapeHtml(txt)}</span></label>`;
      bucketUl.appendChild(li);
    });
    const cnt = doc.getElementById('bucketCount');
    if (cnt) cnt.textContent = `0 / ${state.bucket.length} DONE`;
  }
  const bucketGrid = doc.getElementById('bucketListContainer');
  if (bucketGrid && Array.isArray(state.bucket)) {
    bucketGrid.innerHTML = '';
    const bgs = ['bg-[#F9D5E5]/60', 'bg-[#C5D1F5]/60', 'bg-[#FDF0B2]/70', 'bg-[#FAF6F0]'];
    state.bucket.forEach((txt, i) => {
      const lbl = document.createElement('label');
      lbl.className = `flex items-center gap-2.5 ${bgs[i % bgs.length]} border-2 border-[#4A3F3F] rounded-xl p-3 cursor-pointer`;
      lbl.innerHTML = `<input type="checkbox" class="bucket-checkbox"><span class="text-sm font-bold text-[#4A3F3F]">${escapeHtml(txt)}</span>`;
      bucketGrid.appendChild(lbl);
    });
    const cnt = doc.getElementById('bucketCounter');
    if (cnt) cnt.textContent = `0 / ${state.bucket.length} DONE`;
  }

  // Sync Love Coupons
  const stubs = doc.querySelectorAll('.coupon-stub');
  stubs.forEach((stub, i) => {
    const c = state.coupons?.[i];
    if (!c) return;
    const tEl = stub.querySelector('.font-display');
    const cEl = stub.querySelector('.font-ticket');
    if (tEl) tEl.textContent = c.title;
    if (cEl) cEl.textContent = c.code;
  });
  const tickets = doc.querySelectorAll('.ticket-card');
  tickets.forEach((tc, i) => {
    const c = state.coupons?.[i];
    if (!c) return;
    const tEl = tc.querySelector('.font-display');
    const cEl = tc.querySelector('.text-xs');
    if (tEl) tEl.textContent = c.title;
    if (cEl) cEl.textContent = c.code;
  });

  // Sync Quiz Questions, Options & Correct Answer
  const frameWin = $('custom-template-frame')?.contentWindow;
  if (frameWin && typeof frameWin.__SET_QUIZ_DATA__ === 'function' && Array.isArray(state.quiz)) {
    frameWin.__SET_QUIZ_DATA__(state.quiz);
  }
}

function applyStateToCustomFrame() {
  const frame = $('custom-template-frame');
  const doc = frame?.contentDocument;
  if (!doc || !doc.body) return;

  const tpl = state.customTemplateId;

  if (tpl === 'keychain') {
    const leftImg = doc.querySelector('#keychainLeft img');
    const rightImg = doc.querySelector('#keychainRight img');
    if (leftImg && state.profile.photoSingle) leftImg.src = state.profile.photoSingle;
    if (rightImg && (state.profile.photoP2 || state.profile.photoSingle)) {
      rightImg.src = state.profile.photoP2 || state.profile.photoSingle;
    }
    const songEl = doc.querySelector('header .font-display.font-bold.text-xs');
    if (songEl && state.music.song) songEl.textContent = state.music.song;
    const brandEl = doc.querySelector('header .font-ticket');
    if (brandEl && state.profile.dateLabel) brandEl.textContent = state.profile.dateLabel;
    const footerLove = doc.querySelector('.backing-card .font-display.font-black');
    if (footerLove && state.profile.p2Name) footerLove.textContent = state.profile.p2Name;
    const footerSub = doc.querySelector('.backing-card .text-\\[11px\\]');
    if (footerSub && state.profile.tagline) footerSub.textContent = state.profile.tagline;
    const moodBox = doc.getElementById('moodReplyBox');
    if (moodBox && state.note.body) moodBox.textContent = state.note.body;
    applyBentoToCustomDoc(doc);
  } else if (tpl === 'zine') {
    const sideImg = doc.querySelector('aside img');
    const chatImg = doc.querySelector('#chatMessages img');
    if (sideImg && state.profile.photoSingle) sideImg.src = state.profile.photoSingle;
    if (chatImg && (state.profile.photoP2 || state.profile.photoSingle)) {
      chatImg.src = state.profile.photoP2 || state.profile.photoSingle;
    }
    const topBadge = doc.querySelector('#home-banner .font-retro');
    if (topBadge && state.profile.dateLabel) topBadge.textContent = state.profile.dateLabel;
    const songEl = doc.querySelector('aside .font-retro.truncate');
    if (songEl && state.music.song) songEl.textContent = state.music.song;
    const bannerDesc = doc.querySelector('#home-banner p');
    if (bannerDesc && state.profile.tagline) bannerDesc.textContent = state.profile.tagline;
    const messengerTitle = doc.querySelector('#chat-section .window-bar span');
    if (messengerTitle && state.profile.p2Name) messengerTitle.textContent = `Messenger — ${state.profile.p2Name}`;
    const moodTitle = doc.getElementById('moodResponseTitle');
    if (moodTitle && state.note.title) moodTitle.textContent = state.note.title;
    const moodText = doc.getElementById('moodResponseText');
    if (moodText && state.note.body) moodText.textContent = state.note.body;
    applyBentoToCustomDoc(doc);
  } else if (state.customTemplateId === 'mine') {
    const photoEl = doc.querySelector('.photo-frame img');
    if (photoEl && state.profile.photoSingle) photoEl.src = state.profile.photoSingle;
    const dateEl = doc.querySelector('.date-stamp');
    if (dateEl && state.profile.startDate) dateEl.textContent = state.profile.startDate;
    const titleEl = doc.querySelector('#confessCard h2');
    if (titleEl && state.profile.p2Name) titleEl.textContent = `Hey, ${state.profile.p2Name}!`;
    const msgEl = doc.querySelector('#confessCard p');
    if (msgEl && state.profile.tagline) msgEl.textContent = state.profile.tagline;
    const tagEl = doc.querySelector('.top-tag');
    if (tagEl && state.profile.dateLabel) tagEl.textContent = state.profile.dateLabel;
    const celTitle = doc.querySelector('#celebrationCard h2');
    if (celTitle && state.note.title) celTitle.textContent = state.note.title;
    const celBody = doc.querySelector('#celebrationCard p');
    if (celBody && state.note.body) celBody.textContent = state.note.body;
    const tgBtn = doc.querySelector('.btn-telegram');
    if (tgBtn && state.profile.mineTg) {
      const val = state.profile.mineTg.trim();
      if (/^https?:\/\//i.test(val)) {
        tgBtn.href = val;
      } else {
        const cleanTg = val.replace(/^@/, '');
        if (cleanTg) tgBtn.href = `https://t.me/${cleanTg}?text=Yes%2C%20I%20will%20be%20yours!%20%F0%9F%92%96`;
      }
    }
  } else if (tpl === 'puzzle') {
    const frameWin = $('custom-template-frame')?.contentWindow;
    if (frameWin && typeof frameWin.__SET_PUZZLE_PHOTOS__ === 'function') {
      frameWin.__SET_PUZZLE_PHOTOS__([
        state.profile.photoSingle !== DEFAULT_CONFIG.profile.photoSingle ? state.profile.photoSingle : null,
        state.profile.photoP2 !== DEFAULT_CONFIG.profile.photoP2 ? state.profile.photoP2 : null,
        state.profile.photoP3 && state.profile.photoP3 !== DEFAULT_CONFIG.profile.photoP3 ? state.profile.photoP3 : null,
        state.profile.photoP4 && state.profile.photoP4 !== DEFAULT_CONFIG.profile.photoP4 ? state.profile.photoP4 : null,
      ]);
    }
    const scriptEl = doc.getElementById('puzzleScriptTitle');
    if (scriptEl && state.profile.p2Name && state.profile.p2Name !== DEFAULT_CONFIG.profile.p2Name) {
      scriptEl.textContent = state.profile.p2Name;
    }
    const badgeEl = doc.getElementById('puzzleBadgeText');
    if (badgeEl && state.profile.dateLabel && state.profile.dateLabel !== DEFAULT_CONFIG.profile.dateLabel) {
      badgeEl.textContent = state.profile.dateLabel;
    }
    const quoteEl = doc.getElementById('editableQuote');
    if (quoteEl && state.profile.tagline && state.profile.tagline !== DEFAULT_CONFIG.profile.tagline) {
      quoteEl.textContent = state.profile.tagline;
    }
    const songEl = doc.getElementById('puzzleSongTitle');
    if (songEl && state.music.song && state.music.song !== DEFAULT_CONFIG.music.song) {
      songEl.textContent = state.music.song;
    }
    const songSubEl = doc.getElementById('puzzleSongSub');
    if (songSubEl && state.music.artist && state.music.artist !== DEFAULT_CONFIG.music.artist) {
      songSubEl.textContent = state.music.artist;
    }
    const letterTitleEl = doc.getElementById('puzzleLetterTitle');
    if (letterTitleEl && state.note.title && state.note.title !== DEFAULT_CONFIG.note.title) {
      letterTitleEl.textContent = state.note.title;
    }
    const letterBodyEl = doc.getElementById('puzzleLetterBody');
    if (letterBodyEl && state.note.body && state.note.body !== DEFAULT_CONFIG.note.body) {
      letterBodyEl.textContent = state.note.body;
    }
  } else if (tpl === 'pricelist') {
    const headingEl = doc.getElementById('plMainHeading') || doc.querySelector('h1.font-script');
    const brandFooterEl = doc.getElementById('footerBrandText') || doc.querySelector('footer span');
    if (headingEl && state.profile.p2Name && state.profile.p2Name !== DEFAULT_CONFIG.profile.p2Name) {
      headingEl.textContent = state.profile.p2Name;
      if (brandFooterEl) brandFooterEl.textContent = state.profile.p2Name;
    }
    const noticeEl = doc.getElementById('plNoticeBadge');
    if (noticeEl && state.profile.dateLabel && state.profile.dateLabel !== DEFAULT_CONFIG.profile.dateLabel) {
      noticeEl.textContent = state.profile.dateLabel;
    }
    if (state.profile.mineTg) {
      const val = state.profile.mineTg.trim();
      const url = /^https?:\/\//i.test(val) ? val : `https://t.me/${val.replace(/^@/, '')}`;
      const handle = /^https?:\/\//i.test(val) ? '@' + val.split('/').filter(Boolean).pop() : (val.startsWith('@') ? val : '@' + val);
      ['heroOrderLink', 'footerContactLink', 'fabTelegramLink'].forEach((id) => {
        const a = doc.getElementById(id);
        if (a) {
          a.href = url;
          const sp = a.querySelector('span');
          if (sp) sp.textContent = id === 'footerContactLink' ? `Contact ${handle}` : `Order ${handle}`;
        }
      });
      const fabTip = doc.getElementById('fabTooltipText') || doc.querySelector('.fixed.bottom-5 span');
      if (fabTip) fabTip.textContent = `Order via ${handle}`;
    }
    if (state.profile.plChannel) {
      const val = state.profile.plChannel.trim();
      const url = /^https?:\/\//i.test(val) ? val : `https://t.me/${val.replace(/^@/, '')}`;
      const handle = /^https?:\/\//i.test(val) ? '@' + val.split('/').filter(Boolean).pop() : (val.startsWith('@') ? val : '@' + val);
      ['heroChannelLink', 'footerChannelLink'].forEach((id) => {
        const a = doc.getElementById(id);
        if (a) {
          a.href = url;
          const sp = a.querySelector('span');
          if (sp) sp.textContent = `Channel ${handle}`;
        }
      });
    }
  } else if (tpl === 'receipt') {
    const wordmarkEl = doc.getElementById('rcWordmark') || doc.querySelector('.retro-wordmark');
    const subHandleEl = doc.getElementById('rcSubHandle') || doc.querySelector('main p');
    if (state.profile.p2Name && state.profile.p2Name !== DEFAULT_CONFIG.profile.p2Name) {
      if (wordmarkEl) wordmarkEl.textContent = state.profile.p2Name;
      if (subHandleEl) {
        const h = state.profile.p2Name.startsWith('@') ? state.profile.p2Name : '@' + state.profile.p2Name;
        subHandleEl.textContent = h;
      }
    }
    const badgeTop = doc.getElementById('rcBadgeTop');
    if (badgeTop && state.profile.dateLabel && state.profile.dateLabel !== DEFAULT_CONFIG.profile.dateLabel) {
      badgeTop.textContent = state.profile.dateLabel;
    }
    const noteEl = doc.getElementById('rcNoteText');
    if (noteEl && state.profile.tagline && state.profile.tagline !== DEFAULT_CONFIG.profile.tagline) {
      noteEl.textContent = state.profile.tagline;
    }
    if (state.profile.mineTg) {
      const val = state.profile.mineTg.trim();
      const url = /^https?:\/\//i.test(val) ? val : `https://t.me/${val.replace(/^@/, '')}`;
      const handle = /^https?:\/\//i.test(val) ? '@' + val.split('/').filter(Boolean).pop() : (val.startsWith('@') ? val : '@' + val);
      ['orderLink', 'fabTelegramLink'].forEach((id) => {
        const a = doc.getElementById(id);
        if (a) {
          a.href = url;
          const sp = a.querySelector('span');
          if (sp) sp.textContent = `Order ${handle}`;
        }
      });
      const fabTip = doc.getElementById('fabTooltipText') || doc.querySelector('.fixed.bottom-5 span');
      if (fabTip) fabTip.textContent = `Order via ${handle}`;
    }
    if (state.profile.plChannel) {
      const val = state.profile.plChannel.trim();
      const url = /^https?:\/\//i.test(val) ? val : `https://t.me/${val.replace(/^@/, '')}`;
      const handle = /^https?:\/\//i.test(val) ? '@' + val.split('/').filter(Boolean).pop() : (val.startsWith('@') ? val : '@' + val);
      const a = doc.getElementById('channelLink');
      if (a) {
        a.href = url;
        const sp = a.querySelector('span');
        if (sp) sp.textContent = `Channel ${handle}`;
      }
    }
  }

  const viewOnly = isPreviewMode || isTemplatePreviewOnly || Boolean(window.__VIEW_ONLY__);
  $('custom-template-frame')?.contentWindow?.postMessage({ type: 'DUO_VIEW_MODE', viewOnly }, '*');
}

function renderView() {
  if (state.customHtml) {
    $('y2k-view').classList.add('hidden');
    const frame = $('custom-template-frame');
    frame.classList.remove('hidden');
    const sig = `${currentProject?.id || 'preview'}:${state.customTemplateId}`;
    if (loadedFrameSignature !== sig) {
      loadedFrameSignature = sig;
      frame.onload = () => applyStateToCustomFrame();
      frame.srcdoc = state.customHtml;
    } else {
      applyStateToCustomFrame();
    }
  } else {
    loadedFrameSignature = '';
    $('custom-template-frame').classList.add('hidden');
    $('y2k-view').classList.remove('hidden');
    renderY2KView();
  }

  renderWatermarkPill();

  if (window.__VIEW_ONLY__) {
    $('floating-toolbar').classList.add('hidden');
    $('exit-preview-btn').classList.add('hidden');
  } else if (isTemplatePreviewOnly) {
    $('floating-toolbar').classList.add('hidden');
    $('exit-preview-btn').textContent = '← Back to Templates';
    $('exit-preview-btn').classList.remove('hidden');
  } else {
    $('floating-toolbar').classList.toggle('hidden', isPreviewMode);
    $('exit-preview-btn').textContent = 'Back to Editor';
    $('exit-preview-btn').classList.toggle('hidden', !isPreviewMode);
  }
}

// ==========================================================================
// Y2K INTERACTIONS
// ==========================================================================
function playBeep(freq) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(typeof freq === 'number' ? freq : 660, ctx.currentTime);
    gain.gain.setValueAtTime(0.04, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
  } catch {}
}

function spawnHeartBurst(originX, originY, count) {
  const total = count || 12;
  const x = typeof originX === 'number' ? originX : window.innerWidth / 2;
  const y = typeof originY === 'number' ? originY : window.innerHeight / 2;
  const colors = ['#ccff00', '#ff3e9d', '#ffffff', '#ff6bb5'];

  for (let i = 0; i < total; i++) {
    const el = document.createElement('div');
    el.className = 'pixel-particle';
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    const angle = Math.random() * Math.PI * 2;
    const dist = 45 + Math.random() * 120;
    el.style.setProperty('--tx', Math.round(Math.cos(angle) * dist) + 'px');
    el.style.setProperty('--ty', Math.round(Math.sin(angle) * dist - 40) + 'px');
    el.style.setProperty('--tr', Math.round((Math.random() - 0.5) * 140) + 'deg');

    const size = 14 + Math.floor(Math.random() * 10);
    const color = colors[i % colors.length];
    el.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 12 12" fill="${color}" stroke="#1a1a1a" stroke-width="0.6"><path d="M2 2h3v1h2V2h3v1h1v3h-1v1H9v1H8v1H7v1H5V9H4V8H3V7H2V6H1V3h1V2z"/></svg>`;
    document.body.appendChild(el);
    window.setTimeout(() => el.remove(), 1050);
  }
}

function bindY2KInteractions() {
  let lastSparkleTime = 0;
  document.addEventListener('mousemove', (e) => {
    if ($('y2k-view').classList.contains('hidden')) return;
    const now = Date.now();
    if (now - lastSparkleTime < 90) return;
    lastSparkleTime = now;

    const sp = document.createElement('div');
    sp.className = 'cursor-sparkle';
    sp.style.left = e.clientX + 'px';
    sp.style.top = e.clientY + 'px';
    const color = Math.random() > 0.5 ? '#ccff00' : '#ffffff';
    sp.innerHTML = `<svg width="10" height="10" viewBox="0 0 12 12" fill="${color}"><path d="M5 0h2v4h4v2H7v4H5V6H1V4h4V0z"/></svg>`;
    document.body.appendChild(sp);
    window.setTimeout(() => sp.remove(), 560);
  });

  const photoTab = $('nokiaPhotoTab');
  const chatTab = $('nokiaChatTab');
  const tabPhotoBtn = $('tabPhotoBtn');
  const tabChatBtn = $('tabChatBtn');

  function switchNokiaTab(tab) {
    if (tab === 'chat') {
      photoTab.classList.add('hidden');
      chatTab.classList.remove('hidden');
      chatTab.classList.add('flex');
      tabChatBtn.className = 'px-1.5 py-0.5 rounded bg-[#ccff00] text-[#1a1a1a] font-bold cursor-pointer';
      tabPhotoBtn.className = 'px-1.5 py-0.5 rounded bg-[#333333] text-white cursor-pointer';
    } else {
      chatTab.classList.add('hidden');
      chatTab.classList.remove('flex');
      photoTab.classList.remove('hidden');
      tabPhotoBtn.className = 'px-1.5 py-0.5 rounded bg-[#ccff00] text-[#1a1a1a] font-bold cursor-pointer';
      tabChatBtn.className = 'px-1.5 py-0.5 rounded bg-[#333333] text-white cursor-pointer';
    }
  }

  tabPhotoBtn?.addEventListener('click', () => { playBeep(660); switchNokiaTab('photo'); });
  tabChatBtn?.addEventListener('click', () => { playBeep(550); switchNokiaTab('chat'); });
  $('nokiaPhotoKey')?.addEventListener('click', () => { playBeep(660); switchNokiaTab('photo'); });
  $('nokiaChatKey')?.addEventListener('click', () => { playBeep(550); switchNokiaTab('chat'); });
  $('nokiaOkKey')?.addEventListener('click', (e) => { playBeep(880); spawnHeartBurst(e.clientX, e.clientY, 16); });

  document.querySelectorAll('.nokia-num-key').forEach((btn) => {
    btn.addEventListener('click', () => playBeep(Number(btn.getAttribute('data-freq')) || 523));
  });

  const chatInput = $('nokiaChatInput');
  const chatMessages = $('nokiaChatMessages');
  const typingEl = $('nokiaTyping');

  const autoRepliesID = [
    { match: ['kangen'], reply: 'aku juga kangen banget sama kamu!! sini peluk dulu' },
    { match: ['makan'], reply: 'iya siap sayang, kamu juga jangan telat makan ya!' },
    { match: ['capek'], reply: 'lumayan sih, tapi pas chat sama kamu langsung ilang capeknya' },
    { match: ['love', 'sayang'], reply: 'love u lebih banyak lagi, selalu!' },
  ];
  const fallbackRepliesID = [
    'hehe iya sayang, ada-ada aja kamu tuh gemes banget',
    'noted! pokoknya hari ini kamu harus happy ya',
    'beneran nih? jadi makin sayang deh',
    'makasih ya udah selalu bikin hariku seru',
  ];

  function appendChatBubble(text, isSender) {
    const row = document.createElement('div');
    row.className = isSender ? 'flex justify-end' : 'flex justify-start';
    const bubble = document.createElement('div');
    bubble.className = isSender
      ? 'bg-[#ff3e9d] text-white border border-[#1a1a1a] rounded-lg rounded-tr-none px-2 py-1 max-w-[85%] shadow-[1px_1px_0_#1a1a1a] break-words'
      : 'bg-white text-[#1a1a1a] border border-[#1a1a1a] rounded-lg rounded-tl-none px-2 py-1 max-w-[85%] shadow-[1px_1px_0_#1a1a1a] break-words';
    bubble.textContent = text;
    row.appendChild(bubble);
    chatMessages.appendChild(row);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function sendNokiaChat(customText) {
    const text = (typeof customText === 'string' ? customText : chatInput.value).trim();
    if (!text) return;
    playBeep(820);
    appendChatBubble(text, true);
    if (chatInput) chatInput.value = '';
    typingEl?.classList.remove('hidden');

    const lower = text.toLowerCase();
    let replyText = fallbackRepliesID[Math.floor(Math.random() * fallbackRepliesID.length)];
    for (const rule of autoRepliesID) {
      if (rule.match.some((k) => lower.includes(k))) {
        replyText = rule.reply;
        break;
      }
    }

    window.setTimeout(() => {
      typingEl?.classList.add('hidden');
      appendChatBubble(replyText, false);
      playBeep(980);
    }, 900);
  }

  $('nokiaSendBtn')?.addEventListener('click', () => sendNokiaChat());
  chatInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      sendNokiaChat();
    }
  });
  document.querySelectorAll('.chat-template-btn').forEach((btn) => {
    btn.addEventListener('click', () => sendNokiaChat(btn.getAttribute('data-template')));
  });

  const modal = $('secretNoteModal');
  $('openSecretNoteBtn')?.addEventListener('click', () => { playBeep(780); modal.classList.remove('hidden'); });
  $('closeSecretNoteBtn')?.addEventListener('click', () => modal.classList.add('hidden'));
  $('closeSecretNoteFooterBtn')?.addEventListener('click', () => modal.classList.add('hidden'));
  modal?.addEventListener('click', (e) => { if (e.target === modal) modal.classList.add('hidden'); });

  let isPlaying = false;
  let progressPct = 30;
  const totalSeconds = 210;
  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  window.setInterval(() => {
    if (!isPlaying) return;
    progressPct += 0.8;
    if (progressPct >= 100) progressPct = 0;
    $('musicProgress').style.width = progressPct.toFixed(1) + '%';
    $('musicTime').textContent = formatTime((progressPct / 100) * totalSeconds) + ' / 03:30';
  }, 500);

  $('playPauseBtn')?.addEventListener('click', () => {
    isPlaying = !isPlaying;
    playBeep(isPlaying ? 740 : 440);
    $('cdDisc').classList.toggle('playing', isPlaying);
    $('eqContainer').classList.toggle('eq-playing', isPlaying);
    $('playPauseLabel').textContent = isPlaying ? 'PAUSE' : 'PLAY';
    const audioEl = $('y2k-audio');
    if (audioEl && audioEl.src) {
      if (isPlaying) audioEl.play().catch(() => {});
      else audioEl.pause();
    }
  });

  let loveCount = 100;
  $('sendLoveBtn')?.addEventListener('click', (e) => {
    loveCount += 1;
    $('loveCount').textContent = String(loveCount);
    playBeep(920);
    spawnHeartBurst(e.clientX, e.clientY, 14);
  });

  $('guestbookForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const note = $('guestbookInput').value.trim();
    if (!note) return;
    playBeep(760);
    const card = document.createElement('div');
    card.className = 'bg-white border-2 border-[#1a1a1a] rounded-xl p-3 shadow-[3px_3px_0_#1a1a1a]';
    const label = document.createElement('div');
    label.className = 'font-pixel text-[9px] text-[#ff3e9d] mb-1';
    label.textContent = 'FROM: VISITOR';
    const p = document.createElement('p');
    p.className = 'text-sm font-medium break-words';
    p.textContent = note;
    card.appendChild(label);
    card.appendChild(p);
    $('guestbookList').prepend(card);
    $('guestbookInput').value = '';
  });
}

// ==========================================================================
// PROJECTS / ARCHIVES MANAGER (100+ SUPPORT)
// ==========================================================================
function renderProjectsList() {
  const query = ($('search-projects-inp').value || '').toLowerCase().trim();
  const listEl = $('projects-list');
  listEl.innerHTML = '';

  const filtered = projects.filter((p) => {
    if (!query) return true;
    return (
      (p.name || '').toLowerCase().includes(query) ||
      (p.publishedSlug || '').toLowerCase().includes(query)
    );
  });

  if (filtered.length === 0) {
    listEl.innerHTML = '<p style="font-size:13px;color:#71717a;text-align:center;padding:16px;">No saved archives yet. Pick a template to create one!</p>';
    return;
  }

  filtered.forEach((proj) => {
    const isCurrent = currentProject && proj.id === currentProject.id;
    const row = document.createElement('div');
    row.className = `project-row ${isCurrent ? 'is-current' : ''}`;

    const slugHtml = proj.publishedSlug
      ? `<a class="project-slug-pill" href="/s/${escapeHtml(proj.publishedSlug)}" target="_blank">/s/${escapeHtml(proj.publishedSlug)} ↗</a>`
      : '<span>Draft</span>';

    row.innerHTML = `
      <div class="project-meta">
        <p class="project-title">${escapeHtml(proj.name)} ${isCurrent ? '(Active)' : ''}</p>
        <div class="project-sub">${slugHtml}</div>
      </div>
      <div class="project-actions">
        <button type="button" class="mini-btn primary act-open">Open</button>
        <button type="button" class="mini-btn act-dup">Duplicate</button>
        <button type="button" class="mini-btn danger act-del">Delete</button>
      </div>
    `;

    row.querySelector('.act-open').addEventListener('click', () => {
      currentProject = proj;
      isTemplatePreviewOnly = false;
      isPreviewMode = false;
      localStorage.setItem(CURRENT_ID_KEY, proj.id);
      state = mergeWithDefaults(proj.config);
      closeProjectsModal();
      showArchiveCanvas();
      syncEditorInputs();
    });

    row.querySelector('.act-dup').addEventListener('click', async () => {
      const copy = makeProjectRecord(`${proj.name} (Copy)`, proj.config.customTemplateId || 'y2k', proj.config);
      await dbPutProject(copy);
      projects.unshift(copy);
      updateProjectBadges();
      renderProjectsList();
    });

    row.querySelector('.act-del').addEventListener('click', async () => {
      if (!confirm(`Delete "${proj.name}"?`)) return;
      await dbDeleteProject(proj.id);
      projects = projects.filter((p) => p.id !== proj.id);
      if (currentProject && currentProject.id === proj.id) {
        currentProject = projects[0] || null;
        if (!currentProject) showHomeGallery();
      }
      updateProjectBadges();
      renderProjectsList();
    });

    listEl.appendChild(row);
  });
}

function openProjectsModal() {
  renderProjectsList();
  $('projects-modal').classList.remove('hidden');
  $('projects-modal').setAttribute('aria-hidden', 'false');
}

function closeProjectsModal() {
  $('projects-modal').classList.add('hidden');
  $('projects-modal').setAttribute('aria-hidden', 'true');
}

// ==========================================================================
// EDITOR SYNC & REPEATERS
// ==========================================================================
function readFileAsDataUrl(file, cb) {
  if (!file) return;
  const maxMb = 100;
  if (file.size > maxMb * 1024 * 1024) {
    alert(`Ukuran file terlalu besar (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maksimal ${maxMb} MB ya!`);
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const result = reader.result;
    if (!file.type.startsWith('image/') || file.size <= 350 * 1024) {
      cb(result);
      return;
    }
    // Auto-compress large images so they load fast and stay well under 10 MB
    const img = new Image();
    img.onload = () => {
      const maxDim = 1080;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      cb(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => cb(result);
    img.src = result;
  };
  reader.readAsDataURL(file);
}

function isPinterestPageUrl(url) {
  return /^https?:\/\/(www\.)?(pin\.it|pinterest\.[a-z.]+\/pin)\//i.test(String(url || '').trim());
}

async function resolvePinImageUrl(rawUrl) {
  const url = String(rawUrl || '').trim();
  if (!isPinterestPageUrl(url)) return url;
  try {
    const res = await fetch('/api/resolve-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    const data = await res.json();
    if (res.ok && data.imageUrl) return data.imageUrl;
  } catch {}
  return url;
}

function bindPinUrlResolver(el, onResolved) {
  if (!el) return;
  const run = async () => {
    const val = el.value.trim();
    if (!isPinterestPageUrl(val)) return;
    const resolved = await resolvePinImageUrl(val);
    if (resolved && resolved !== val) {
      el.value = resolved;
      onResolved?.(resolved);
    }
  };
  el.addEventListener('change', run);
  el.addEventListener('paste', () => setTimeout(run, 50));
}

let cropState = {
  img: null,
  file: null,
  origUrl: '',
  cb: null,
  ratio: '1:1',
  zoom: 1,
  panX: 0,
  panY: 0,
  dragging: false,
  lastX: 0,
  lastY: 0,
  bound: false,
};

function getCropCanvasDims(ratio, img) {
  if (ratio === '3:4') return { w: 270, h: 360 };
  if (ratio === '4:3') return { w: 360, h: 270 };
  if (ratio === 'free' && img) {
    const maxSide = 340;
    const scale = Math.min(maxSide / img.width, maxSide / img.height);
    return { w: Math.max(120, Math.round(img.width * scale)), h: Math.max(120, Math.round(img.height * scale)) };
  }
  return { w: 320, h: 320 };
}

function drawCropCanvas() {
  const canvas = $('crop-canvas');
  const img = cropState.img;
  if (!canvas || !img) return;
  const ctx = canvas.getContext('2d');
  const cw = canvas.width;
  const ch = canvas.height;
  ctx.clearRect(0, 0, cw, ch);

  const baseScale = Math.max(cw / img.width, ch / img.height);
  const scale = baseScale * cropState.zoom;
  const dw = img.width * scale;
  const dh = img.height * scale;

  const maxPanX = Math.max(cw * 0.45, Math.abs(dw - cw) / 2 + cw * 0.25);
  const maxPanY = Math.max(ch * 0.45, Math.abs(dh - ch) / 2 + ch * 0.25);
  cropState.panX = Math.max(-maxPanX, Math.min(maxPanX, cropState.panX));
  cropState.panY = Math.max(-maxPanY, Math.min(maxPanY, cropState.panY));

  // Aesthetic blurred backdrop if zoomed out or panned past edge
  ctx.save();
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, cw, ch);
  try {
    ctx.filter = 'blur(16px) brightness(0.75)';
  } catch {}
  const bgW = img.width * baseScale;
  const bgH = img.height * baseScale;
  ctx.drawImage(img, (cw - bgW) / 2, (ch - bgH) / 2, bgW, bgH);
  ctx.restore();

  const dx = (cw - dw) / 2 + cropState.panX;
  const dy = (ch - dh) / 2 + cropState.panY;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function setCropRatio(ratio) {
  cropState.ratio = ratio;
  const dims = getCropCanvasDims(ratio, cropState.img);
  const canvas = $('crop-canvas');
  if (canvas) {
    canvas.width = dims.w;
    canvas.height = dims.h;
  }
  document.querySelectorAll('.crop-ratio-btn').forEach((b) => {
    b.classList.toggle('primary', b.getAttribute('data-ratio') === ratio);
  });
  drawCropCanvas();
}

function bindPhotoCropperEvents() {
  if (cropState.bound) return;
  cropState.bound = true;

  const canvas = $('crop-canvas');
  const modal = $('photo-crop-modal');
  const zoomRange = $('crop-zoom-range');

  document.querySelectorAll('.crop-ratio-btn').forEach((btn) => {
    btn.addEventListener('click', () => setCropRatio(btn.getAttribute('data-ratio') || '1:1'));
  });

  zoomRange?.addEventListener('input', () => {
    cropState.zoom = parseFloat(zoomRange.value || '1');
    drawCropCanvas();
  });

  $('crop-reset-btn')?.addEventListener('click', () => {
    cropState.zoom = 1;
    cropState.panX = 0;
    cropState.panY = 0;
    if (zoomRange) zoomRange.value = '1';
    drawCropCanvas();
  });

  canvas?.addEventListener('pointerdown', (e) => {
    cropState.dragging = true;
    cropState.lastX = e.clientX;
    cropState.lastY = e.clientY;
    canvas.style.cursor = 'grabbing';
    canvas.setPointerCapture?.(e.pointerId);
  });

  canvas?.addEventListener('pointermove', (e) => {
    if (!cropState.dragging) return;
    const dx = e.clientX - cropState.lastX;
    const dy = e.clientY - cropState.lastY;
    cropState.lastX = e.clientX;
    cropState.lastY = e.clientY;
    cropState.panX += dx;
    cropState.panY += dy;
    drawCropCanvas();
  });

  const endDrag = (e) => {
    if (!cropState.dragging) return;
    cropState.dragging = false;
    if (canvas) canvas.style.cursor = 'grab';
    canvas?.releasePointerCapture?.(e.pointerId);
  };
  canvas?.addEventListener('pointerup', endDrag);
  canvas?.addEventListener('pointercancel', endDrag);

  $('close-photo-crop-btn')?.addEventListener('click', () => modal?.classList.add('hidden'));
  modal?.addEventListener('click', (e) => {
    if (e.target.id === 'photo-crop-modal') modal.classList.add('hidden');
  });

  $('crop-use-orig-btn')?.addEventListener('click', () => {
    const file = cropState.file;
    const origUrl = cropState.origUrl;
    const cb = cropState.cb;
    modal?.classList.add('hidden');
    if (file && cb) {
      readFileAsDataUrl(file, cb);
    } else if (origUrl && cb) {
      cb(origUrl);
    }
  });

  $('crop-apply-btn')?.addEventListener('click', () => {
    const img = cropState.img;
    const cb = cropState.cb;
    if (!img || !cb || !canvas) return;
    const outScale = 3;
    const out = document.createElement('canvas');
    out.width = canvas.width * outScale;
    out.height = canvas.height * outScale;
    const octx = out.getContext('2d');
    const baseScale = Math.max(out.width / img.width, out.height / img.height);
    const scale = baseScale * cropState.zoom;
    const dw = img.width * scale;
    const dh = img.height * scale;
    octx.save();
    octx.fillStyle = '#18181b';
    octx.fillRect(0, 0, out.width, out.height);
    try {
      octx.filter = 'blur(28px) brightness(0.75)';
    } catch {}
    const bgW = img.width * baseScale;
    const bgH = img.height * baseScale;
    octx.drawImage(img, (out.width - bgW) / 2, (out.height - bgH) / 2, bgW, bgH);
    octx.restore();
    const dx = (out.width - dw) / 2 + cropState.panX * outScale;
    const dy = (out.height - dh) / 2 + cropState.panY * outScale;
    octx.drawImage(img, dx, dy, dw, dh);
    modal?.classList.add('hidden');
    cb(out.toDataURL('image/jpeg', 0.86));
  });
}

function openPhotoCropper(file, cb) {
  if (!file) return;
  const maxMb = 100;
  if (file.size > maxMb * 1024 * 1024) {
    alert(`Ukuran file terlalu besar (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maksimal ${maxMb} MB ya!`);
    return;
  }
  if (!file.type.startsWith('image/')) {
    readFileAsDataUrl(file, cb);
    return;
  }
  bindPhotoCropperEvents();
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      cropState.img = img;
      cropState.file = file;
      cropState.origUrl = '';
      cropState.cb = cb;
      cropState.zoom = 1;
      cropState.panX = 0;
      cropState.panY = 0;
      if ($('crop-zoom-range')) $('crop-zoom-range').value = '1';
      setCropRatio('1:1');
      $('photo-crop-modal')?.classList.remove('hidden');
    };
    img.onerror = () => readFileAsDataUrl(file, cb);
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

async function openPhotoCropperFromUrl(rawUrl, cb) {
  let url = String(rawUrl || '').trim();
  if (!url) {
    alert('Masukkan link URL gambar terlebih dahulu ya!');
    return;
  }
  if (isPinterestPageUrl(url)) {
    url = await resolvePinImageUrl(url);
  }
  bindPhotoCropperEvents();
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    cropState.img = img;
    cropState.file = null;
    cropState.origUrl = url;
    cropState.cb = cb;
    cropState.zoom = 1;
    cropState.panX = 0;
    cropState.panY = 0;
    if ($('crop-zoom-range')) $('crop-zoom-range').value = '1';
    setCropRatio('1:1');
    $('photo-crop-modal')?.classList.remove('hidden');
  };
  img.onerror = () => {
    alert('Gagal memuat gambar dari link tersebut untuk di-crop. Pastikan link mengarah ke gambar yang valid.');
  };
  img.src = url.startsWith('data:') ? url : `/api/proxy-image?url=${encodeURIComponent(url)}`;
}

function adaptEditorForTemplate() {
  const tpl = state.customTemplateId || 'y2k';
  const show = (id, vis) => $(id)?.classList.toggle('hidden', !vis);
  const isRnk = tpl.startsWith('rnk-');
  const isLoveTv = tpl === 'love-tv';
  const isImess = tpl === 'iphone-imessage';
  show('grp-rnk-admin-shortcut', isRnk);
  show('grp-lovetv-profile', isLoveTv);
  show('grp-lovetv-content', isLoveTv);
  show('grp-imess-profile', isImess);
  show('grp-imess-content', isImess);
  show('grp-profile-row', !isRnk && !isLoveTv && !isImess);
  document.querySelector('[data-tab="tab-content"]')?.classList.toggle('hidden', isRnk);
  if (isLoveTv) setTimeout(syncLoveTvInlineInputs, 120);
  if (isImess) setTimeout(syncImessInlineInputs, 120);

  if (tpl === 'keychain') {
    $('lbl-photo-1').textContent = 'Left Heart Photo (URL or Upload)';
    $('lbl-photo-2').textContent = 'Right Heart Photo (URL or Upload)';
    $('lbl-date-label').textContent = 'Top Edition Badge';
    $('lbl-p2-name').textContent = 'Card Big Text (e.g. LOVE YOU)';
    $('lbl-tagline').textContent = 'Card Subtitle';
    $('leg-note').textContent = 'Mood Default Note';
    $('lbl-note-body').textContent = 'Mood Box Message';
    show('grp-photo-1', true);
    show('grp-photo-2', true);
    show('grp-photo-3', false);
    show('grp-photo-4', false);
    show('grp-start-date', false);
    show('grp-tagline', true);
    show('grp-mine-tg', false);
    show('grp-pl-channel', false);
    show('grp-pl-manager-shortcut', false);
    show('grp-note-title', false);
    show('fs-note', true);
    show('fs-music', true);
    show('fs-qa', false);
    show('fs-moods', true);
    show('fs-bucket', true);
    show('fs-coupons', true);
    show('fs-quiz', true);
  } else if (tpl === 'zine') {
    $('lbl-photo-1').textContent = 'Sidebar Portrait Photo';
    $('lbl-photo-2').textContent = 'Chat Polaroid Photo';
    $('lbl-date-label').textContent = 'Banner Top Badge';
    $('lbl-p2-name').textContent = 'Messenger Partner Name';
    $('lbl-tagline').textContent = 'Banner Description';
    $('leg-note').textContent = 'Mood Comfort Note';
    $('lbl-note-body').textContent = 'Comfort Note Text';
    show('grp-photo-1', true);
    show('grp-photo-2', true);
    show('grp-photo-3', false);
    show('grp-photo-4', false);
    show('grp-start-date', false);
    show('grp-tagline', true);
    show('grp-mine-tg', false);
    show('grp-pl-channel', false);
    show('grp-pl-manager-shortcut', false);
    show('grp-note-title', true);
    show('fs-note', true);
    show('fs-music', true);
    show('fs-qa', false);
    show('fs-moods', true);
    show('fs-bucket', true);
    show('fs-coupons', true);
    show('fs-quiz', true);
  } else if (tpl === 'mine') {
    $('lbl-photo-1').textContent = 'House Frame Photo (URL or Upload)';
    $('lbl-date-label').textContent = 'Yellow Top Tag';
    $('lbl-p2-name').textContent = 'Target Name (Hey, ...!)';
    $('lbl-start-date').textContent = 'Photo Date Stamp';
    $('lbl-tagline').textContent = 'Confession Message';
    $('leg-note').textContent = 'Celebration Card (After YES)';
    $('lbl-note-body').textContent = 'Celebration Message';
    show('grp-photo-1', true);
    show('grp-photo-2', false);
    show('grp-photo-3', false);
    show('grp-photo-4', false);
    show('grp-start-date', true);
    show('grp-tagline', true);
    show('grp-mine-tg', true);
    show('grp-pl-channel', false);
    show('grp-pl-manager-shortcut', false);
    show('grp-note-title', true);
    show('fs-note', true);
    show('fs-music', false);
    show('fs-qa', false);
    show('fs-moods', false);
    show('fs-bucket', false);
    show('fs-coupons', false);
    show('fs-quiz', false);
  } else if (tpl === 'puzzle') {
    $('lbl-photo-1').textContent = 'Puzzle Photo 1 (Top-Left)';
    $('lbl-photo-2').textContent = 'Puzzle Photo 2 (Top-Right)';
    $('lbl-date-label').textContent = 'Amour Pill Badge';
    $('lbl-p2-name').textContent = "Script Heading (e.g. You're my)";
    $('lbl-tagline').textContent = 'Quote Strip Text';
    $('leg-note').textContent = 'Secret Folded Letter';
    $('lbl-note-body').textContent = 'Letter Content';
    show('grp-photo-1', true);
    show('grp-photo-2', true);
    show('grp-photo-3', true);
    show('grp-photo-4', true);
    show('grp-start-date', false);
    show('grp-tagline', true);
    show('grp-mine-tg', false);
    show('grp-pl-channel', false);
    show('grp-pl-manager-shortcut', false);
    show('grp-note-title', true);
    show('fs-note', true);
    show('fs-music', true);
    show('fs-qa', false);
    show('fs-moods', false);
    show('fs-bucket', false);
    show('fs-coupons', false);
    show('fs-quiz', false);
  } else if (tpl === 'pricelist' || tpl === 'receipt') {
    $('lbl-date-label').textContent = tpl === 'receipt' ? 'Top Crimson Badge' : 'Notice Pill Text';
    $('inp-date-label').placeholder = tpl === 'receipt' ? 'Hanya Uji Coba' : 'Hanya Uji Coba • Klik harga untuk menyalin';
    $('lbl-p2-name').textContent = 'Judul Utama (e.g. bujajg)';
    $('inp-p2-name').placeholder = 'bujajg';
    $('lbl-tagline').textContent = 'Note Struk (di bagian bawah)';
    show('grp-photo-1', false);
    show('grp-photo-2', false);
    show('grp-photo-3', false);
    show('grp-photo-4', false);
    show('grp-start-date', false);
    show('grp-tagline', tpl === 'receipt');
    show('grp-mine-tg', true);
    show('grp-pl-channel', true);
    show('grp-pl-manager-shortcut', true);
    show('grp-note-title', false);
    show('fs-note', false);
    show('fs-music', false);
    show('fs-qa', false);
    show('fs-moods', false);
    show('fs-bucket', false);
    show('fs-coupons', false);
    show('fs-quiz', false);
  } else if (tpl.startsWith('bday-') || tpl.startsWith('rnk-') || tpl === 'love-tv' || tpl === 'iphone-imessage') {
    show('grp-photo-1', false);
    show('grp-photo-2', false);
    show('grp-photo-3', false);
    show('grp-photo-4', false);
    show('grp-start-date', false);
    show('grp-tagline', false);
    show('grp-mine-tg', false);
    show('grp-pl-channel', false);
    show('grp-pl-manager-shortcut', false);
    show('grp-note-title', false);
    show('fs-note', false);
    show('fs-music', false);
    show('fs-qa', false);
    show('fs-moods', false);
    show('fs-bucket', false);
    show('fs-coupons', false);
    show('fs-quiz', false);
  } else {
    $('lbl-photo-1').textContent = 'Nokia Photo (URL or Upload)';
    $('lbl-date-label').textContent = 'Top Navbar Brand';
    $('lbl-p2-name').textContent = 'Dear My ... Name';
    $('lbl-start-date').textContent = 'Anniversary / Start Date (Days Together)';
    $('lbl-tagline').textContent = 'Hero Description';
    $('leg-note').textContent = 'Secret Note';
    $('lbl-note-body').textContent = 'Letter Content';
    show('grp-photo-1', true);
    show('grp-photo-2', false);
    show('grp-photo-3', false);
    show('grp-photo-4', false);
    show('grp-start-date', true);
    show('grp-tagline', true);
    show('grp-mine-tg', true);
    show('grp-pl-channel', false);
    show('grp-pl-manager-shortcut', false);
    show('grp-note-title', true);
    show('fs-note', true);
    show('fs-music', true);
    show('fs-qa', true);
    show('fs-moods', false);
    show('fs-bucket', false);
    show('fs-coupons', false);
    show('fs-quiz', false);
  }
}

function syncEditorInputs() {
  adaptEditorForTemplate();
  $('inp-photo-single').value = state.profile.photoSingle || '';
  if ($('inp-photo-p2')) $('inp-photo-p2').value = state.profile.photoP2 || '';
  if ($('inp-photo-p3')) $('inp-photo-p3').value = state.profile.photoP3 || '';
  if ($('inp-photo-p4')) $('inp-photo-p4').value = state.profile.photoP4 || '';
  const isPl = state.customTemplateId === 'pricelist' || state.customTemplateId === 'receipt';
  $('inp-date-label').value =
    isPl && state.profile.dateLabel === DEFAULT_CONFIG.profile.dateLabel ? '' : state.profile.dateLabel || '';
  $('inp-p2-name').value =
    isPl && state.profile.p2Name === DEFAULT_CONFIG.profile.p2Name ? '' : state.profile.p2Name || '';
  $('inp-start-date').value = state.profile.startDate || '';
  $('inp-tagline').value =
    isPl && state.profile.tagline === DEFAULT_CONFIG.profile.tagline ? '' : state.profile.tagline || '';
  if ($('inp-mine-tg')) $('inp-mine-tg').value = state.profile.mineTg || '';
  if ($('inp-pl-channel')) $('inp-pl-channel').value = state.profile.plChannel || '';

  $('inp-note-title').value = state.note.title || '';
  $('inp-note-body').value = state.note.body || '';

  $('inp-music-song').value = state.music.song || '';
  $('inp-music-artist').value = state.music.artist || '';
  $('inp-music-audio').value = state.music.audioUrl || '';

  $('inp-qa-title').value = state.qa.title || '';

  if (currentProject && currentProject.publishedSlug) {
    $('inp-publish-slug').value = currentProject.publishedSlug;
    $('published-url-box').value = `${window.location.origin}/s/${currentProject.publishedSlug}`;
    $('open-published-link').href = `/s/${currentProject.publishedSlug}`;
    const tok = getEditTokens()[currentProject.publishedSlug] || '';
    if ($('edit-url-box')) {
      $('edit-url-box').value = tok
        ? `${window.location.origin}/?edit=${currentProject.publishedSlug}&token=${encodeURIComponent(tok)}`
        : `${window.location.origin}/?edit=${currentProject.publishedSlug}`;
    }
    $('published-result').classList.remove('hidden');
  } else {
    $('inp-publish-slug').value = '';
    $('published-result').classList.add('hidden');
  }

  renderEditorRepeaters();
}

function renderEditorRepeaters() {
  const qaWrap = $('editor-qa-list');
  qaWrap.innerHTML = '';
  state.qa.items.forEach((item, idx) => {
    const card = document.createElement('div');
    card.className = 'repeater-card';
    card.innerHTML = `
      <div class="repeater-top">
        <span>Card #${idx + 1}</span>
        <button type="button" class="mini-del-btn">Remove</button>
      </div>
      <textarea class="qa-a-inp" rows="2" placeholder="Reason">${escapeHtml(item.a)}</textarea>
    `;
    card.querySelector('.mini-del-btn').addEventListener('click', () => {
      state.qa.items.splice(idx, 1);
      saveConfig();
      renderView();
      renderEditorRepeaters();
    });
    card.querySelector('.qa-a-inp').addEventListener('input', (e) => {
      state.qa.items[idx].a = e.target.value;
      saveConfig();
      renderView();
    });
    qaWrap.appendChild(card);
  });

  // Moods repeater
  const moodsWrap = $('editor-moods-list');
  if (moodsWrap) {
    moodsWrap.innerHTML = '';
    (state.moods || []).forEach((m, idx) => {
      const card = document.createElement('div');
      card.className = 'repeater-card';
      card.innerHTML = `
        <div class="repeater-top"><span>Mood #${idx + 1}</span></div>
        <input type="text" class="m-lbl" placeholder="Button Label" value="${escapeHtml(m.label)}" />
        <textarea class="m-rep" rows="2" placeholder="Reply Note">${escapeHtml(m.reply)}</textarea>
      `;
      card.querySelector('.m-lbl').addEventListener('input', (e) => {
        state.moods[idx].label = e.target.value;
        saveConfig();
        renderView();
      });
      card.querySelector('.m-rep').addEventListener('input', (e) => {
        state.moods[idx].reply = e.target.value;
        saveConfig();
        renderView();
      });
      moodsWrap.appendChild(card);
    });
  }

  // Bucket List repeater
  const bWrap = $('editor-bucket-list');
  if (bWrap) {
    bWrap.innerHTML = '';
    (state.bucket || []).forEach((txt, idx) => {
      const card = document.createElement('div');
      card.className = 'repeater-card';
      card.innerHTML = `
        <div class="repeater-top">
          <span>Item #${idx + 1}</span>
          <button type="button" class="mini-del-btn">Remove</button>
        </div>
        <input type="text" class="b-txt" value="${escapeHtml(txt)}" />
      `;
      card.querySelector('.mini-del-btn').addEventListener('click', () => {
        state.bucket.splice(idx, 1);
        saveConfig();
        renderView();
        renderEditorRepeaters();
      });
      card.querySelector('.b-txt').addEventListener('input', (e) => {
        state.bucket[idx] = e.target.value;
        saveConfig();
        renderView();
      });
      bWrap.appendChild(card);
    });
  }

  // Coupons repeater
  const cWrap = $('editor-coupons-list');
  if (cWrap) {
    cWrap.innerHTML = '';
    (state.coupons || []).forEach((c, idx) => {
      const card = document.createElement('div');
      card.className = 'repeater-card';
      card.innerHTML = `
        <div class="repeater-top">
          <span>Coupon #${idx + 1}</span>
          <button type="button" class="mini-del-btn">Remove</button>
        </div>
        <input type="text" class="c-title" placeholder="Coupon Title" value="${escapeHtml(c.title)}" />
        <input type="text" class="c-code" placeholder="Code / Subtitle" value="${escapeHtml(c.code)}" />
      `;
      card.querySelector('.mini-del-btn').addEventListener('click', () => {
        state.coupons.splice(idx, 1);
        saveConfig();
        renderView();
        renderEditorRepeaters();
      });
      card.querySelector('.c-title').addEventListener('input', (e) => {
        state.coupons[idx].title = e.target.value;
        saveConfig();
        renderView();
      });
      card.querySelector('.c-code').addEventListener('input', (e) => {
        state.coupons[idx].code = e.target.value;
        saveConfig();
        renderView();
      });
      cWrap.appendChild(card);
    });
  }

  // Quiz repeater
  const qzWrap = $('editor-quiz-list');
  if (qzWrap) {
    qzWrap.innerHTML = '';
    (state.quiz || []).forEach((q, idx) => {
      const ans = typeof q.answer === 'number' ? q.answer : 0;
      const card = document.createElement('div');
      card.className = 'repeater-card';
      card.innerHTML = `
        <div class="repeater-top"><span>Question #${idx + 1}</span></div>
        <input type="text" class="qz-q" placeholder="Pertanyaan" value="${escapeHtml(q.q)}" />
        <input type="text" class="qz-o1" placeholder="Pilihan 1" value="${escapeHtml(q.opts?.[0] || '')}" />
        <input type="text" class="qz-o2" placeholder="Pilihan 2" value="${escapeHtml(q.opts?.[1] || '')}" />
        <input type="text" class="qz-o3" placeholder="Pilihan 3" value="${escapeHtml(q.opts?.[2] || '')}" />
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:2px;">
          <span style="font-size:11.5px;font-weight:600;color:#15803d;">Jawaban Benar:</span>
          <select class="qz-ans" style="flex:1;padding:5px 8px;border:1px solid #d4d4d8;border-radius:6px;font-size:12px;">
            <option value="0" ${ans === 0 ? 'selected' : ''}>Pilihan 1</option>
            <option value="1" ${ans === 1 ? 'selected' : ''}>Pilihan 2</option>
            <option value="2" ${ans === 2 ? 'selected' : ''}>Pilihan 3</option>
            <option value="-1" ${ans === -1 ? 'selected' : ''}>Semua Benar</option>
          </select>
        </div>
      `;
      card.querySelector('.qz-q').addEventListener('input', (e) => { state.quiz[idx].q = e.target.value; saveConfig(); renderView(); });
      card.querySelector('.qz-o1').addEventListener('input', (e) => { state.quiz[idx].opts[0] = e.target.value; saveConfig(); renderView(); });
      card.querySelector('.qz-o2').addEventListener('input', (e) => { state.quiz[idx].opts[1] = e.target.value; saveConfig(); renderView(); });
      card.querySelector('.qz-o3').addEventListener('input', (e) => { state.quiz[idx].opts[2] = e.target.value; saveConfig(); renderView(); });
      card.querySelector('.qz-ans').addEventListener('change', (e) => { state.quiz[idx].answer = Number(e.target.value); saveConfig(); renderView(); });
      qzWrap.appendChild(card);
    });
  }
}

// ==========================================================================
// INSTANT SLUG PUBLISHING
// ==========================================================================
function sanitizeSlug(raw) {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function generateRandomCode() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

async function publishPage() {
  const statusEl = $('slug-status-msg');
  const publishBtn = $('publish-btn');
  let slug = sanitizeSlug($('inp-publish-slug').value);

  if (!slug) {
    slug = generateRandomCode();
    $('inp-publish-slug').value = slug;
  }

  if (slug.length < 3) {
    statusEl.textContent = 'Slug must be at least 3 characters.';
    statusEl.className = 'slug-status is-err';
    return;
  }

  if (state.customHtml) {
    const frameDoc = $('custom-template-frame')?.contentDocument;
    if (frameDoc?.documentElement) {
      const clone = frameDoc.documentElement.cloneNode(true);
      stripInlineEditAttrs(clone);
      state.customHtml = '<!DOCTYPE html>\n' + clone.outerHTML;
    }
  }

  const tokens = getEditTokens();
  const payloadStr = JSON.stringify({
    slug,
    editToken: tokens[slug] || '',
    config: state,
  });

  if (payloadStr.length > 24 * 1024 * 1024) {
    statusEl.textContent = `Ukuran total halaman (${(payloadStr.length / (1024 * 1024)).toFixed(1)} MB) melebihi batas penyimpanan server (24 MB). Kompres foto atau pakai link URL gambar.`;
    statusEl.className = 'slug-status is-err';
    return;
  }

  publishBtn.disabled = true;
  publishBtn.textContent = 'Publishing...';
  statusEl.textContent = '';

  try {
    const res = await fetch('/api/pages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payloadStr,
    });

    const data = await res.json();
    if (!res.ok) {
      statusEl.textContent = data.error || 'Could not publish slug.';
      statusEl.className = 'slug-status is-err';
      return;
    }

    if (data.editToken) {
      saveEditToken(data.slug, data.editToken);
    }

    if (currentProject) {
      currentProject.publishedSlug = data.slug;
      saveConfig();
    }

    const fullUrl = `${window.location.origin}/s/${data.slug}`;
    $('published-url-box').value = fullUrl;
    $('open-published-link').href = `/s/${data.slug}`;
    if ($('edit-url-box')) {
      $('edit-url-box').value = `${window.location.origin}/?edit=${data.slug}&token=${encodeURIComponent(data.editToken)}`;
    }
    $('published-result').classList.remove('hidden');

    statusEl.textContent = `Published at /s/${data.slug}`;
    statusEl.className = 'slug-status is-ok';
  } catch (err) {
    statusEl.textContent = 'Publish API not reachable.';
    statusEl.className = 'slug-status is-err';
    console.error(err);
  } finally {
    publishBtn.disabled = false;
    publishBtn.textContent = 'Publish & Get Link';
  }
}

function downloadBlob(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ==========================================================================
// EVENT WIRING
// ==========================================================================
function bindEvents() {
  bindY2KInteractions();

  if (window.__VIEW_ONLY__) return;

  // Home & Admin Modals
  $('home-my-archives-btn').addEventListener('click', openProjectsModal);
  $('back-to-home-btn').addEventListener('click', showHomeGallery);

  let cachedAdminPages = [];
  let activeMonitorFilter = 'all';
  let adminSearchQuery = '';
  let adminPageIndex = 0;
  const ADMIN_PAGE_SIZE = 15;

  function renderAdminPagesFiltered() {
    const listEl = $('admin-pages-list');
    const pagEl = $('admin-pages-pagination');
    if (!listEl) return;

    const q = adminSearchQuery.trim().toLowerCase();
    const filtered = cachedAdminPages.filter((p) => {
      const matchTab =
        activeMonitorFilter === 'all'
          ? !p.archived
          : activeMonitorFilter === 'archived'
            ? p.archived
            : !p.archived && (p.template || 'y2k') === activeMonitorFilter;
      if (!matchTab) return false;
      if (!q) return true;
      return (
        String(p.slug || '').toLowerCase().includes(q) ||
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.template || '').toLowerCase().includes(q)
      );
    });

    listEl.innerHTML = '';
    if (pagEl) pagEl.innerHTML = '';

    if (filtered.length === 0) {
      listEl.innerHTML = '<p style="font-size:12px;color:#71717a;">Tidak ada link yang cocok.</p>';
      return;
    }

    const totalPages = Math.max(1, Math.ceil(filtered.length / ADMIN_PAGE_SIZE));
    if (adminPageIndex >= totalPages) adminPageIndex = totalPages - 1;
    const start = adminPageIndex * ADMIN_PAGE_SIZE;
    const pageItems = filtered.slice(start, start + ADMIN_PAGE_SIZE);

    pageItems.forEach((p) => {
      const row = document.createElement('div');
      row.className = 'project-row';
      const dateStr = p.updatedAt ? new Date(p.updatedAt).toLocaleString('id-ID') : '';
      let expiryHtml = '<span style="color:#2563eb;font-weight:700;">• Free Selamanya</span>';
      if (!p.lifetime && p.expiresAt) {
        const expMs = new Date(p.expiresAt).getTime();
        const diffMs = expMs - Date.now();
        const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        if (diffDays <= 0) {
          const delDays = Math.max(1, Math.ceil((expMs + 7 * 24 * 60 * 60 * 1000 - Date.now()) / (1000 * 60 * 60 * 24)));
          expiryHtml = `<span style="color:#dc2626;font-weight:700;">• Expired PPJ 5k (Hapus dlm ${delDays} hr)</span>`;
        } else {
          expiryHtml = `<span style="color:#15803d;font-weight:700;">• Aktif (${diffDays} hari lagi)</span>`;
        }
      }
      row.innerHTML = `
        <div class="project-meta">
          <p class="project-title">
            <a href="${escapeHtml(p.url)}" target="_blank" class="project-slug-pill">${escapeHtml(p.url)} ↗</a>
            <span style="margin-left:6px;">${escapeHtml(p.name)}</span>
          </p>
          <div class="project-sub">
            <span>Template: ${escapeHtml(p.template)}</span>
            ${expiryHtml}
            ${p.noWm ? '<span style="color:#15803d;font-weight:700;">• No WM</span>' : ''}
            ${p.archived ? '<span>• Diarsipkan</span>' : ''}
            ${dateStr ? `<span>• ${escapeHtml(dateStr)}</span>` : ''}
          </div>
        </div>
        <div class="project-actions">
          <button type="button" class="mini-btn primary act-ppj-page" title="Perpanjang +30 hari (PPJ Rp5.000)">+1 Bln (PPJ)</button>
          <button type="button" class="mini-btn act-life-page">${p.lifetime ? 'Set 30hr' : 'Lifetime'}</button>
          <button type="button" class="mini-btn act-nowm-page">${p.noWm ? 'Pasang WM' : 'Hapus WM'}</button>
          <button type="button" class="mini-btn act-arch-page">${p.archived ? 'Pulihkan' : 'Arsipkan'}</button>
          <button type="button" class="mini-btn danger act-del-page">Hapus</button>
        </div>
      `;
      row.querySelector('.act-ppj-page').addEventListener('click', async () => {
        const extRes = await fetch(`/api/pages/${encodeURIComponent(p.slug)}/extend`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: verifiedAdminPin, mode: 'month' }),
        });
        if (extRes.ok) fetchAdminStats();
      });
      row.querySelector('.act-life-page').addEventListener('click', async () => {
        const extRes = await fetch(`/api/pages/${encodeURIComponent(p.slug)}/extend`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: verifiedAdminPin, mode: 'lifetime' }),
        });
        if (extRes.ok) fetchAdminStats();
      });
      row.querySelector('.act-nowm-page').addEventListener('click', async () => {
        const wmRes = await fetch(`/api/pages/${encodeURIComponent(p.slug)}/nowm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: verifiedAdminPin, noWm: !p.noWm }),
        });
        if (wmRes.ok) fetchAdminStats();
      });
      row.querySelector('.act-arch-page').addEventListener('click', async () => {
        const archRes = await fetch(`/api/pages/${encodeURIComponent(p.slug)}/archive`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: verifiedAdminPin, archived: !p.archived }),
        });
        if (archRes.ok) fetchAdminStats();
      });
      row.querySelector('.act-del-page').addEventListener('click', async () => {
        if (!confirm(`Hapus link ${p.url}?`)) return;
        const delRes = await fetch(`/api/pages/${encodeURIComponent(p.slug)}`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: verifiedAdminPin }),
        });
        if (delRes.ok) fetchAdminStats();
      });
      listEl.appendChild(row);
    });

    if (pagEl && filtered.length > ADMIN_PAGE_SIZE) {
      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'mini-btn';
      prevBtn.textContent = '‹ Prev';
      prevBtn.disabled = adminPageIndex === 0;
      prevBtn.addEventListener('click', () => {
        if (adminPageIndex > 0) {
          adminPageIndex--;
          renderAdminPagesFiltered();
        }
      });

      const infoSpan = document.createElement('span');
      infoSpan.style.color = '#52525b';
      infoSpan.textContent = `Hal ${adminPageIndex + 1} / ${totalPages} (${filtered.length} link)`;

      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'mini-btn';
      nextBtn.textContent = 'Next ›';
      nextBtn.disabled = adminPageIndex >= totalPages - 1;
      nextBtn.addEventListener('click', () => {
        if (adminPageIndex < totalPages - 1) {
          adminPageIndex++;
          renderAdminPagesFiltered();
        }
      });

      pagEl.appendChild(prevBtn);
      pagEl.appendChild(infoSpan);
      pagEl.appendChild(nextBtn);
    }
  }

  function renderAdminFeedbackList(feedbacks) {
    const fbEl = $('admin-feedback-list');
    const fbCnt = $('admin-feedback-count');
    if (fbCnt) fbCnt.textContent = feedbacks.length;
    if (!fbEl) return;
    fbEl.innerHTML = '';
    if (!feedbacks.length) {
      fbEl.innerHTML = '<p style="font-size:12px;color:#71717a;">Belum ada saran atau kritik masuk.</p>';
      return;
    }
    feedbacks.forEach((fb) => {
      const row = document.createElement('div');
      row.className = 'project-row';
      const dateStr = fb.createdAt ? new Date(fb.createdAt).toLocaleString('id-ID') : '';
      row.innerHTML = `
        <div class="project-meta">
          <p class="project-title">${escapeHtml(fb.name || 'Anonim')} <span style="font-size:10px;background:#FDF0B2;border:1px solid #1a1a1a;padding:1px 6px;border-radius:999px;margin-left:4px;">${escapeHtml(fb.category || 'Saran')}</span></p>
          <div class="project-sub" style="white-space:normal;color:#1a1a1a;margin-top:3px;">${escapeHtml(fb.message)}</div>
          <div class="project-sub">${escapeHtml(dateStr)}</div>
        </div>
        <div class="project-actions">
          <button type="button" class="mini-btn danger act-del-fb">Hapus</button>
        </div>
      `;
      row.querySelector('.act-del-fb').addEventListener('click', async () => {
        const delRes = await fetch(`/api/feedback/${encodeURIComponent(fb.id)}`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: verifiedAdminPin }),
        });
        if (delRes.ok) fetchAdminStats();
      });
      fbEl.appendChild(row);
    });
  }

  async function fetchAdminStats() {
    const listEl = $('admin-pages-list');
    const sumEl = $('admin-creations-summary');
    const cntEl = $('admin-pages-count');
    const lbEl = $('admin-theme-leaderboard');
    const tabsEl = $('admin-monitor-tabs');
    if (!listEl || !verifiedAdminPin) return;
    listEl.innerHTML = '<p style="font-size:12px;color:#71717a;">Memuat data...</p>';

    try {
      const res = await fetch('/api/admin/stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: verifiedAdminPin }),
      });
      const data = await res.json();
      if (!res.ok) return;

      cachedAdminPages = data.pages || [];
      const creations = data.creations || [];
      if (cntEl) cntEl.textContent = cachedAdminPages.length;
      if (sumEl) {
        const usedMb = ((data.storageBytes || 0) / (1024 * 1024)).toFixed(2);
        sumEl.textContent = `Online: ${data.onlineNow || 0} • Pengunjung: ${data.totalVisits || 0} • Create: ${creations.length} • Link: ${cachedAdminPages.length} • Storage D1: ${usedMb} MB / 5 GB`;
      }
      if ($('adm-bot-ch')) $('adm-bot-ch').textContent = siteSettings.channelHandle || '@kurapzka';
      fetch('/api/admin/bot/stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: verifiedAdminPin }),
      })
        .then((r) => r.json())
        .then((b) => {
          if ($('adm-bot-users-count')) $('adm-bot-users-count').textContent = String(b.totalUsers || 0);
        })
        .catch(() => {});
      renderAdminFeedbackList(data.feedbacks || []);

      // Compute popularity per theme (sorted most popular first)
      const counts = {};
      cachedAdminPages.forEach((p) => {
        const key = p.template || 'y2k';
        if (!counts[key]) counts[key] = { published: 0, creates: 0 };
        counts[key].published += 1;
      });
      creations.forEach((c) => {
        const key = c.templateId || 'y2k';
        if (!counts[key]) counts[key] = { published: 0, creates: 0 };
        counts[key].creates += 1;
      });

      const sortedThemes = Object.entries(counts).sort(
        (a, b) => b[1].published + b[1].creates - (a[1].published + a[1].creates)
      );

      if (lbEl) {
        lbEl.innerHTML = '';
        sortedThemes.forEach(([tplId, stat], idx) => {
          const badge = document.createElement('span');
          badge.style.cssText =
            idx === 0
              ? 'font-size:11px;font-weight:700;background:#FDF0B2;border:1.5px solid #1a1a1a;padding:3px 9px;border-radius:999px;'
              : 'font-size:11px;font-weight:600;background:#f4f4f5;border:1px solid #d4d4d8;padding:3px 9px;border-radius:999px;';
          badge.textContent = `${idx === 0 ? '👑 ' : ''}${tplId}: ${stat.published} link / ${stat.creates} create`;
          lbEl.appendChild(badge);
        });
      }

      if (tabsEl) {
        tabsEl.innerHTML = '';
        const activeCount = cachedAdminPages.filter((p) => !p.archived).length;
        const archivedCount = cachedAdminPages.filter((p) => p.archived).length;
        const filterKeys = ['all', ...sortedThemes.map(([k]) => k), 'archived'];
        filterKeys.forEach((key) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `mini-btn ${activeMonitorFilter === key ? 'primary' : ''}`;
          btn.textContent =
            key === 'all'
              ? `Aktif (${activeCount})`
              : key === 'archived'
                ? `Arsip (${archivedCount})`
                : `${key} (${counts[key]?.published || 0})`;
          btn.addEventListener('click', () => {
            activeMonitorFilter = key;
            adminPageIndex = 0;
            tabsEl.querySelectorAll('button').forEach((b) => b.classList.remove('primary'));
            btn.classList.add('primary');
            renderAdminPagesFiltered();
          });
          tabsEl.appendChild(btn);
        });
      }

      renderAdminPagesFiltered();
    } catch {
      listEl.innerHTML = '<p style="font-size:12px;color:#b91c1c;">Gagal memuat data.</p>';
    }
  }

  function setAdminUnlocked(unlocked) {
    $('admin-lock-screen').classList.toggle('hidden', unlocked);
    $('admin-content').classList.toggle('hidden', !unlocked);
    if (!unlocked) {
      verifiedAdminPin = '';
      $('inp-admin-pin').value = '';
      window.__renderAdminTurnstile?.();
    } else {
      fetchAdminStats();
    }
  }

  $('admin-pages-search')?.addEventListener('input', (e) => {
    adminSearchQuery = e.target.value;
    adminPageIndex = 0;
    renderAdminPagesFiltered();
  });

  $('admin-refresh-stats-btn')?.addEventListener('click', fetchAdminStats);

  let admHumanToken = '';
  let fbHumanToken = '';

  async function loadHumanChallenge(qElId, ansElId, setToken) {
    if ($(qElId)) $(qElId).textContent = '...';
    if ($(ansElId)) $(ansElId).value = '';
    try {
      const res = await fetch('/api/human/challenge');
      const data = await res.json();
      if (res.ok && data.token) {
        setToken(data.token);
        if ($(qElId)) $(qElId).textContent = data.question;
      }
    } catch {
      if ($(qElId)) $(qElId).textContent = 'Error';
    }
  }

  $('adm-human-refresh')?.addEventListener('click', () => {
    loadHumanChallenge('adm-human-q', 'adm-human-ans', (t) => (admHumanToken = t));
  });
  $('fb-human-refresh')?.addEventListener('click', () => {
    loadHumanChallenge('fb-human-q', 'fb-human-ans', (t) => (fbHumanToken = t));
  });

  async function tryUnlockAdmin() {
    const pin = $('inp-admin-pin').value.trim();
    const humanAnswer = $('adm-human-ans')?.value.trim() || '';
    const errEl = $('admin-lock-error');
    const btn = $('admin-unlock-btn');
    if (!pin) {
      errEl.textContent = 'Masukkan password terlebih dahulu.';
      return;
    }
    if (!humanAnswer) {
      errEl.textContent = 'Isi jawaban anti-robot terlebih dahulu.';
      return;
    }
    btn.disabled = true;
    btn.textContent = 'Memeriksa...';
    errEl.textContent = '';
    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin, humanToken: admHumanToken, humanAnswer }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        errEl.textContent = data.error || 'Password salah.';
        loadHumanChallenge('adm-human-q', 'adm-human-ans', (t) => (admHumanToken = t));
        return;
      }
      verifiedAdminPin = pin;
      setAdminUnlocked(true);
    } catch {
      errEl.textContent = 'Gagal memeriksa password.';
      loadHumanChallenge('adm-human-q', 'adm-human-ans', (t) => (admHumanToken = t));
    } finally {
      btn.disabled = false;
      btn.textContent = 'Buka Admin';
    }
  }

  window.__renderAdminTurnstile = () => {
    loadHumanChallenge('adm-human-q', 'adm-human-ans', (t) => (admHumanToken = t));
  };

  $('open-admin-btn')?.addEventListener('click', () => {
    $('admin-status-msg').textContent = '';
    $('admin-lock-error').textContent = '';
    setAdminUnlocked(Boolean(verifiedAdminPin));
    $('admin-modal').classList.remove('hidden');
    if (!verifiedAdminPin) {
      window.__renderAdminTurnstile();
    }
  });
  $('admin-unlock-btn').addEventListener('click', tryUnlockAdmin);
  $('inp-admin-pin').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') tryUnlockAdmin();
  });
  $('admin-lock-btn')?.addEventListener('click', () => setAdminUnlocked(false));
  document.querySelectorAll('.admin-cat-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-admin-tab');
      document.querySelectorAll('.admin-cat-btn').forEach((b) => b.classList.remove('primary'));
      btn.classList.add('primary');
      document.querySelectorAll('.admin-pane').forEach((pane) => {
        pane.classList.toggle('hidden', pane.id !== targetId);
      });
    });
  });
  $('close-admin-btn')?.addEventListener('click', () => {
    if (window.__ADMIN_PAGE__) {
      window.location.href = '/';
    } else {
      $('admin-modal').classList.add('hidden');
    }
  });
  $('admin-modal')?.addEventListener('click', (e) => {
    if (!window.__ADMIN_PAGE__ && e.target.id === 'admin-modal') $('admin-modal').classList.add('hidden');
  });

  // Join Channel Gate Modal Events
  $('close-join-gate-btn')?.addEventListener('click', () => {
    $('join-gate-modal').classList.add('hidden');
    pendingCreateTpl = null;
  });
  $('join-channel-link')?.addEventListener('click', () => {
    $('confirm-join-btn').disabled = false;
  });
  $('confirm-join-btn')?.addEventListener('click', async () => {
    localStorage.setItem(JOINED_KEY, '1');
    $('join-gate-modal').classList.add('hidden');
    if (pendingCreateTpl) {
      const fn = pendingCreateTpl;
      pendingCreateTpl = null;
      await fn();
    }
  });

  function setQrisPreview(val) {
    const inp = $('inp-set-qris');
    const prev = $('qris-set-preview');
    if (inp) inp.value = val || '';
    if (prev) {
      if (val) {
        prev.src = val;
        prev.classList.remove('hidden');
      } else {
        prev.src = '';
        prev.classList.add('hidden');
      }
    }
  }

  $('file-set-qris')?.addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (f && f.type.startsWith('image/')) readFileAsDataUrl(f, setQrisPreview);
  });
  $('inp-set-qris')?.addEventListener('input', (e) => setQrisPreview(e.target.value.trim()));
  const qrisDrop = $('qris-dropzone');
  if (qrisDrop) {
    qrisDrop.addEventListener('click', () => $('file-set-qris')?.click());
    qrisDrop.addEventListener('dragover', (e) => {
      e.preventDefault();
      qrisDrop.style.borderColor = '#ff3e9d';
      qrisDrop.style.background = '#fff0f7';
    });
    qrisDrop.addEventListener('dragleave', () => {
      qrisDrop.style.borderColor = '#d4d4d8';
      qrisDrop.style.background = '#fafafa';
    });
    qrisDrop.addEventListener('drop', (e) => {
      e.preventDefault();
      qrisDrop.style.borderColor = '#d4d4d8';
      qrisDrop.style.background = '#fafafa';
      const f = e.dataTransfer?.files?.[0];
      if (f && f.type.startsWith('image/')) readFileAsDataUrl(f, setQrisPreview);
    });
    qrisDrop.addEventListener('paste', (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          e.preventDefault();
          e.stopPropagation();
          readFileAsDataUrl(item.getAsFile(), setQrisPreview);
          break;
        }
      }
    });
  }

  // Donasi / Hapus WM QRIS Modal
  function openQrisModal(mode) {
    const titleEl = $('donate-modal-title');
    const subEl = $('donate-modal-sub');
    const txt = $('donate-modal-text');
    const box = $('donate-qris-box');
    const empty = $('donate-qris-empty');
    const img = $('donate-qris-img');
    const dl = $('download-qris-btn');
    const tgBtn = $('donate-confirm-tg');

    if (mode === 'nowm') {
      if (titleEl) titleEl.textContent = 'Hapus Watermark (Rp2.000 / Link)';
      if (subEl) subEl.textContent = 'Cara bayar via QRIS untuk 1 link pilihan';
      if (txt) {
        txt.innerHTML =
          '<div style="text-align:left;background:#fff5fa;border:1.5px solid #1a1a1a;border-radius:10px;padding:10px 12px;font-size:12px;line-height:1.55;">' +
          '<strong>Langkah Hapus Watermark:</strong><br>' +
          '1. Scan QRIS di bawah ini sebesar <strong>Rp2.000</strong> (untuk 1 link).<br>' +
          '2. Screenshot bukti bayar + salin link <code>/s/slug</code> kamu.<br>' +
          '3. Kirim ke Telegram <strong>' + escapeHtml(ownerHandle) + '</strong> agar watermark dihapus.' +
          '</div>';
      }
      if (tgBtn) tgBtn.textContent = `Kirim Bukti Bayar ke ${ownerHandle} ↗`;
    } else {
      if (titleEl) titleEl.textContent = 'Donasi QRIS';
      if (subEl) subEl.textContent = `Support ${ownerHandle} & Duo Space`;
      if (txt) txt.textContent = siteSettings.donateText || 'Makasih banyak sudah support Duo Space! Scan QRIS di bawah ini ya ✨';
      if (tgBtn) tgBtn.textContent = `Konfirmasi / Request via Telegram ↗`;
    }

    if (siteSettings.qrisImage) {
      if (img) img.src = siteSettings.qrisImage;
      if (dl) dl.href = siteSettings.qrisImage;
      box?.classList.remove('hidden');
      empty?.classList.add('hidden');
    } else {
      box?.classList.add('hidden');
      empty?.classList.remove('hidden');
    }
    $('donate-modal')?.classList.remove('hidden');
  }

  $('open-donate-btn')?.addEventListener('click', () => openQrisModal('donate'));
  $('close-donate-btn')?.addEventListener('click', () => $('donate-modal')?.classList.add('hidden'));
  $('donate-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'donate-modal') $('donate-modal').classList.add('hidden');
  });
  $('post-pub-donate-btn')?.addEventListener('click', () => openQrisModal('nowm'));
  $('home-vip-qris-btn')?.addEventListener('click', () => openQrisModal('nowm'));
  const ownerHandle = siteSettings.ownerHandle || '@bujajg';
  const ownerClean = ownerHandle.replace(/^@/, '');
  if ($('pub-owner-handle')) $('pub-owner-handle').textContent = ownerHandle;
  if ($('post-pub-custom-tg')) $('post-pub-custom-tg').href = `https://t.me/${ownerClean}`;
  if ($('home-vip-custom-tg')) $('home-vip-custom-tg').href = `https://t.me/${ownerClean}?text=${encodeURIComponent('Halo kak, aku mau request Custom Web (5k-20k):')}`;
  if ($('donate-confirm-tg')) $('donate-confirm-tg').href = `https://t.me/${ownerClean}?text=${encodeURIComponent('Halo kak, aku mau konfirmasi QRIS Hapus WM (2k) / Custom Web:')}`;

  // Save Site & Watermark Settings
  $('save-settings-btn')?.addEventListener('click', async () => {
    const statusEl = $('admin-settings-msg');
    const pin = verifiedAdminPin || $('inp-admin-pin').value.trim();
    const payload = {
      pin,
      ownerHandle: $('inp-set-owner').value.trim(),
      channelHandle: $('inp-set-channel').value.trim(),
      channelUrl: $('inp-set-url').value.trim(),
      requireJoin: $('inp-set-reqjoin').checked,
      donateText: $('inp-set-donatetext')?.value.trim() || '',
      qrisImage: $('inp-set-qris')?.value.trim() || '',
      tgBotToken: $('inp-set-bottoken')?.value.trim() || '',
    };
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        statusEl.textContent = data.error || 'Gagal menyimpan settings.';
        statusEl.className = 'slug-status is-err';
        return;
      }
      siteSettings = data.settings;
      renderWatermarkPill();
      statusEl.textContent = 'Settings tersimpan!';
      statusEl.className = 'slug-status is-ok';
    } catch {
      statusEl.textContent = 'Gagal menghubungi server.';
      statusEl.className = 'slug-status is-err';
    }
  });

  function setTplCover(val) {
    const inp = $('inp-tpl-cover');
    const prev = $('tpl-cover-preview');
    if (inp) inp.value = val || '';
    if (prev) {
      if (val) {
        prev.src = val;
        prev.classList.remove('hidden');
      } else {
        prev.src = '';
        prev.classList.add('hidden');
      }
    }
  }

  function handleCoverImageFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    readFileAsDataUrl(file, (d) => setTplCover(d));
  }

  $('file-tpl-cover')?.addEventListener('change', (e) => {
    handleCoverImageFile(e.target.files[0]);
  });

  $('inp-tpl-cover')?.addEventListener('input', (e) => {
    setTplCover(e.target.value.trim());
  });

  const coverDropzone = $('tpl-cover-dropzone');
  if (coverDropzone) {
    coverDropzone.addEventListener('click', () => $('file-tpl-cover')?.click());
    coverDropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      coverDropzone.style.borderColor = '#ff3e9d';
      coverDropzone.style.background = '#fff0f7';
    });
    coverDropzone.addEventListener('dragleave', () => {
      coverDropzone.style.borderColor = '#d4d4d8';
      coverDropzone.style.background = '#fafafa';
    });
    coverDropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      coverDropzone.style.borderColor = '#d4d4d8';
      coverDropzone.style.background = '#fafafa';
      const file = e.dataTransfer?.files?.[0];
      if (file) handleCoverImageFile(file);
    });
  }

  $('admin-modal')?.addEventListener('paste', (e) => {
    if ($('admin-content')?.classList.contains('hidden')) return;
    if (document.activeElement?.id === 'inp-tpl-html') return;
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        handleCoverImageFile(item.getAsFile());
        break;
      }
    }
  });
  $('file-tpl-html').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => ($('inp-tpl-html').value = reader.result);
    reader.readAsText(file);
  });

  $('add-gallery-cat-btn')?.addEventListener('click', async () => {
    const inp = $('inp-new-gallery-cat');
    const val = inp?.value.trim();
    if (!val) return;
    const cats = Array.isArray(siteSettings.galleryCategories) && siteSettings.galleryCategories.length
      ? [...siteSettings.galleryCategories]
      : ['Bucin', 'Birthday', 'Price List', 'RNK'];
    if (!cats.includes(val)) cats.push(val);
    const pin = verifiedAdminPin || $('inp-admin-pin').value.trim();
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin, galleryCategories: cats }),
    });
    if (res.ok) {
      const d = await res.json();
      siteSettings = d.settings;
      if (inp) inp.value = '';
      renderAdminCategoriesManager();
      renderAdminTemplatesList();
      renderHomeCategoryPills();
    }
  });

  $('upload-tpl-btn').addEventListener('click', async () => {
    const pin = $('inp-admin-pin').value.trim();
    const name = $('inp-tpl-name').value.trim();
    const category = $('inp-tpl-category')?.value || 'Bucin';
    const description = $('inp-tpl-desc').value.trim();
    const coverImage = $('inp-tpl-cover').value.trim();
    const html = $('inp-tpl-html').value.trim();
    const statusEl = $('admin-status-msg');

    if (!name || !html) {
      statusEl.textContent = 'Template name and HTML code are required.';
      statusEl.className = 'slug-status is-err';
      return;
    }

    $('upload-tpl-btn').disabled = true;
    $('upload-tpl-btn').textContent = 'Uploading...';

    try {
      const res = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin, name, category, description, coverImage, html }),
      });
      const data = await res.json();
      if (!res.ok) {
        statusEl.textContent = data.error || 'Upload failed.';
        statusEl.className = 'slug-status is-err';
        return;
      }
      $('inp-tpl-name').value = '';
      $('inp-tpl-desc').value = '';
      setTplCover('');
      $('inp-tpl-html').value = '';
      statusEl.textContent = `Uploaded "${data.template.name}"!`;
      statusEl.className = 'slug-status is-ok';
      await fetchTemplates();
    } catch {
      statusEl.textContent = 'Failed to reach upload API.';
      statusEl.className = 'slug-status is-err';
    } finally {
      $('upload-tpl-btn').disabled = false;
      $('upload-tpl-btn').textContent = 'Upload Template';
    }
  });

  // Projects Modal
  $('open-projects-btn').addEventListener('click', openProjectsModal);
  $('close-projects-btn').addEventListener('click', closeProjectsModal);
  $('projects-modal').addEventListener('click', (e) => {
    if (e.target.id === 'projects-modal') closeProjectsModal();
  });
  $('search-projects-inp').addEventListener('input', renderProjectsList);

  // Saran & Kritik Modal
  let showAllPublicFb = false;
  let cachedPublicFb = [];

  function renderPublicFeedbacks() {
    const listEl = $('public-fb-list');
    const countEl = $('public-fb-count');
    if (countEl) countEl.textContent = cachedPublicFb.length;
    if (!listEl) return;
    listEl.innerHTML = '';

    if (!cachedPublicFb.length) {
      listEl.innerHTML = '<p style="font-size:12px;color:#71717a;margin:4px 0;">Belum ada saran atau kritik. Jadilah yang pertama!</p>';
      return;
    }

    const visibleItems = showAllPublicFb ? cachedPublicFb : cachedPublicFb.slice(0, 5);
    visibleItems.forEach((fb) => {
      const row = document.createElement('div');
      row.className = 'project-row';
      row.style.alignItems = 'flex-start';
      const dateStr = fb.createdAt ? new Date(fb.createdAt).toLocaleDateString('id-ID') : '';
      const fullMsg = String(fb.message || '');
      const isLong = fullMsg.length > 110;
      const shortMsg = isLong ? fullMsg.slice(0, 110) + '...' : fullMsg;

      row.innerHTML = `
        <div class="project-meta">
          <p class="project-title">${escapeHtml(fb.name || 'Anonim')} <span style="font-size:10px;background:#FDF0B2;border:1px solid #1a1a1a;padding:1px 6px;border-radius:999px;margin-left:4px;">${escapeHtml(fb.category || 'Saran')}</span> <span style="font-size:10px;color:#a1a1aa;font-weight:500;margin-left:4px;">${escapeHtml(dateStr)}</span></p>
          <div class="project-sub fb-msg-text" style="white-space:normal;color:#1a1a1a;margin-top:4px;line-height:1.45;">${escapeHtml(shortMsg)}</div>
          ${isLong ? '<button type="button" class="mini-btn fb-read-more" style="margin-top:5px;font-size:10.5px;padding:2px 8px;">Baca selengkapnya</button>' : ''}
        </div>
      `;

      if (isLong) {
        let expanded = false;
        const msgEl = row.querySelector('.fb-msg-text');
        const moreBtn = row.querySelector('.fb-read-more');
        moreBtn.addEventListener('click', () => {
          expanded = !expanded;
          msgEl.textContent = expanded ? fullMsg : shortMsg;
          moreBtn.textContent = expanded ? 'Tutup' : 'Baca selengkapnya';
        });
      }
      listEl.appendChild(row);
    });

    if (cachedPublicFb.length > 5) {
      const moreWrap = document.createElement('button');
      moreWrap.type = 'button';
      moreWrap.className = 'mini-btn';
      moreWrap.style.cssText = 'width:100%;margin-top:4px;padding:6px;';
      moreWrap.textContent = showAllPublicFb
        ? 'Tampilkan lebih sedikit ▲'
        : `Tampilkan semua (${cachedPublicFb.length}) ▼`;
      moreWrap.addEventListener('click', () => {
        showAllPublicFb = !showAllPublicFb;
        renderPublicFeedbacks();
      });
      listEl.appendChild(moreWrap);
    }
  }

  async function fetchPublicFeedbacks() {
    try {
      const res = await fetch('/api/feedback');
      const data = await res.json();
      if (res.ok) {
        cachedPublicFb = data.feedbacks || [];
        renderPublicFeedbacks();
      }
    } catch {}
  }

  $('toggle-public-fb-btn')?.addEventListener('click', () => {
    const wrap = $('public-fb-wrap');
    const arrow = $('public-fb-arrow');
    if (!wrap) return;
    const isHidden = wrap.classList.toggle('hidden');
    if (arrow) arrow.textContent = isHidden ? '▼' : '▲';
  });

  $('open-feedback-btn')?.addEventListener('click', () => {
    $('feedback-status-msg').textContent = '';
    $('public-fb-wrap')?.classList.remove('hidden');
    if ($('public-fb-arrow')) $('public-fb-arrow').textContent = '▲';
    showAllPublicFb = false;
    $('feedback-modal').classList.remove('hidden');
    loadHumanChallenge('fb-human-q', 'fb-human-ans', (t) => (fbHumanToken = t));
    fetchPublicFeedbacks();
  });
  $('close-feedback-btn')?.addEventListener('click', () => {
    $('feedback-modal').classList.add('hidden');
  });

  $('adm-bot-setup-btn')?.addEventListener('click', async () => {
    const statusEl = $('adm-bot-setup-msg');
    const pin = verifiedAdminPin || $('inp-admin-pin').value.trim();
    const token = $('adm-bot-token')?.value.trim() || '';
    statusEl.textContent = 'Menyambungkan bot...';
    statusEl.className = 'slug-status';
    try {
      const res = await fetch('/api/admin/bot/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin, tgBotToken: token }),
      });
      const data = await res.json();
      if (!res.ok) {
        statusEl.textContent = data.error || 'Gagal menyambungkan bot.';
        statusEl.className = 'slug-status is-err';
        return;
      }
      statusEl.textContent = `Bot @${data.botUsername} aktif & tersambung! Coba kirim /start ke botnya ✨`;
      statusEl.className = 'slug-status is-ok';
      fetchSiteSettings();
    } catch {
      statusEl.textContent = 'Gagal menghubungi server.';
      statusEl.className = 'slug-status is-err';
    }
  });

  $('adm-bc-send-btn')?.addEventListener('click', async () => {
    const statusEl = $('adm-bc-status');
    const btn = $('adm-bc-send-btn');
    const pin = verifiedAdminPin || $('inp-admin-pin').value.trim();
    const message = $('adm-bc-msg')?.value.trim() || '';
    const buttonText = $('adm-bc-btn-text')?.value.trim() || '';
    const buttonUrl = $('adm-bc-btn-url')?.value.trim() || '';
    if (!message) {
      statusEl.textContent = 'Pesan broadcast tidak boleh kosong!';
      statusEl.className = 'slug-status is-err';
      return;
    }
    btn.disabled = true;
    btn.textContent = 'Mengirim...';
    let offset = 0;
    let totalSent = 0;
    let totalFailed = 0;
    try {
      while (true) {
        const res = await fetch('/api/admin/bot/broadcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin, message, buttonText, buttonUrl, offset, limit: 25 }),
        });
        const data = await res.json();
        if (!res.ok) {
          statusEl.textContent = data.error || 'Gagal mengirim broadcast.';
          statusEl.className = 'slug-status is-err';
          break;
        }
        totalSent += data.sent || 0;
        totalFailed += data.failed || 0;
        statusEl.textContent = `Mengirim ${Math.min(data.nextOffset, data.total)} / ${data.total} user...`;
        statusEl.className = 'slug-status';
        if (data.done) {
          statusEl.textContent = `Selesai! Terkirim: ${totalSent}, Gagal: ${totalFailed} (Total: ${data.total} user).`;
          statusEl.className = 'slug-status is-ok';
          break;
        }
        offset = data.nextOffset;
      }
    } catch {
      statusEl.textContent = 'Terjadi error saat broadcast.';
      statusEl.className = 'slug-status is-err';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Kirim Broadcast Sekarang';
    }
  });
  $('feedback-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'feedback-modal') $('feedback-modal').classList.add('hidden');
  });
  $('send-feedback-btn')?.addEventListener('click', async () => {
    const name = $('inp-fb-name').value.trim();
    const category = $('inp-fb-cat').value;
    const message = $('inp-fb-msg').value.trim();
    const statusEl = $('feedback-status-msg');
    if (!message) {
      statusEl.textContent = 'Tulis pesan saran atau kritik dulu ya.';
      statusEl.className = 'slug-status is-err';
      return;
    }
    const humanAnswer = $('fb-human-ans')?.value.trim() || '';
    if (!humanAnswer) {
      statusEl.textContent = 'Isi jawaban anti-robot dulu ya.';
      statusEl.className = 'slug-status is-err';
      return;
    }
    const btn = $('send-feedback-btn');
    btn.disabled = true;
    btn.textContent = 'Mengirim...';
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, category, message, humanToken: fbHumanToken, humanAnswer }),
      });
      const data = await res.json();
      if (!res.ok) {
        statusEl.textContent = data.error || 'Gagal mengirim masukan.';
        statusEl.className = 'slug-status is-err';
      } else {
        statusEl.textContent = 'Makasih! Saran & kritikmu sudah terkirim ke @bujajg.';
        statusEl.className = 'slug-status is-ok';
        $('inp-fb-msg').value = '';
        await fetchPublicFeedbacks();
      }
      loadHumanChallenge('fb-human-q', 'fb-human-ans', (t) => (fbHumanToken = t));
    } catch {
      statusEl.textContent = 'Koneksi bermasalah, coba lagi ya.';
      statusEl.className = 'slug-status is-err';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Kirim Masukan';
    }
  });

  // Auto-save custom HTML edits notified from iframe templates (e.g. Price List Manager)
  window.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'DUO_SAVE_CUSTOM_HTML') {
      const doc = getEditableRootDoc();
      if (state.customHtml && doc?.documentElement) {
        const clone = doc.documentElement.cloneNode(true);
        stripInlineEditAttrs(clone);
        state.customHtml = '<!DOCTYPE html>\n' + clone.outerHTML;
        saveConfig();
      }
    }
  });

  $('open-iframe-pl-mgr-btn')?.addEventListener('click', () => {
    const doc = getEditableRootDoc();
    const btn = doc?.getElementById('openPlManagerBtn') || doc?.getElementById('openRcManagerBtn');
    if (btn) {
      $('editor-drawer').classList.remove('is-open');
      btn.click();
    }
  });

  $('open-rnk-admin-btn')?.addEventListener('click', openRnkAdminModal);
  [
    'ltv-inp-brand',
    'ltv-inp-tag',
    'ltv-inp-heading',
    'ltv-inp-intro-img',
    'ltv-inp-subtitles',
    'ltv-inp-audio',
    'ltv-inp-hint',
    'ltv-inp-news',
    'ltv-inp-ticker',
    'ltv-inp-showlogo',
    'ltv-inp-question',
    'ltv-inp-yes',
    'ltv-inp-no',
    'ltv-inp-winhead',
    'ltv-inp-winmsg',
  ].forEach((id) => {
    $(id)?.addEventListener('input', () => saveLoveTvChanges());
  });
  bindPinUrlResolver($('ltv-inp-intro-img'), () => saveLoveTvChanges());
  $('ltv-crop-intro-btn')?.addEventListener('click', () => {
    openPhotoCropperFromUrl($('ltv-inp-intro-img')?.value, (d) => {
      $('ltv-inp-intro-img').value = d;
      saveLoveTvChanges();
    });
  });
  $('ltv-file-intro-img')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    openPhotoCropper(file, (d) => {
      $('ltv-inp-intro-img').value = d;
      saveLoveTvChanges();
    });
  });
  $('ltv-file-audio')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 16 * 1024 * 1024) {
      alert(`Ukuran file audio terlalu besar (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maksimal 16 MB ya agar muat saat di-publish!`);
      return;
    }
    readFileAsDataUrl(file, (d) => {
      $('ltv-inp-audio').value = d;
      saveLoveTvChanges();
    });
  });
  $('ltv-add-memory-btn')?.addEventListener('click', () => {
    if (!loveTvState) syncLoveTvInlineInputs();
    if (!loveTvState) return;
    loveTvState.memories.push({
      kicker: `ROMANCE TV • EP ${String(loveTvState.memories.length + 1).padStart(2, '0')}`,
      caption: 'Momen manis kita bersama',
      image: loveTvState.memories[0]?.image || '',
    });
    renderLoveTvMemories();
    saveLoveTvChanges();
  });
  [
    'imess-inp-name',
    'imess-inp-passcode',
    'imess-inp-days',
    'imess-inp-theme',
    'imess-inp-avatar',
    'imess-inp-wallpaper',
    'imess-inp-songtitle',
    'imess-inp-songartist',
    'imess-inp-audio',
    'imess-inp-ftmain',
    'imess-inp-ftpip',
    'imess-inp-pap1',
    'imess-inp-pap2',
    'imess-inp-pap3',
    'imess-inp-openings',
    'imess-inp-ftdialogues',
  ].forEach((id) => {
    $(id)?.addEventListener('input', () => saveImessChanges());
  });
  $('imess-inp-theme')?.addEventListener('change', () => saveImessChanges());
  $('imess-inp-magic')?.addEventListener('change', () => saveImessChanges());
  [
    ['imess-inp-avatar', 'imess-crop-avatar-btn', 'imess-file-avatar'],
    ['imess-inp-wallpaper', 'imess-crop-wallpaper-btn', 'imess-file-wallpaper'],
    ['imess-inp-ftmain', 'imess-crop-ftmain-btn', 'imess-file-ftmain'],
    ['imess-inp-ftpip', 'imess-crop-ftpip-btn', 'imess-file-ftpip'],
    ['imess-inp-pap1', 'imess-crop-pap1-btn', 'imess-file-pap1'],
    ['imess-inp-pap2', 'imess-crop-pap2-btn', 'imess-file-pap2'],
    ['imess-inp-pap3', 'imess-crop-pap3-btn', 'imess-file-pap3'],
  ].forEach(([inpId, cropId, fileId]) => {
    bindPinUrlResolver($(inpId), () => saveImessChanges());
    $(cropId)?.addEventListener('click', () => {
      openPhotoCropperFromUrl($(inpId)?.value, (d) => {
        $(inpId).value = d;
        saveImessChanges();
      });
    });
    $(fileId)?.addEventListener('change', (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      openPhotoCropper(file, (d) => {
        $(inpId).value = d;
        saveImessChanges();
      });
    });
  });
  $('imess-file-audio')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 16 * 1024 * 1024) {
      alert(`Ukuran file audio terlalu besar (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maksimal 16 MB ya agar muat saat di-publish!`);
      return;
    }
    readFileAsDataUrl(file, (d) => {
      $('imess-inp-audio').value = d;
      saveImessChanges();
    });
  });
  $('imess-add-step-btn')?.addEventListener('click', () => {
    if (!imessState) syncImessInlineInputs();
    if (!imessState) return;
    imessState.storySteps = imessState.storySteps || [];
    imessState.storySteps.push({
      me: 'chat kamu di sini',
      them: [{ type: 'text', text: 'balasan dia di sini 🤍' }],
    });
    renderImessSteps();
    saveImessChanges();
  });
  $('imess-add-polaroid-btn')?.addEventListener('click', () => {
    if (!imessState) syncImessInlineInputs();
    if (!imessState) return;
    imessState.polaroids = imessState.polaroids || [];
    imessState.polaroids.push({
      label: 'Our Memory',
      caption: 'Momen favorit kita 🤍',
      image: imessState.avatar || '',
    });
    renderImessPolaroids();
    saveImessChanges();
  });
  $('imess-add-voucher-btn')?.addEventListener('click', () => {
    if (!imessState) syncImessInlineInputs();
    if (!imessState) return;
    imessState.vouchers = imessState.vouchers || [];
    imessState.vouchers.push({
      title: 'Voucher Baru',
      subtitle: 'Berlaku selamanya 🤍',
    });
    renderImessVouchers();
    saveImessChanges();
  });
  $('close-rnk-admin-btn')?.addEventListener('click', () => $('rnk-admin-modal')?.classList.add('hidden'));
  $('rnk-admin-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'rnk-admin-modal') $('rnk-admin-modal').classList.add('hidden');
  });
  document.querySelectorAll('[data-rnk-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-rnk-tab');
      document.querySelectorAll('[data-rnk-tab]').forEach((b) => b.classList.toggle('is-active', b === btn));
      document.querySelectorAll('.rnk-tab-pane').forEach((p) => p.classList.toggle('hidden', p.id !== `rnk-tab-${target}`));
    });
  });
  $('rnk-file-photo')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    openPhotoCropper(file, (d) => {
      $('rnk-inp-photo').value = d;
      const prev = $('rnk-photo-preview');
      if (prev) {
        prev.src = d;
        prev.style.display = 'block';
      }
    });
  });
  $('rnk-inp-photo')?.addEventListener('input', () => {
    const val = $('rnk-inp-photo').value.trim();
    const prev = $('rnk-photo-preview');
    if (prev) {
      prev.src = val;
      prev.style.display = val ? 'block' : 'none';
    }
  });
  $('rnk-save-rev-btn')?.addEventListener('click', handleRnkAdminSaveReview);
  $('rnk-cancel-rev-btn')?.addEventListener('click', resetRnkAdminRevForm);
  $('rnk-clear-all-rev-btn')?.addEventListener('click', () => {
    if (!confirm('Hapus semua review yang ada di daftar ini?')) return;
    rnkAdminState.reviews = [];
    renderRnkAdminReviewsList();
  });
  $('rnk-save-all-btn')?.addEventListener('click', saveRnkAdminChanges);

  // Inline Visual Editor & Image Swap Modal
  $('toggle-inline-edit-btn')?.addEventListener('click', () => {
    applyInlineEditMode(!isInlineEditMode);
  });
  $('close-img-swap-btn')?.addEventListener('click', () => {
    $('img-swap-modal').classList.add('hidden');
    activeSwapImg = null;
  });
  $('img-swap-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'img-swap-modal') {
      $('img-swap-modal').classList.add('hidden');
      activeSwapImg = null;
    }
  });
  $('file-swap-img')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    openPhotoCropper(file, (d) => ($('inp-swap-url').value = d));
  });
  $('swap-crop-btn')?.addEventListener('click', () => {
    openPhotoCropperFromUrl($('inp-swap-url')?.value, (d) => ($('inp-swap-url').value = d));
  });
  $('rnk-crop-btn')?.addEventListener('click', () => {
    openPhotoCropperFromUrl($('rnk-inp-photo')?.value, (d) => {
      $('rnk-inp-photo').value = d;
      const prev = $('rnk-photo-preview');
      if (prev) {
        prev.src = d;
        prev.style.display = 'block';
      }
    });
  });
  $('btn-crop-photo-1')?.addEventListener('click', () => {
    openPhotoCropperFromUrl($('inp-photo-single')?.value, (d) => {
      $('inp-photo-single').value = d;
      state.profile.photoSingle = d;
      saveConfig();
      renderView();
    });
  });
  $('btn-crop-photo-2')?.addEventListener('click', () => {
    openPhotoCropperFromUrl($('inp-photo-p2')?.value, (d) => {
      $('inp-photo-p2').value = d;
      state.profile.photoP2 = d;
      saveConfig();
      renderView();
    });
  });
  $('btn-crop-photo-3')?.addEventListener('click', () => {
    openPhotoCropperFromUrl($('inp-photo-p3')?.value, (d) => {
      $('inp-photo-p3').value = d;
      state.profile.photoP3 = d;
      saveConfig();
      renderView();
    });
  });
  $('btn-crop-photo-4')?.addEventListener('click', () => {
    openPhotoCropperFromUrl($('inp-photo-p4')?.value, (d) => {
      $('inp-photo-p4').value = d;
      state.profile.photoP4 = d;
      saveConfig();
      renderView();
    });
  });

  $('apply-img-swap-btn')?.addEventListener('click', async () => {
    let url = $('inp-swap-url').value.trim();
    if (isPinterestPageUrl(url)) {
      $('apply-img-swap-btn').disabled = true;
      $('apply-img-swap-btn').textContent = 'Mengambil gambar...';
      url = await resolvePinImageUrl(url);
      $('inp-swap-url').value = url;
      $('apply-img-swap-btn').disabled = false;
      $('apply-img-swap-btn').textContent = 'Apply Image';
    }
    if (activeSwapImg && url) {
      if (activeSwapImg.tagName.toLowerCase() === 'image') {
        activeSwapImg.setAttribute('href', url);
        const doc = getEditableRootDoc();
        const pIdx = activeSwapImg.getAttribute('data-puzzle-idx');
        const stageEl = doc?.getElementById('puzzleStage');
        if (stageEl && pIdx !== null) {
          let arr = [];
          try { arr = JSON.parse(stageEl.dataset.photos || '[]'); } catch (_) {}
          if (arr.length !== 4) arr = [
            state.profile.photoSingle,
            state.profile.photoP2,
            state.profile.photoP3 || DEFAULT_CONFIG.profile.photoP3,
            state.profile.photoP4 || DEFAULT_CONFIG.profile.photoP4,
          ];
          arr[Number(pIdx)] = url;
          stageEl.dataset.photos = JSON.stringify(arr);
        }
      } else {
        activeSwapImg.src = url;
      }
      const doc = getEditableRootDoc();
      if (state.customHtml && doc?.documentElement) {
        const clone = doc.documentElement.cloneNode(true);
        stripInlineEditAttrs(clone);
        state.customHtml = '<!DOCTYPE html>\n' + clone.outerHTML;
        saveConfig();
      }
    }
    $('img-swap-modal').classList.add('hidden');
    activeSwapImg = null;
  });

  // Preview & Editor Drawer
  $('toggle-preview-btn').addEventListener('click', () => {
    if (isInlineEditMode) applyInlineEditMode(false);
    isPreviewMode = true;
    $('editor-drawer').classList.remove('is-open');
    renderView();
  });

  $('exit-preview-btn').addEventListener('click', () => {
    if (isTemplatePreviewOnly) {
      isTemplatePreviewOnly = false;
      isPreviewMode = false;
      showHomeGallery();
    } else {
      isPreviewMode = false;
      renderView();
    }
  });

  $('open-editor-btn').addEventListener('click', () => {
    syncEditorInputs();
    $('editor-drawer').classList.add('is-open');
    $('editor-drawer').setAttribute('aria-hidden', 'false');
  });

  $('close-editor-btn').addEventListener('click', () => {
    $('editor-drawer').classList.remove('is-open');
    $('editor-drawer').setAttribute('aria-hidden', 'true');
  });

  document.querySelectorAll('.tab-btn').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
      tab.classList.add('active');
      $(tab.dataset.tab).classList.add('active');
    });
  });

  const bindVal = (id, setter) => {
    const el = $(id);
    const evt = el.type === 'date' ? 'change' : 'input';
    el.addEventListener(evt, () => {
      setter(el.value);
      saveConfig();
      renderView();
    });
  };

  bindVal('inp-photo-single', (v) => (state.profile.photoSingle = v || DEFAULT_CONFIG.profile.photoSingle));
  bindPinUrlResolver($('inp-photo-single'), (v) => { state.profile.photoSingle = v; saveConfig(); renderView(); });
  $('file-photo-single').addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    openPhotoCropper(file, (d) => {
      state.profile.photoSingle = d;
      saveConfig();
      renderView();
    });
  });

  if ($('inp-photo-p2')) {
    bindVal('inp-photo-p2', (v) => (state.profile.photoP2 = v || DEFAULT_CONFIG.profile.photoP2));
    bindPinUrlResolver($('inp-photo-p2'), (v) => { state.profile.photoP2 = v; saveConfig(); renderView(); });
  }
  $('file-photo-p2')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    openPhotoCropper(file, (d) => {
      state.profile.photoP2 = d;
      saveConfig();
      renderView();
    });
  });

  if ($('inp-photo-p3')) {
    bindVal('inp-photo-p3', (v) => (state.profile.photoP3 = v || DEFAULT_CONFIG.profile.photoP3));
    bindPinUrlResolver($('inp-photo-p3'), (v) => { state.profile.photoP3 = v; saveConfig(); renderView(); });
  }
  $('file-photo-p3')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    openPhotoCropper(file, (d) => {
      state.profile.photoP3 = d;
      saveConfig();
      renderView();
    });
  });

  if ($('inp-photo-p4')) {
    bindVal('inp-photo-p4', (v) => (state.profile.photoP4 = v || DEFAULT_CONFIG.profile.photoP4));
    bindPinUrlResolver($('inp-photo-p4'), (v) => { state.profile.photoP4 = v; saveConfig(); renderView(); });
  }
  bindPinUrlResolver($('rnk-inp-photo'), (v) => {
    const prev = $('rnk-photo-preview');
    if (prev) { prev.src = v; prev.style.display = 'block'; }
  });
  bindPinUrlResolver($('inp-swap-url'));
  $('file-photo-p4')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    openPhotoCropper(file, (d) => {
      state.profile.photoP4 = d;
      saveConfig();
      renderView();
    });
  });

  bindVal('inp-date-label', (v) => (state.profile.dateLabel = v));
  bindVal('inp-p2-name', (v) => (state.profile.p2Name = v));
  bindVal('inp-start-date', (v) => (state.profile.startDate = v));
  bindVal('inp-tagline', (v) => (state.profile.tagline = v));
  if ($('inp-mine-tg')) bindVal('inp-mine-tg', (v) => (state.profile.mineTg = v));
  if ($('inp-pl-channel')) bindVal('inp-pl-channel', (v) => (state.profile.plChannel = v));

  bindVal('inp-note-title', (v) => (state.note.title = v));
  bindVal('inp-note-body', (v) => (state.note.body = v));

  bindVal('inp-music-song', (v) => (state.music.song = v));
  bindVal('inp-music-artist', (v) => (state.music.artist = v));
  bindVal('inp-music-audio', (v) => (state.music.audioUrl = v));
  $('file-music-audio').addEventListener('change', (e) => {
    readFileAsDataUrl(e.target.files[0], (d) => {
      state.music.audioUrl = d;
      saveConfig();
      renderView();
    });
  });

  bindVal('inp-qa-title', (v) => (state.qa.title = v));

  $('add-qa-btn').addEventListener('click', () => {
    state.qa.items.push({ q: `#${state.qa.items.length + 1}`, a: 'Write something short and honest.' });
    saveConfig();
    renderView();
    renderEditorRepeaters();
  });

  $('add-bucket-btn')?.addEventListener('click', () => {
    state.bucket.push('New bucket list item');
    saveConfig();
    renderView();
    renderEditorRepeaters();
  });

  $('add-coupon-btn')?.addEventListener('click', () => {
    state.coupons.push({ title: 'New Love Coupon', code: 'CODE: SWEET' });
    saveConfig();
    renderView();
    renderEditorRepeaters();
  });

  $('gen-slug-btn').addEventListener('click', () => {
    $('inp-publish-slug').value = generateRandomCode();
    $('slug-status-msg').textContent = '';
  });

  $('publish-btn').addEventListener('click', publishPage);

  $('copy-published-btn').addEventListener('click', () => {
    const val = $('published-url-box').value;
    if (!val) return;
    navigator.clipboard?.writeText(val);
    $('copy-published-btn').textContent = 'Copied!';
    setTimeout(() => ($('copy-published-btn').textContent = 'Copy'), 1500);
  });

  $('copy-edit-url-btn')?.addEventListener('click', () => {
    const val = $('edit-url-box')?.value;
    if (!val) return;
    navigator.clipboard?.writeText(val);
    $('copy-edit-url-btn').textContent = 'Copied!';
    setTimeout(() => ($('copy-edit-url-btn').textContent = 'Copy'), 1500);
  });

  $('reset-default-btn')?.addEventListener('click', () => {
    if (!confirm('Reset current archive content back to default?')) return;
    state = deepClone(DEFAULT_CONFIG);
    saveConfig();
    renderView();
    syncEditorInputs();
  });
}

function startPresencePing() {
  let sid = sessionStorage.getItem('duo_sid');
  let isNew = false;
  if (!sid) {
    sid = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    sessionStorage.setItem('duo_sid', sid);
    isNew = true;
  }
  const sendPing = (first) => {
    fetch('/api/ping', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sid, isNew: first }),
    }).catch(() => {});
  };
  sendPing(isNew);
  window.setInterval(() => {
    if (!document.hidden) sendPing(false);
  }, 180000);
}

function getRnkTemplateRefs(doc, tpl) {
  if (!doc) return {};
  if (tpl === 'rnk-scrapbook') {
    return {
      titleEl: doc.querySelector('header h1'),
      subtitleEl: doc.querySelector('header p'),
      bioEl: doc.querySelector('main section:first-child .bg-creamLight.border-2'),
      photoEl: doc.querySelector('main section:first-child img'),
    };
  }
  if (tpl === 'rnk-hotpink') {
    return {
      titleEl: doc.querySelector('header h1'),
      subtitleEl: doc.querySelector('header p'),
      bioEl: null,
      photoEl: doc.querySelector('.oval-frame img'),
    };
  }
  return {
    titleEl: doc.querySelector('header h1'),
    subtitleEl: doc.querySelector('header p'),
    bioEl: doc.querySelector('.banner-gradient span'),
    photoEl: doc.querySelector('header img'),
  };
}

let rnkAdminState = { allowVisitorDelete: false, adminPin: '', reviews: [] };

function openRnkAdminModal() {
  const doc = getEditableRootDoc();
  const tpl = state.customTemplateId || '';
  if (!doc || !tpl.startsWith('rnk-')) return;

  const refs = getRnkTemplateRefs(doc, tpl);
  $('rnk-inp-title').value = refs.titleEl ? refs.titleEl.textContent.trim() : '';
  $('rnk-inp-subtitle').value = refs.subtitleEl ? refs.subtitleEl.textContent.trim() : '';
  $('rnk-grp-bio').classList.toggle('hidden', !refs.bioEl);
  $('rnk-inp-bio').value = refs.bioEl ? refs.bioEl.textContent.trim() : '';

  const photoSrc = refs.photoEl ? (refs.photoEl.getAttribute('src') || '') : '';
  $('rnk-inp-photo').value = photoSrc;
  const prev = $('rnk-photo-preview');
  if (prev) {
    prev.src = photoSrc;
    prev.style.display = photoSrc ? 'block' : 'none';
  }

  let cfg = { allowVisitorDelete: false, adminPin: '', reviews: [] };
  try {
    const cfgEl = doc.getElementById('rnk-config-data');
    if (cfgEl && cfgEl.textContent.trim()) cfg = JSON.parse(cfgEl.textContent);
  } catch (_) {}

  rnkAdminState = {
    allowVisitorDelete: !!cfg.allowVisitorDelete,
    adminPin: String(cfg.adminPin ?? '1234'),
    reviews: Array.isArray(cfg.reviews) ? deepClone(cfg.reviews) : [],
  };

  $('rnk-chk-visitor-del').checked = rnkAdminState.allowVisitorDelete;
  $('rnk-inp-pin').value = rnkAdminState.adminPin;

  resetRnkAdminRevForm();
  renderRnkAdminReviewsList();
  $('editor-drawer')?.classList.remove('is-open');
  $('rnk-admin-modal')?.classList.remove('hidden');
}

function resetRnkAdminRevForm() {
  $('rnk-edit-rev-id').value = '';
  $('rnk-rev-form-title').textContent = '+ Tambah Review Baru';
  $('rnk-rev-name').value = '';
  $('rnk-rev-rating').value = '5';
  $('rnk-rev-tag').value = '';
  $('rnk-rev-time').value = 'Baru saja';
  $('rnk-rev-likes').value = '0';
  $('rnk-rev-comment').value = '';
  $('rnk-save-rev-btn').textContent = 'Tambah Review';
  $('rnk-cancel-rev-btn').classList.add('hidden');
}

function handleRnkAdminSaveReview() {
  const name = $('rnk-rev-name').value.trim() || 'Anonim';
  const rating = Math.max(1, Math.min(5, parseInt($('rnk-rev-rating').value || '5', 10)));
  const tag = $('rnk-rev-tag').value.trim();
  const time = $('rnk-rev-time').value.trim() || 'Baru saja';
  const likes = Math.max(0, parseInt($('rnk-rev-likes').value || '0', 10));
  const comment = $('rnk-rev-comment').value.trim();
  if (!comment) {
    alert('Isi komentar review tidak boleh kosong.');
    return;
  }

  const editId = $('rnk-edit-rev-id').value;
  if (editId) {
    const idx = rnkAdminState.reviews.findIndex((r) => String(r.id) === String(editId));
    if (idx !== -1) {
      rnkAdminState.reviews[idx] = {
        ...rnkAdminState.reviews[idx],
        name,
        rating,
        tag,
        time,
        likes,
        comment,
      };
    }
  } else {
    rnkAdminState.reviews.unshift({
      id: Date.now(),
      name,
      time,
      rating,
      tag,
      comment,
      likes,
      liked: false,
    });
  }

  resetRnkAdminRevForm();
  renderRnkAdminReviewsList();
}

function renderRnkAdminReviewsList() {
  const listEl = $('rnk-reviews-admin-list');
  $('rnk-rev-count').textContent = String(rnkAdminState.reviews.length);
  if (!listEl) return;

  if (rnkAdminState.reviews.length === 0) {
    listEl.innerHTML = '<p style="font-size:12.5px;color:#71717a;text-align:center;padding:14px;">Belum ada review. Tambahkan di form atas!</p>';
    return;
  }

  listEl.innerHTML = '';
  rnkAdminState.reviews.forEach((rev) => {
    const row = document.createElement('div');
    row.className = 'project-row';
    const stars = '★'.repeat(rev.rating || 5) + '☆'.repeat(5 - (rev.rating || 5));
    row.innerHTML = `
      <div class="project-meta" style="min-width:0;">
        <p class="project-title" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span>${escapeHtml(rev.name || 'Anonim')}</span>
          <span style="color:#ff3e9d;font-size:11px;">${stars}</span>
          ${rev.tag ? `<span class="project-slug-pill" style="font-size:10px;">${escapeHtml(rev.tag)}</span>` : ''}
        </p>
        <div class="project-sub" style="white-space:normal;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(rev.comment || '')}</div>
      </div>
      <div class="project-actions" style="flex-shrink:0;">
        <button type="button" class="mini-btn rnk-edit-btn">Edit</button>
        <button type="button" class="mini-btn danger rnk-del-btn">Hapus</button>
      </div>
    `;
    row.querySelector('.rnk-edit-btn').addEventListener('click', () => {
      $('rnk-edit-rev-id').value = String(rev.id);
      $('rnk-rev-form-title').textContent = `✎ Edit Review: ${rev.name}`;
      $('rnk-rev-name').value = rev.name || '';
      $('rnk-rev-rating').value = String(rev.rating || 5);
      $('rnk-rev-tag').value = rev.tag || '';
      $('rnk-rev-time').value = rev.time || '';
      $('rnk-rev-likes').value = String(rev.likes || 0);
      $('rnk-rev-comment').value = rev.comment || '';
      $('rnk-save-rev-btn').textContent = 'Simpan Edit';
      $('rnk-cancel-rev-btn').classList.remove('hidden');
    });
    row.querySelector('.rnk-del-btn').addEventListener('click', () => {
      rnkAdminState.reviews = rnkAdminState.reviews.filter((r) => String(r.id) !== String(rev.id));
      renderRnkAdminReviewsList();
    });
    listEl.appendChild(row);
  });
}

function saveRnkAdminChanges() {
  const doc = getEditableRootDoc();
  const tpl = state.customTemplateId || '';
  if (!doc || !tpl.startsWith('rnk-')) return;

  const refs = getRnkTemplateRefs(doc, tpl);
  const titleVal = $('rnk-inp-title').value.trim();
  const subtitleVal = $('rnk-inp-subtitle').value.trim();
  const bioVal = $('rnk-inp-bio').value.trim();
  const photoVal = $('rnk-inp-photo').value.trim();

  if (refs.titleEl && titleVal) refs.titleEl.textContent = titleVal;
  if (refs.subtitleEl && subtitleVal) refs.subtitleEl.textContent = subtitleVal;
  if (refs.bioEl && bioVal) refs.bioEl.textContent = bioVal;
  if (refs.photoEl && photoVal) refs.photoEl.setAttribute('src', photoVal);

  rnkAdminState.allowVisitorDelete = !!$('rnk-chk-visitor-del').checked;
  rnkAdminState.adminPin = $('rnk-inp-pin').value.trim();

  let cfgEl = doc.getElementById('rnk-config-data');
  if (!cfgEl) {
    cfgEl = doc.createElement('script');
    cfgEl.id = 'rnk-config-data';
    cfgEl.type = 'application/json';
    doc.body.appendChild(cfgEl);
  }
  cfgEl.textContent = JSON.stringify(rnkAdminState);

  const iframe = $('custom-html-frame');
  if (iframe && iframe.contentWindow && typeof iframe.contentWindow.__rnkApplyConfig === 'function') {
    iframe.contentWindow.__rnkApplyConfig(deepClone(rnkAdminState));
  }

  const clone = doc.documentElement.cloneNode(true);
  stripInlineEditAttrs(clone);
  state.customHtml = '<!DOCTYPE html>\n' + clone.outerHTML;
  saveConfig();

  $('rnk-admin-modal')?.classList.add('hidden');
}

let loveTvState = null;

function syncLoveTvInlineInputs() {
  const doc = getEditableRootDoc();
  const win = $('custom-template-frame')?.contentWindow;
  if (!doc || state.customTemplateId !== 'love-tv') return;

  let cfg = null;
  try {
    const el = doc.getElementById('lovetv-config-data');
    if (el && el.textContent.trim() && el.textContent.trim() !== '{}') {
      cfg = JSON.parse(el.textContent);
    }
  } catch (_) {}

  if (!cfg && win && typeof win.__lovetvGetConfig === 'function') {
    cfg = win.__lovetvGetConfig();
  }
  if (!cfg) return;

  loveTvState = deepClone(cfg);
  $('ltv-inp-brand').value = loveTvState.brandPlate || 'LOVE TV-88';
  $('ltv-inp-tag').value = loveTvState.intro?.tag || '';
  $('ltv-inp-heading').value = loveTvState.intro?.heading || '';
  $('ltv-inp-intro-img').value = loveTvState.intro?.imageUrl || '';
  $('ltv-inp-subtitles').value = (loveTvState.intro?.subtitles || []).join('\n');
  $('ltv-inp-audio').value = loveTvState.audioUrl || '';
  $('ltv-inp-hint').value = loveTvState.hintText || '';

  $('ltv-inp-news').value = (loveTvState.news || []).join('\n');
  $('ltv-inp-ticker').value = loveTvState.tickerText || '';

  $('ltv-inp-showlogo').value = loveTvState.quiz?.showLogo || '';
  $('ltv-inp-question').value = loveTvState.quiz?.question || '';
  $('ltv-inp-yes').value = loveTvState.quiz?.yesText || 'SAYANG!';
  $('ltv-inp-no').value = loveTvState.quiz?.noText || 'NGGAK';
  $('ltv-inp-winhead').value = loveTvState.quiz?.winHeading || '';
  $('ltv-inp-winmsg').value = loveTvState.quiz?.winMessage || '';

  renderLoveTvMemories();
}

function renderLoveTvMemories() {
  const listEl = $('ltv-memories-list');
  if (!listEl || !loveTvState) return;
  listEl.innerHTML = '';
  loveTvState.memories.forEach((mem, idx) => {
    const card = document.createElement('div');
    card.style.cssText = 'background:#fafafa;border:1.5px solid #e4e4e7;border-radius:12px;padding:10px;';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <strong style="font-size:12px;">Slide #${idx + 1}</strong>
        <button type="button" class="mini-btn danger ltv-del-mem" style="font-size:11px;padding:3px 8px;">Hapus</button>
      </div>
      <div class="form-group" style="margin-bottom:6px;">
        <label style="font-size:11px;">Label Episode</label>
        <input type="text" class="ltv-mem-kicker" value="${escapeHtml(mem.kicker || '')}" />
      </div>
      <div class="form-group" style="margin-bottom:6px;">
        <label style="font-size:11px;">Caption</label>
        <input type="text" class="ltv-mem-caption" value="${escapeHtml(mem.caption || '')}" />
      </div>
      <div class="form-group" style="margin-bottom:0;">
        <label style="font-size:11px;">Foto Slide (URL, pin.it, atau Upload)</label>
        <div style="display:flex;gap:6px;align-items:center;">
          <input type="text" class="ltv-mem-img" value="${escapeHtml(mem.image || '')}" style="flex:1;" />
          <button type="button" class="mini-btn ltv-mem-crop" style="white-space:nowrap;">✂ Posisi</button>
          <label class="file-btn" style="margin:0;white-space:nowrap;">Upload<input type="file" class="ltv-mem-file" accept="image/*" hidden /></label>
        </div>
      </div>
    `;
    const imgInp = card.querySelector('.ltv-mem-img');
    card.querySelector('.ltv-mem-kicker').addEventListener('input', (e) => {
      mem.kicker = e.target.value;
      saveLoveTvChanges();
    });
    card.querySelector('.ltv-mem-caption').addEventListener('input', (e) => {
      mem.caption = e.target.value;
      saveLoveTvChanges();
    });
    imgInp.addEventListener('input', (e) => {
      mem.image = e.target.value;
      saveLoveTvChanges();
    });
    bindPinUrlResolver(imgInp, (v) => {
      mem.image = v;
      saveLoveTvChanges();
    });
    card.querySelector('.ltv-mem-crop').addEventListener('click', () => {
      openPhotoCropperFromUrl(imgInp.value, (d) => {
        imgInp.value = d;
        mem.image = d;
        saveLoveTvChanges();
      });
    });
    card.querySelector('.ltv-mem-file').addEventListener('change', (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      openPhotoCropper(file, (d) => {
        imgInp.value = d;
        mem.image = d;
        saveLoveTvChanges();
      });
    });
    card.querySelector('.ltv-del-mem').addEventListener('click', () => {
      if (loveTvState.memories.length <= 1) {
        alert('Minimal harus ada 1 slide ya!');
        return;
      }
      loveTvState.memories.splice(idx, 1);
      renderLoveTvMemories();
      saveLoveTvChanges();
    });
    listEl.appendChild(card);
  });
}

function saveLoveTvChanges() {
  const doc = getEditableRootDoc();
  if (!doc || !loveTvState || state.customTemplateId !== 'love-tv') return;

  loveTvState.brandPlate = $('ltv-inp-brand').value.trim() || 'LOVE TV-88';
  loveTvState.hintText = $('ltv-inp-hint').value.trim();
  loveTvState.audioUrl = $('ltv-inp-audio').value.trim();
  loveTvState.intro = {
    ...(loveTvState.intro || {}),
    type: 'image',
    tag: $('ltv-inp-tag').value.trim(),
    heading: $('ltv-inp-heading').value.trim(),
    imageUrl: $('ltv-inp-intro-img').value.trim(),
    subtitles: $('ltv-inp-subtitles').value.split('\n').map((s) => s.trim()).filter(Boolean),
  };
  loveTvState.news = $('ltv-inp-news').value.split('\n').map((s) => s.trim()).filter(Boolean);
  loveTvState.tickerText = $('ltv-inp-ticker').value.trim();
  loveTvState.quiz = {
    showLogo: $('ltv-inp-showlogo').value.trim(),
    question: $('ltv-inp-question').value.trim(),
    yesText: $('ltv-inp-yes').value.trim(),
    noText: $('ltv-inp-no').value.trim(),
    winHeading: $('ltv-inp-winhead').value.trim(),
    winMessage: $('ltv-inp-winmsg').value.trim(),
  };

  let cfgEl = doc.getElementById('lovetv-config-data');
  if (!cfgEl) {
    cfgEl = doc.createElement('script');
    cfgEl.id = 'lovetv-config-data';
    cfgEl.type = 'application/json';
    doc.body.appendChild(cfgEl);
  }
  cfgEl.textContent = JSON.stringify(loveTvState);

  const iframe = $('custom-html-frame');
  if (iframe && iframe.contentWindow && typeof iframe.contentWindow.__lovetvApplyConfig === 'function') {
    iframe.contentWindow.__lovetvApplyConfig(deepClone(loveTvState));
  }

  const clone = doc.documentElement.cloneNode(true);
  stripInlineEditAttrs(clone);
  state.customHtml = '<!DOCTYPE html>\n' + clone.outerHTML;
  saveConfig();
}

let imessState = null;

function formatImessThemLine(item) {
  if (!item || typeof item === 'string') return String(item || '');
  if (item.type === 'unsent') return `[unsent] ${item.preview || ''}`;
  if (item.type === 'edited') return `[edit] ${item.before || ''} | ${item.after || ''}`;
  if (item.type === 'invisible') return `[ink] ${item.text || ''}`;
  if (item.type === 'vn') return `[vn ${item.duration || '0:09'}] ${item.transcript || ''}`;
  if (item.type === 'photo') return `[foto] ${item.src || ''}`;
  return item.text || '';
}

function parseImessThemLine(line) {
  const s = String(line || '').trim();
  if (!s) return null;
  if (/^\[unsent\]\s*/i.test(s)) {
    return { type: 'unsent', preview: s.replace(/^\[unsent\]\s*/i, '') };
  }
  if (/^\[edit\]\s*/i.test(s)) {
    const rest = s.replace(/^\[edit\]\s*/i, '');
    const parts = rest.split('|');
    return { type: 'edited', before: (parts[0] || '').trim(), after: (parts[1] || parts[0] || '').trim() };
  }
  if (/^\[ink\]\s*/i.test(s)) {
    return { type: 'invisible', text: s.replace(/^\[ink\]\s*/i, '') };
  }
  const vnMatch = s.match(/^\[vn(?:\s+([^\]]+))?\]\s*(.*)$/i);
  if (vnMatch) {
    return { type: 'vn', duration: (vnMatch[1] || '0:09').trim(), transcript: (vnMatch[2] || '').trim() };
  }
  if (/^\[foto\]\s*/i.test(s)) {
    return { type: 'photo', blurred: true, src: s.replace(/^\[foto\]\s*/i, '').trim() };
  }
  return { type: 'text', text: s };
}

function syncImessInlineInputs() {
  const doc = getEditableRootDoc();
  const win = $('custom-html-frame')?.contentWindow;
  if (!doc || state.customTemplateId !== 'iphone-imessage') return;

  let cfg = null;
  try {
    const el = doc.getElementById('imess-config-data');
    if (el && el.textContent.trim() && el.textContent.trim() !== '{}') {
      cfg = JSON.parse(el.textContent);
    }
  } catch (_) {}

  if (!cfg && win && typeof win.__imessGetConfig === 'function') {
    cfg = win.__imessGetConfig();
  }
  if (!cfg) return;

  imessState = deepClone(cfg);
  $('imess-inp-name').value = imessState.name || '';
  $('imess-inp-passcode').value = imessState.passcode || '123456';
  $('imess-inp-days').value = imessState.daysTogether || 128;
  $('imess-inp-theme').value = imessState.themeId || 'dark';
  $('imess-inp-magic').checked = imessState.magicTyping !== false;
  $('imess-inp-avatar').value = imessState.avatar || '';
  $('imess-inp-wallpaper').value = imessState.wallpaper || '';
  $('imess-inp-songtitle').value = imessState.songTitle || 'Lagu Kita';
  $('imess-inp-songartist').value = imessState.songArtist || 'Midnight Love';
  $('imess-inp-audio').value = imessState.audioUrl || '';
  $('imess-inp-ftmain').value = imessState.ftMainImg || '';
  $('imess-inp-ftpip').value = imessState.ftPipImg || '';

  const paps = Array.isArray(imessState.papPhotos) ? imessState.papPhotos : [];
  $('imess-inp-pap1').value = paps[0] || imessState.papUrl || '';
  $('imess-inp-pap2').value = paps[1] || '';
  $('imess-inp-pap3').value = paps[2] || '';

  $('imess-inp-openings').value = (imessState.openingMessages || []).join('\n');
  $('imess-inp-ftdialogues').value = (imessState.ftDialogues || []).join('\n');

  renderImessSteps();
  renderImessPolaroids();
  renderImessVouchers();
}

function renderImessSteps() {
  const listEl = $('imess-steps-list');
  if (!listEl || !imessState) return;
  listEl.innerHTML = '';
  (imessState.storySteps || []).forEach((st, idx) => {
    const card = document.createElement('div');
    card.style.cssText = 'background:#fafafa;border:1.5px solid #e4e4e7;border-radius:12px;padding:10px;';
    const themLines = (st.them || []).map(formatImessThemLine).join('\n');
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <strong style="font-size:12px;">Step #${idx + 1}</strong>
        <button type="button" class="mini-btn danger im-del-step" style="font-size:11px;padding:3px 8px;">Hapus</button>
      </div>
      <div class="form-group" style="margin-bottom:6px;">
        <label style="font-size:11px;">Chat Kamu (Me)</label>
        <input type="text" class="im-step-me" value="${escapeHtml(st.me || '')}" />
      </div>
      <div class="form-group" style="margin-bottom:6px;">
        <label style="font-size:11px;">Balasan Dia (1 baris = 1 bubble)</label>
        <textarea rows="3" class="im-step-them">${escapeHtml(themLines)}</textarea>
      </div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;font-size:11px;">
        <label style="display:flex;align-items:center;gap:4px;"><input type="checkbox" class="im-step-pap" ${st.unlockPap ? 'checked' : ''}/> Unlock + PAP</label>
        <label style="display:flex;align-items:center;gap:4px;"><input type="checkbox" class="im-step-love" ${st.triggerLoveEnding ? 'checked' : ''}/> Hujan Love &amp; Voucher</label>
      </div>
    `;
    card.querySelector('.im-step-me').addEventListener('input', (e) => {
      st.me = e.target.value;
      saveImessChanges();
    });
    card.querySelector('.im-step-them').addEventListener('input', (e) => {
      st.them = e.target.value.split('\n').map(parseImessThemLine).filter(Boolean);
      saveImessChanges();
    });
    card.querySelector('.im-step-pap').addEventListener('change', (e) => {
      st.unlockPap = e.target.checked;
      saveImessChanges();
    });
    card.querySelector('.im-step-love').addEventListener('change', (e) => {
      st.triggerLoveEnding = e.target.checked;
      saveImessChanges();
    });
    card.querySelector('.im-del-step').addEventListener('click', () => {
      if (imessState.storySteps.length <= 1) {
        alert('Minimal harus ada 1 step chat ya!');
        return;
      }
      imessState.storySteps.splice(idx, 1);
      renderImessSteps();
      saveImessChanges();
    });
    listEl.appendChild(card);
  });
}

function renderImessPolaroids() {
  const listEl = $('imess-polaroids-list');
  if (!listEl || !imessState) return;
  listEl.innerHTML = '';
  (imessState.polaroids || []).forEach((p, idx) => {
    const card = document.createElement('div');
    card.style.cssText = 'background:#fafafa;border:1.5px solid #e4e4e7;border-radius:12px;padding:10px;';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <strong style="font-size:12px;">Polaroid #${idx + 1}</strong>
        <button type="button" class="mini-btn danger im-del-pol" style="font-size:11px;padding:3px 8px;">Hapus</button>
      </div>
      <div class="form-group" style="margin-bottom:6px;">
        <label style="font-size:11px;">Label / Tanggal</label>
        <input type="text" class="im-pol-label" value="${escapeHtml(p.label || '')}" />
      </div>
      <div class="form-group" style="margin-bottom:6px;">
        <label style="font-size:11px;">Caption</label>
        <input type="text" class="im-pol-cap" value="${escapeHtml(p.caption || '')}" />
      </div>
      <div class="form-group" style="margin-bottom:0;">
        <label style="font-size:11px;">Foto (URL, pin.it, atau Upload)</label>
        <div style="display:flex;gap:6px;align-items:center;">
          <input type="text" class="im-pol-img" value="${escapeHtml(p.image || '')}" style="flex:1;" />
          <button type="button" class="mini-btn im-pol-crop" style="white-space:nowrap;">✂ Posisi</button>
        </div>
        <input type="file" class="im-pol-file file-input" accept="image/*" style="margin-top:6px;" />
      </div>
    `;
    const imgInp = card.querySelector('.im-pol-img');
    card.querySelector('.im-pol-label').addEventListener('input', (e) => {
      p.label = e.target.value;
      saveImessChanges();
    });
    card.querySelector('.im-pol-cap').addEventListener('input', (e) => {
      p.caption = e.target.value;
      saveImessChanges();
    });
    imgInp.addEventListener('input', (e) => {
      p.image = e.target.value.trim();
      saveImessChanges();
    });
    bindPinUrlResolver(imgInp, () => {
      p.image = imgInp.value.trim();
      saveImessChanges();
    });
    card.querySelector('.im-pol-crop').addEventListener('click', () => {
      openPhotoCropperFromUrl(imgInp.value, (d) => {
        imgInp.value = d;
        p.image = d;
        saveImessChanges();
      });
    });
    card.querySelector('.im-pol-file').addEventListener('change', (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      openPhotoCropper(file, (d) => {
        imgInp.value = d;
        p.image = d;
        saveImessChanges();
      });
    });
    card.querySelector('.im-del-pol').addEventListener('click', () => {
      if (imessState.polaroids.length <= 1) {
        alert('Minimal harus ada 1 foto polaroid ya!');
        return;
      }
      imessState.polaroids.splice(idx, 1);
      renderImessPolaroids();
      saveImessChanges();
    });
    listEl.appendChild(card);
  });
}

function renderImessVouchers() {
  const listEl = $('imess-vouchers-list');
  if (!listEl || !imessState) return;
  listEl.innerHTML = '';
  (imessState.vouchers || []).forEach((v, idx) => {
    const card = document.createElement('div');
    card.style.cssText = 'background:#fafafa;border:1.5px solid #e4e4e7;border-radius:12px;padding:10px;';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <strong style="font-size:12px;">Voucher #${idx + 1}</strong>
        <button type="button" class="mini-btn danger im-del-v" style="font-size:11px;padding:3px 8px;">Hapus</button>
      </div>
      <div class="form-row">
        <input type="text" class="im-v-title" placeholder="Judul Voucher" value="${escapeHtml(v.title || '')}" />
        <input type="text" class="im-v-sub" placeholder="Subjudul" value="${escapeHtml(v.subtitle || '')}" />
      </div>
    `;
    card.querySelector('.im-v-title').addEventListener('input', (e) => {
      v.title = e.target.value;
      saveImessChanges();
    });
    card.querySelector('.im-v-sub').addEventListener('input', (e) => {
      v.subtitle = e.target.value;
      saveImessChanges();
    });
    card.querySelector('.im-del-v').addEventListener('click', () => {
      imessState.vouchers.splice(idx, 1);
      renderImessVouchers();
      saveImessChanges();
    });
    listEl.appendChild(card);
  });
}

function saveImessChanges() {
  const doc = getEditableRootDoc();
  if (!doc || !imessState || state.customTemplateId !== 'iphone-imessage') return;

  imessState.name = $('imess-inp-name').value.trim() || 'Sayang 🤍';
  const pin = $('imess-inp-passcode').value.replace(/\D/g, '').slice(0, 6);
  if (pin.length === 6) imessState.passcode = pin;
  imessState.daysTogether = Math.max(1, parseInt($('imess-inp-days').value, 10) || 128);
  imessState.themeId = $('imess-inp-theme').value || 'dark';
  imessState.magicTyping = $('imess-inp-magic').checked;
  imessState.avatar = $('imess-inp-avatar').value.trim();
  imessState.wallpaper = $('imess-inp-wallpaper').value.trim();
  imessState.songTitle = $('imess-inp-songtitle').value.trim() || 'Lagu Kita';
  imessState.songArtist = $('imess-inp-songartist').value.trim() || 'Midnight Love';
  imessState.audioUrl = $('imess-inp-audio').value.trim();
  imessState.ftMainImg = $('imess-inp-ftmain').value.trim();
  imessState.ftPipImg = $('imess-inp-ftpip').value.trim();
  imessState.papUrl = $('imess-inp-pap1').value.trim();
  imessState.papPhotos = [
    $('imess-inp-pap1').value.trim(),
    $('imess-inp-pap2').value.trim(),
    $('imess-inp-pap3').value.trim(),
  ].filter(Boolean);
  imessState.openingMessages = $('imess-inp-openings').value.split('\n').map((s) => s.trim()).filter(Boolean);
  imessState.ftDialogues = $('imess-inp-ftdialogues').value.split('\n').map((s) => s.trim()).filter(Boolean);

  let cfgEl = doc.getElementById('imess-config-data');
  if (!cfgEl) {
    cfgEl = doc.createElement('script');
    cfgEl.id = 'imess-config-data';
    cfgEl.type = 'application/json';
    doc.body.appendChild(cfgEl);
  }
  cfgEl.textContent = JSON.stringify(imessState);

  const iframe = $('custom-html-frame');
  if (iframe && iframe.contentWindow && typeof iframe.contentWindow.__imessApplyConfig === 'function') {
    iframe.contentWindow.__imessApplyConfig(deepClone(imessState));
  }

  const clone = doc.documentElement.cloneNode(true);
  stripInlineEditAttrs(clone);
  state.customHtml = '<!DOCTYPE html>\n' + clone.outerHTML;
  saveConfig();
}

bindEvents();
initStore();
startPresencePing();
