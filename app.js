/* ==========================================================================
   DUO SPACE — App Logic, Live Customizer & Standalone HTML Exporter
   ========================================================================== */

const STORAGE_KEY = 'duo_space_config_v1';

// Offline-safe aesthetic SVG placeholders so the app looks great out of the box
function makeArtPlaceholder(label, bg1, bg2, fg) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="750" viewBox="0 0 600 750">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="600" height="750" fill="url(#g)"/>
    <circle cx="300" cy="330" r="110" fill="none" stroke="${fg}" stroke-opacity="0.35" stroke-width="1.5"/>
    <text x="300" y="340" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="28" fill="${fg}" fill-opacity="0.75">${label}</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

const DEFAULT_CONFIG = {
  theme: 'editorial',
  sections: {
    cover: true,
    counter: true,
    note: true,
    music: true,
    gallery: true,
    qa: true,
    plans: true,
  },
  cover: {
    eyebrow: 'PRIVATE ARCHIVE',
    title: 'Us, In Quiet Pages',
    subtitle: 'A small space for moments, notes, and soundtracks.',
    passcode: '',
    passcodeHint: 'Enter our date (e.g. 2812)',
  },
  profile: {
    photoMode: 'split', // 'split' | 'single'
    photoSingle: makeArtPlaceholder('01 / Together', '#e8dfd5', '#d5c6b8', '#4a3d33'),
    photoP1: makeArtPlaceholder('I', '#eae3da', '#d7cabd', '#3f352e'),
    photoP2: makeArtPlaceholder('II', '#dfe5de', '#c4d0c2', '#2f3c31'),
    p1Name: 'Julian',
    p1Handle: '@julian.arch',
    p2Name: 'Sora',
    p2Handle: '@sora.notes',
    dateLabel: 'EST. 2025',
    chapterLabel: 'CHAPTER 01',
    startDate: '2025-12-28',
    tagline: 'Collected quiet hours, late-night playlists, and everything in between.',
    footerText: 'Made with quiet intention.',
  },
  note: {
    title: 'A Note For You',
    body:
      'Thank you for making ordinary days feel worth remembering.\n\n' +
      'Whether we are talking about everything at 2 AM or sitting in comfortable silence, I am grateful that our paths crossed and stayed intertwined.',
    sign: '— Always yours',
  },
  music: {
    title: 'Our Soundtrack',
    song: 'telephones',
    artist: 'Vacations',
    cover: makeArtPlaceholder('Side A', '#2a2725', '#473e39', '#ebe5df'),
    link: 'https://open.spotify.com/',
    audioUrl: '',
  },
  gallery: {
    title: 'Photo Journal',
    items: [
      {
        url: makeArtPlaceholder('Late Coffee', '#e9e1d8', '#d2c3b4', '#46392f'),
        date: 'DEC 28',
        caption: 'First late-night conversation that turned into hours.',
      },
      {
        url: makeArtPlaceholder('Rainy Walk', '#d9e0e3', '#bec9ce', '#2e3a40'),
        date: 'JAN 14',
        caption: 'Sharing headphones while waiting for the rain to stop.',
      },
    ],
  },
  qa: {
    title: 'Little Things',
    items: [
      { q: 'First Impression', a: 'Quiet at first, then surprisingly warm and easy to talk to.' },
      { q: 'Comfort Habit', a: 'Sending random song links without any context.' },
      { q: 'Favorite Hour', a: 'Midnight talks when the rest of the timeline is asleep.' },
      { q: 'One Word', a: 'Home.' },
    ],
  },
  plans: {
    title: 'Plans & Places',
    items: [
      { text: 'Visit a quiet vinyl cafe together', done: true },
      { text: 'Watch an old film without checking our phones', done: false },
      { text: 'Take a weekend trip somewhere by the coast', done: false },
    ],
  },
};

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function loadConfig() {
  if (window.__DUO_CONFIG__) {
    return window.__DUO_CONFIG__;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return deepClone(DEFAULT_CONFIG);
    const parsed = JSON.parse(raw);
    return {
      ...deepClone(DEFAULT_CONFIG),
      ...parsed,
      sections: { ...DEFAULT_CONFIG.sections, ...(parsed.sections || {}) },
      cover: { ...DEFAULT_CONFIG.cover, ...(parsed.cover || {}) },
      profile: { ...DEFAULT_CONFIG.profile, ...(parsed.profile || {}) },
      note: { ...DEFAULT_CONFIG.note, ...(parsed.note || {}) },
      music: { ...DEFAULT_CONFIG.music, ...(parsed.music || {}) },
      gallery: { ...DEFAULT_CONFIG.gallery, ...(parsed.gallery || {}) },
      qa: { ...DEFAULT_CONFIG.qa, ...(parsed.qa || {}) },
      plans: { ...DEFAULT_CONFIG.plans, ...(parsed.plans || {}) },
    };
  } catch {
    return deepClone(DEFAULT_CONFIG);
  }
}

let state = loadConfig();
let isPreviewMode = Boolean(window.__VIEW_ONLY__);
let coverDismissed = false;

function saveConfig() {
  if (window.__VIEW_ONLY__) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Failed to save to localStorage (possibly large image):', err);
  }
}

// ==========================================================================
// RENDER VIEW
// ==========================================================================
const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderCounter() {
  const start = new Date(state.profile.startDate || '2025-12-28');
  const now = new Date();
  if (isNaN(start.getTime())) return;

  const diffMs = Math.max(0, now - start);
  const totalDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  let days = now.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonthDays = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    days += prevMonthDays;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years < 0) {
    years = 0;
    months = 0;
    days = 0;
  }

  $('cnt-years').textContent = years;
  $('cnt-months').textContent = months;
  $('cnt-days').textContent = days;
  $('cnt-total').textContent = totalDays;
}

function renderView() {
  // Theme
  document.documentElement.setAttribute('data-theme', state.theme || 'editorial');
  document.querySelectorAll('.theme-dot').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.setTheme === state.theme);
  });

  // Cover Gate
  const gate = $('cover-gate');
  if (!state.sections.cover || coverDismissed) {
    gate.classList.add('is-dismissed');
    gate.setAttribute('aria-hidden', 'true');
  } else {
    gate.classList.remove('is-dismissed');
    gate.setAttribute('aria-hidden', 'false');
  }

  $('cover-eyebrow').textContent = state.cover.eyebrow || '';
  $('cover-title').textContent = state.cover.title || '';
  $('cover-subtitle').textContent = state.cover.subtitle || '';

  const hasPass = Boolean(state.cover.passcode && state.cover.passcode.trim());
  $('passcode-box').classList.toggle('hidden', !hasPass);
  $('cover-enter-btn').classList.toggle('hidden', hasPass);
  $('passcode-hint').textContent = state.cover.passcodeHint || 'Enter passcode';

  // Profile
  $('view-date-label').textContent = state.profile.dateLabel || '';
  $('view-chapter-label').textContent = state.profile.chapterLabel || '';

  const mediaWrap = $('profile-media');
  mediaWrap.classList.toggle('mode-single', state.profile.photoMode === 'single');
  mediaWrap.classList.toggle('mode-split', state.profile.photoMode !== 'single');

  $('view-photo-single').src = state.profile.photoSingle || DEFAULT_CONFIG.profile.photoSingle;
  $('view-photo-p1').src = state.profile.photoP1 || DEFAULT_CONFIG.profile.photoP1;
  $('view-photo-p2').src = state.profile.photoP2 || DEFAULT_CONFIG.profile.photoP2;

  $('view-p1-name').textContent = state.profile.p1Name || 'Person 1';
  $('view-p1-handle').textContent = state.profile.p1Handle || '';
  $('view-p1-handle').classList.toggle('hidden', !state.profile.p1Handle);

  $('view-p2-name').textContent = state.profile.p2Name || 'Person 2';
  $('view-p2-handle').textContent = state.profile.p2Handle || '';
  $('view-p2-handle').classList.toggle('hidden', !state.profile.p2Handle);

  $('view-tagline').textContent = state.profile.tagline || '';
  $('view-footer-text').textContent = state.profile.footerText || '';

  // Counter
  $('counter-box').classList.toggle('hidden', !state.sections.counter);
  renderCounter();

  // Note
  $('sec-note').classList.toggle('hidden', !state.sections.note);
  $('view-note-title').textContent = state.note.title || 'A Note';
  const paragraphs = (state.note.body || '')
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
  $('view-note-body').innerHTML = paragraphs;
  $('view-note-sign').textContent = state.note.sign || '';

  // Music
  $('sec-music').classList.toggle('hidden', !state.sections.music);
  $('view-music-title').textContent = state.music.title || 'Our Soundtrack';
  $('view-music-song').textContent = state.music.song || '';
  $('view-music-artist').textContent = state.music.artist || '';
  $('view-music-cover').src = state.music.cover || DEFAULT_CONFIG.music.cover;

  const linkEl = $('view-music-link');
  if (state.music.link && state.music.link.trim()) {
    linkEl.href = state.music.link.trim();
    linkEl.classList.remove('hidden');
  } else {
    linkEl.classList.add('hidden');
  }

  const audioEl = $('bg-audio');
  const audioBtn = $('audio-toggle-btn');
  if (state.music.audioUrl && state.music.audioUrl.trim()) {
    if (audioEl.src !== state.music.audioUrl.trim()) {
      audioEl.src = state.music.audioUrl.trim();
    }
    audioBtn.classList.remove('hidden');
  } else {
    audioEl.pause();
    audioBtn.classList.add('hidden');
    $('vinyl-wrap').classList.remove('is-playing');
  }

  // Gallery
  $('sec-gallery').classList.toggle('hidden', !state.sections.gallery);
  $('view-gallery-title').textContent = state.gallery.title || 'Photo Journal';
  const galleryGrid = $('view-gallery-grid');
  galleryGrid.innerHTML = '';
  (state.gallery.items || []).forEach((item) => {
    const card = document.createElement('article');
    card.className = 'gallery-card';
    card.innerHTML = `
      <div class="gallery-img-wrap">
        <img src="${escapeHtml(item.url || DEFAULT_CONFIG.gallery.items[0].url)}" alt="${escapeHtml(item.caption)}" loading="lazy" />
      </div>
      <div class="gallery-meta">
        ${item.date ? `<span class="mono-tag">${escapeHtml(item.date)}</span>` : ''}
        <p class="gallery-caption">${escapeHtml(item.caption || '')}</p>
      </div>
    `;
    card.addEventListener('click', () => openLightbox(item));
    galleryGrid.appendChild(card);
  });

  // Q&A
  $('sec-qa').classList.toggle('hidden', !state.sections.qa);
  $('view-qa-title').textContent = state.qa.title || 'Little Things';
  const qaList = $('view-qa-list');
  qaList.innerHTML = '';
  (state.qa.items || []).forEach((item) => {
    const card = document.createElement('div');
    card.className = 'qa-card';
    card.innerHTML = `
      <p class="qa-q">${escapeHtml(item.q)}</p>
      <p class="qa-a">${escapeHtml(item.a)}</p>
    `;
    qaList.appendChild(card);
  });

  // Plans
  $('sec-plans').classList.toggle('hidden', !state.sections.plans);
  $('view-plans-title').textContent = state.plans.title || 'Plans & Places';
  const plansList = $('view-plans-list');
  plansList.innerHTML = '';
  (state.plans.items || []).forEach((item, idx) => {
    const li = document.createElement('li');
    li.className = `plan-item ${item.done ? 'is-done' : ''}`;
    li.innerHTML = `
      <span class="plan-check" aria-hidden="true">${item.done ? '✓' : ''}</span>
      <span class="plan-text">${escapeHtml(item.text)}</span>
    `;
    if (!isPreviewMode) {
      li.style.cursor = 'pointer';
      li.title = 'Click to toggle';
      li.addEventListener('click', () => {
        state.plans.items[idx].done = !state.plans.items[idx].done;
        saveConfig();
        renderView();
        renderEditorRepeaters();
      });
    }
    plansList.appendChild(li);
  });

  // Preview / View-Only UI
  if (window.__VIEW_ONLY__) {
    $('floating-toolbar').classList.add('hidden');
    $('exit-preview-btn').classList.add('hidden');
  } else {
    $('floating-toolbar').classList.toggle('hidden', isPreviewMode);
    $('exit-preview-btn').classList.toggle('hidden', !isPreviewMode);
  }
}

// ==========================================================================
// LIGHTBOX
// ==========================================================================
function openLightbox(item) {
  $('lightbox-img').src = item.url || '';
  $('lightbox-date').textContent = item.date || '';
  $('lightbox-caption').textContent = item.caption || '';
  $('lightbox').classList.remove('hidden');
  $('lightbox').setAttribute('aria-hidden', 'false');
}

function closeLightbox() {
  $('lightbox').classList.add('hidden');
  $('lightbox').setAttribute('aria-hidden', 'true');
}

// ==========================================================================
// EDITOR SYNC & REPEATERS
// ==========================================================================
function readFileAsDataUrl(file, cb) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => cb(reader.result);
  reader.readAsDataURL(file);
}

function syncEditorInputs() {
  $('inp-theme').value = state.theme;
  $('tog-cover').checked = state.sections.cover;
  $('tog-counter').checked = state.sections.counter;
  $('tog-note').checked = state.sections.note;
  $('tog-music').checked = state.sections.music;
  $('tog-gallery').checked = state.sections.gallery;
  $('tog-qa').checked = state.sections.qa;
  $('tog-plans').checked = state.sections.plans;

  $('inp-cover-eyebrow').value = state.cover.eyebrow;
  $('inp-cover-title').value = state.cover.title;
  $('inp-cover-subtitle').value = state.cover.subtitle;
  $('inp-passcode').value = state.cover.passcode;
  $('inp-passcode-hint').value = state.cover.passcodeHint;

  $('inp-photo-mode').value = state.profile.photoMode;
  $('grp-photo-single').classList.toggle('hidden', state.profile.photoMode !== 'single');
  $('grp-photo-split').classList.toggle('hidden', state.profile.photoMode === 'single');

  $('inp-photo-single').value = state.profile.photoSingle.startsWith('data:image/svg') ? '' : state.profile.photoSingle;
  $('inp-photo-p1').value = state.profile.photoP1.startsWith('data:image/svg') ? '' : state.profile.photoP1;
  $('inp-photo-p2').value = state.profile.photoP2.startsWith('data:image/svg') ? '' : state.profile.photoP2;

  $('inp-p1-name').value = state.profile.p1Name;
  $('inp-p1-handle').value = state.profile.p1Handle;
  $('inp-p2-name').value = state.profile.p2Name;
  $('inp-p2-handle').value = state.profile.p2Handle;
  $('inp-date-label').value = state.profile.dateLabel;
  $('inp-chapter-label').value = state.profile.chapterLabel;
  $('inp-start-date').value = state.profile.startDate;
  $('inp-tagline').value = state.profile.tagline;
  $('inp-footer-text').value = state.profile.footerText;

  $('inp-note-title').value = state.note.title;
  $('inp-note-body').value = state.note.body;
  $('inp-note-sign').value = state.note.sign;

  $('inp-music-title').value = state.music.title;
  $('inp-music-song').value = state.music.song;
  $('inp-music-artist').value = state.music.artist;
  $('inp-music-cover').value = state.music.cover.startsWith('data:image/svg') ? '' : state.music.cover;
  $('inp-music-link').value = state.music.link;
  $('inp-music-audio').value = state.music.audioUrl;

  $('inp-gallery-title').value = state.gallery.title;
  $('inp-qa-title').value = state.qa.title;
  $('inp-plans-title').value = state.plans.title;

  renderEditorRepeaters();
}

function renderEditorRepeaters() {
  // Gallery repeater
  const gWrap = $('editor-gallery-list');
  gWrap.innerHTML = '';
  state.gallery.items.forEach((item, idx) => {
    const card = document.createElement('div');
    card.className = 'repeater-card';
    card.innerHTML = `
      <div class="repeater-top">
        <span>Photo #${idx + 1}</span>
        <button type="button" class="mini-del-btn">Remove</button>
      </div>
      <input type="text" class="g-url" placeholder="Image URL (https://...)" value="${escapeHtml(item.url.startsWith('data:image/svg') ? '' : item.url)}" />
      <input type="file" class="g-file file-input" accept="image/*" />
      <input type="text" class="g-date" placeholder="Date / Label (e.g. DEC 28)" value="${escapeHtml(item.date)}" />
      <input type="text" class="g-cap" placeholder="Caption" value="${escapeHtml(item.caption)}" />
    `;
    card.querySelector('.mini-del-btn').addEventListener('click', () => {
      state.gallery.items.splice(idx, 1);
      saveConfig();
      renderView();
      renderEditorRepeaters();
    });
    card.querySelector('.g-url').addEventListener('input', (e) => {
      state.gallery.items[idx].url = e.target.value || DEFAULT_CONFIG.gallery.items[0].url;
      saveConfig();
      renderView();
    });
    card.querySelector('.g-file').addEventListener('change', (e) => {
      readFileAsDataUrl(e.target.files[0], (dataUrl) => {
        state.gallery.items[idx].url = dataUrl;
        saveConfig();
        renderView();
        renderEditorRepeaters();
      });
    });
    card.querySelector('.g-date').addEventListener('input', (e) => {
      state.gallery.items[idx].date = e.target.value;
      saveConfig();
      renderView();
    });
    card.querySelector('.g-cap').addEventListener('input', (e) => {
      state.gallery.items[idx].caption = e.target.value;
      saveConfig();
      renderView();
    });
    gWrap.appendChild(card);
  });

  // Q&A repeater
  const qaWrap = $('editor-qa-list');
  qaWrap.innerHTML = '';
  state.qa.items.forEach((item, idx) => {
    const card = document.createElement('div');
    card.className = 'repeater-card';
    card.innerHTML = `
      <div class="repeater-top">
        <span>Prompt #${idx + 1}</span>
        <button type="button" class="mini-del-btn">Remove</button>
      </div>
      <input type="text" class="qa-q-inp" placeholder="Label / Question" value="${escapeHtml(item.q)}" />
      <textarea class="qa-a-inp" rows="2" placeholder="Answer">${escapeHtml(item.a)}</textarea>
    `;
    card.querySelector('.mini-del-btn').addEventListener('click', () => {
      state.qa.items.splice(idx, 1);
      saveConfig();
      renderView();
      renderEditorRepeaters();
    });
    card.querySelector('.qa-q-inp').addEventListener('input', (e) => {
      state.qa.items[idx].q = e.target.value;
      saveConfig();
      renderView();
    });
    card.querySelector('.qa-a-inp').addEventListener('input', (e) => {
      state.qa.items[idx].a = e.target.value;
      saveConfig();
      renderView();
    });
    qaWrap.appendChild(card);
  });

  // Plans repeater
  const pWrap = $('editor-plans-list');
  pWrap.innerHTML = '';
  state.plans.items.forEach((item, idx) => {
    const card = document.createElement('div');
    card.className = 'repeater-card';
    card.innerHTML = `
      <div class="repeater-top">
        <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
          <input type="checkbox" class="p-done" ${item.done ? 'checked' : ''} /> Completed
        </label>
        <button type="button" class="mini-del-btn">Remove</button>
      </div>
      <input type="text" class="p-text" placeholder="Plan or place..." value="${escapeHtml(item.text)}" />
    `;
    card.querySelector('.mini-del-btn').addEventListener('click', () => {
      state.plans.items.splice(idx, 1);
      saveConfig();
      renderView();
      renderEditorRepeaters();
    });
    card.querySelector('.p-done').addEventListener('change', (e) => {
      state.plans.items[idx].done = e.target.checked;
      saveConfig();
      renderView();
    });
    card.querySelector('.p-text').addEventListener('input', (e) => {
      state.plans.items[idx].text = e.target.value;
      saveConfig();
      renderView();
    });
    pWrap.appendChild(card);
  });
}

// ==========================================================================
// STANDALONE HTML EXPORT
// ==========================================================================
async function exportStandaloneHtml() {
  try {
    const [cssRes, jsRes] = await Promise.all([fetch('styles.css'), fetch('app.js')]);
    const cssText = await cssRes.text();
    const jsText = await jsRes.text();

    const docClone = document.documentElement.cloneNode(true);
    // Remove editor-only elements from exported HTML
    docClone.querySelector('#floating-toolbar')?.remove();
    docClone.querySelector('#exit-preview-btn')?.remove();
    docClone.querySelector('#editor-drawer')?.remove();

    // Replace external stylesheet & script with inline versions + baked config
    docClone.querySelector('link[href="styles.css"]')?.remove();
    docClone.querySelector('script[src="app.js"]')?.remove();

    const styleEl = document.createElement('style');
    styleEl.textContent = cssText;
    docClone.querySelector('head').appendChild(styleEl);

    const configScript = document.createElement('script');
    const safeJson = JSON.stringify(state).replace(/<\/script>/gi, '<\\/script>');
    configScript.textContent = `window.__VIEW_ONLY__ = true;\nwindow.__DUO_CONFIG__ = ${safeJson};`;
    docClone.querySelector('body').appendChild(configScript);

    const appScript = document.createElement('script');
    appScript.textContent = jsText;
    docClone.querySelector('body').appendChild(appScript);

    const finalHtml = '<!DOCTYPE html>\n' + docClone.outerHTML;
    downloadBlob(finalHtml, 'duo-archive.html', 'text/html');
  } catch (err) {
    alert(
      'Standalone HTML export needs to run over http:// (local server or hosted). ' +
        'You can still use "Export JSON" anytime!'
    );
    console.error(err);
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
  // Cover Gate
  $('cover-enter-btn').addEventListener('click', () => {
    coverDismissed = true;
    renderView();
  });

  const tryPasscode = () => {
    const val = $('passcode-input').value.trim();
    if (val === state.cover.passcode.trim()) {
      $('passcode-error').classList.add('hidden');
      coverDismissed = true;
      renderView();
    } else {
      $('passcode-error').classList.remove('hidden');
    }
  };
  $('passcode-submit').addEventListener('click', tryPasscode);
  $('passcode-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') tryPasscode();
  });

  // Audio player
  const audioEl = $('bg-audio');
  const audioBtn = $('audio-toggle-btn');
  audioBtn.addEventListener('click', () => {
    if (audioEl.paused) {
      audioEl.play().catch(() => {});
      audioBtn.textContent = '⏸ Pause Audio';
      $('vinyl-wrap').classList.add('is-playing');
    } else {
      audioEl.pause();
      audioBtn.textContent = '▶ Play Audio';
      $('vinyl-wrap').classList.remove('is-playing');
    }
  });

  // Lightbox
  $('lightbox-close').addEventListener('click', closeLightbox);
  $('lightbox').addEventListener('click', (e) => {
    if (e.target.id === 'lightbox') closeLightbox();
  });

  if (window.__VIEW_ONLY__) return;

  // Floating Toolbar Theme Switcher
  document.querySelectorAll('.theme-dot').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.theme = btn.dataset.setTheme;
      saveConfig();
      renderView();
      syncEditorInputs();
    });
  });

  // Preview Mode
  $('toggle-preview-btn').addEventListener('click', () => {
    isPreviewMode = true;
    $('editor-drawer').classList.remove('is-open');
    renderView();
  });

  $('exit-preview-btn').addEventListener('click', () => {
    isPreviewMode = false;
    renderView();
  });

  // Editor Drawer Open/Close
  $('open-editor-btn').addEventListener('click', () => {
    syncEditorInputs();
    $('editor-drawer').classList.add('is-open');
    $('editor-drawer').setAttribute('aria-hidden', 'false');
  });

  $('close-editor-btn').addEventListener('click', () => {
    $('editor-drawer').classList.remove('is-open');
    $('editor-drawer').setAttribute('aria-hidden', 'true');
  });

  // Editor Tabs
  document.querySelectorAll('.tab-btn').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
      tab.classList.add('active');
      $(tab.dataset.tab).classList.add('active');
    });
  });

  // Bind simple text/select/checkbox inputs
  const bindVal = (id, getter, setter, onChangeExtra) => {
    const el = $(id);
    const evt = el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'date' ? 'change' : 'input';
    el.addEventListener(evt, () => {
      setter(el.type === 'checkbox' ? el.checked : el.value);
      if (onChangeExtra) onChangeExtra();
      saveConfig();
      renderView();
    });
  };

  bindVal('inp-theme', () => state.theme, (v) => (state.theme = v));
  bindVal('tog-cover', () => state.sections.cover, (v) => {
    state.sections.cover = v;
    if (!v) coverDismissed = true;
    else coverDismissed = false;
  });
  bindVal('tog-counter', () => state.sections.counter, (v) => (state.sections.counter = v));
  bindVal('tog-note', () => state.sections.note, (v) => (state.sections.note = v));
  bindVal('tog-music', () => state.sections.music, (v) => (state.sections.music = v));
  bindVal('tog-gallery', () => state.sections.gallery, (v) => (state.sections.gallery = v));
  bindVal('tog-qa', () => state.sections.qa, (v) => (state.sections.qa = v));
  bindVal('tog-plans', () => state.sections.plans, (v) => (state.sections.plans = v));

  bindVal('inp-cover-eyebrow', () => state.cover.eyebrow, (v) => (state.cover.eyebrow = v));
  bindVal('inp-cover-title', () => state.cover.title, (v) => (state.cover.title = v));
  bindVal('inp-cover-subtitle', () => state.cover.subtitle, (v) => (state.cover.subtitle = v));
  bindVal('inp-passcode', () => state.cover.passcode, (v) => (state.cover.passcode = v));
  bindVal('inp-passcode-hint', () => state.cover.passcodeHint, (v) => (state.cover.passcodeHint = v));

  bindVal(
    'inp-photo-mode',
    () => state.profile.photoMode,
    (v) => (state.profile.photoMode = v),
    () => {
      $('grp-photo-single').classList.toggle('hidden', state.profile.photoMode !== 'single');
      $('grp-photo-split').classList.toggle('hidden', state.profile.photoMode === 'single');
    }
  );

  bindVal('inp-photo-single', () => state.profile.photoSingle, (v) => {
    state.profile.photoSingle = v || DEFAULT_CONFIG.profile.photoSingle;
  });
  bindVal('inp-photo-p1', () => state.profile.photoP1, (v) => {
    state.profile.photoP1 = v || DEFAULT_CONFIG.profile.photoP1;
  });
  bindVal('inp-photo-p2', () => state.profile.photoP2, (v) => {
    state.profile.photoP2 = v || DEFAULT_CONFIG.profile.photoP2;
  });

  $('file-photo-single').addEventListener('change', (e) => {
    readFileAsDataUrl(e.target.files[0], (d) => {
      state.profile.photoSingle = d;
      saveConfig();
      renderView();
    });
  });
  $('file-photo-p1').addEventListener('change', (e) => {
    readFileAsDataUrl(e.target.files[0], (d) => {
      state.profile.photoP1 = d;
      saveConfig();
      renderView();
    });
  });
  $('file-photo-p2').addEventListener('change', (e) => {
    readFileAsDataUrl(e.target.files[0], (d) => {
      state.profile.photoP2 = d;
      saveConfig();
      renderView();
    });
  });

  bindVal('inp-p1-name', () => state.profile.p1Name, (v) => (state.profile.p1Name = v));
  bindVal('inp-p1-handle', () => state.profile.p1Handle, (v) => (state.profile.p1Handle = v));
  bindVal('inp-p2-name', () => state.profile.p2Name, (v) => (state.profile.p2Name = v));
  bindVal('inp-p2-handle', () => state.profile.p2Handle, (v) => (state.profile.p2Handle = v));
  bindVal('inp-date-label', () => state.profile.dateLabel, (v) => (state.profile.dateLabel = v));
  bindVal('inp-chapter-label', () => state.profile.chapterLabel, (v) => (state.profile.chapterLabel = v));
  bindVal('inp-start-date', () => state.profile.startDate, (v) => (state.profile.startDate = v));
  bindVal('inp-tagline', () => state.profile.tagline, (v) => (state.profile.tagline = v));
  bindVal('inp-footer-text', () => state.profile.footerText, (v) => (state.profile.footerText = v));

  bindVal('inp-note-title', () => state.note.title, (v) => (state.note.title = v));
  bindVal('inp-note-body', () => state.note.body, (v) => (state.note.body = v));
  bindVal('inp-note-sign', () => state.note.sign, (v) => (state.note.sign = v));

  bindVal('inp-music-title', () => state.music.title, (v) => (state.music.title = v));
  bindVal('inp-music-song', () => state.music.song, (v) => (state.music.song = v));
  bindVal('inp-music-artist', () => state.music.artist, (v) => (state.music.artist = v));
  bindVal('inp-music-cover', () => state.music.cover, (v) => {
    state.music.cover = v || DEFAULT_CONFIG.music.cover;
  });
  $('file-music-cover').addEventListener('change', (e) => {
    readFileAsDataUrl(e.target.files[0], (d) => {
      state.music.cover = d;
      saveConfig();
      renderView();
    });
  });
  bindVal('inp-music-link', () => state.music.link, (v) => (state.music.link = v));
  bindVal('inp-music-audio', () => state.music.audioUrl, (v) => (state.music.audioUrl = v));
  $('file-music-audio').addEventListener('change', (e) => {
    readFileAsDataUrl(e.target.files[0], (d) => {
      state.music.audioUrl = d;
      saveConfig();
      renderView();
    });
  });

  bindVal('inp-gallery-title', () => state.gallery.title, (v) => (state.gallery.title = v));
  bindVal('inp-qa-title', () => state.qa.title, (v) => (state.qa.title = v));
  bindVal('inp-plans-title', () => state.plans.title, (v) => (state.plans.title = v));

  // Add Repeaters
  $('add-gallery-btn').addEventListener('click', () => {
    state.gallery.items.push({
      url: makeArtPlaceholder('Memory', '#e4ddd4', '#cfc5b9', '#4a3d33'),
      date: 'NEW',
      caption: 'A quiet moment worth keeping.',
    });
    saveConfig();
    renderView();
    renderEditorRepeaters();
  });

  $('add-qa-btn').addEventListener('click', () => {
    state.qa.items.push({ q: 'Prompt', a: 'Write something short and honest.' });
    saveConfig();
    renderView();
    renderEditorRepeaters();
  });

  $('add-plan-btn').addEventListener('click', () => {
    state.plans.items.push({ text: 'New place or plan together', done: false });
    saveConfig();
    renderView();
    renderEditorRepeaters();
  });

  // Export / Import / Reset
  $('export-html-btn').addEventListener('click', exportStandaloneHtml);

  $('export-json-btn').addEventListener('click', () => {
    downloadBlob(JSON.stringify(state, null, 2), 'duo-archive-config.json', 'application/json');
  });

  $('import-json-input').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        state = { ...deepClone(DEFAULT_CONFIG), ...parsed };
        saveConfig();
        renderView();
        syncEditorInputs();
      } catch {
        alert('Invalid JSON config file.');
      }
    };
    reader.readAsText(file);
  });

  $('reset-default-btn').addEventListener('click', () => {
    if (!confirm('Reset all content and theme back to default?')) return;
    state = deepClone(DEFAULT_CONFIG);
    coverDismissed = false;
    saveConfig();
    renderView();
    syncEditorInputs();
  });
}

// Init
bindEvents();
renderView();
