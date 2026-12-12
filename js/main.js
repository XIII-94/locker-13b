import { gameState, SaveManager, MetaManager, ENDINGS_META } from './engine/state.js';
import { SceneRunner } from './engine/runner.js';
import { PuzzleManager } from './engine/puzzles.js';
import { AudioEngine } from './engine/audio.js';
import { I18n } from './engine/i18n.js';
import { VKBridgeService } from './engine/vk_bridge.js';

const audio = new AudioEngine();
let itemsDB = {};
let typewriterTimer = null;
let finishTypingFn = null;
let toastTimer = null;
let dialogueLog = [];

const CHAPTER_LABELS = {
  '1': 'Глава 1: Коридор',
  '2': 'Глава 2: Красная комната',
  'office': 'Интерлюдия: Кабинет директора',
  'library': 'Глава 3: Библиотека',
  '3': 'Глава 4: Актовый зал',
  'biology': 'Глава 5: Биология',
  '4': 'Глава 6: Архив',
  'rooftop': 'Глава 7: Крыша',
  '5': 'Глава 8: Финал'
};

const POLAROID_STAGES = {
  '1': { img: './assets/items/polaroid_1.webp', caption: 'Коридор • 17:04', back: '«НЕ ОБОРАЧИВАЙСЯ»' },
  '2': { img: './assets/items/wet_photo.webp', caption: 'Красная комната • 13.94', back: '«ОН УЖЕ ВНУТРИ ШКАФЧИКА»' },
  'office': { img: './assets/items/clark_report.webp', caption: 'Архив • 10.12.1994', back: '«ТОБИАС НЕ ВЫШЕЛ ИЗ 13Б»' },
  'library': { img: './assets/items/polaroid_1.webp', caption: 'Библиотека • Силуэт ближе', back: '«ШАГИ ЗА СТЕЛЛАЖОМ — ТВОИ»' },
  '3': { img: './assets/items/polaroid_1.webp', caption: 'Актовый зал • 3-й ряд', back: '«ПОСМОТРИ НА СЦЕНУ»' },
  'biology': { img: './assets/items/slide_1994.webp', caption: 'Биология • 94.1 МГц', back: '«СВЕТ → ТЕНЬ → МЕТАЛЛ → ПУСТОТА»' },
  '4': { img: './assets/items/photo_1994.webp', caption: 'Архив • 1994', back: '«ТВОЕ ЛИЦО В АЛЬБОМЕ 1994»' },
  'rooftop': { img: './assets/items/radio_tape.webp', caption: 'Крыша • Гроза', back: '«ЧАСТОТА СБРОСА: 94.1 МГц»' },
  '5': { img: './assets/items/polaroid_1.webp', caption: 'Шкафчик 13Б • Финал', back: '«ЗАТВОР ЩЕЛКНЕТ ПОСЛЕДНИЙ РАЗ»' }
};

const el = {
  titleScreen: document.getElementById('title-screen'),
  btnLang: document.getElementById('btn-lang'),
  btnStartNew: document.getElementById('btn-start-new'),
  btnContinue: document.getElementById('btn-continue'),
  btnGallery: document.getElementById('btn-gallery'),
  hud: document.getElementById('hud'),
  dialogueBox: document.getElementById('dialogue-box'),
  bg: document.getElementById('scene-bg'),
  portrait: document.getElementById('character-portrait'),
  hotspots: document.getElementById('hotspot-layer'),
  chapter: document.getElementById('chapter-badge'),
  objective: document.getElementById('objective-badge'),
  panic: document.getElementById('panic-value'),
  btnLog: document.getElementById('btn-log'),
  btnPolaroid: document.getElementById('btn-polaroid'),
  btnSound: document.getElementById('btn-sound'),
  btnInv: document.getElementById('btn-inventory'),
  btnMenu: document.getElementById('btn-menu'),
  speaker: document.getElementById('speaker-name'),
  text: document.getElementById('dialogue-text'),
  choices: document.getElementById('choices-container'),
  modal: document.getElementById('modal-overlay'),
  drawer: document.getElementById('drawer-overlay'),
  panicOverlay: document.getElementById('panic-overlay'),
  toast: document.getElementById('clue-toast'),
  flash: document.getElementById('flash-overlay'),
  chapterCard: document.getElementById('chapter-card'),
  ccEyebrow: document.getElementById('cc-eyebrow'),
  ccTitle: document.getElementById('cc-title')
};

function applyI18nDOM() {
  el.btnLang.textContent = I18n.lang.toUpperCase();
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = I18n.t(node.dataset.i18n);
  });
  updateTitleButtons();
  if (!el.hud.hidden) ui.updateHUD(gameState, runner.chapterData?.title || '');
}

function updateTitleButtons() {
  el.btnContinue.hidden = !SaveManager.hasSave('auto');
  el.btnGallery.textContent = I18n.t('gallery_btn', MetaManager.getUnlocked().length, MetaManager.getDiscoveredClues().length);
}

const ui = {
  showGame() {
    el.titleScreen.hidden = true;
    el.hud.hidden = false;
    el.dialogueBox.hidden = false;
  },

  triggerFlash() {
    el.flash.hidden = false;
    el.flash.classList.add('active');
    setTimeout(() => { el.flash.classList.remove('active'); el.flash.hidden = true; }, 220);
  },

  showClueToast(itemId) {
    const item = itemsDB[itemId];
    const title = item ? (I18n.lang === 'en' && item.title_en ? item.title_en : item.title) : itemId;
    el.toast.textContent = `🔎 ${I18n.t('clue_found', title)}`;
    el.toast.hidden = false;
    audio.play('click');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.toast.hidden = true; }, 2600);
  },

  showChapterCard(chapterId, title) {
    el.ccEyebrow.textContent = CHAPTER_LABELS[String(chapterId)] || `ГЛАВА ${chapterId}`;
    el.ccTitle.textContent = title || '';
    el.chapterCard.hidden = false;
    setTimeout(() => { el.chapterCard.hidden = true; }, 2000);
  },

  setBackground(url) { el.bg.style.backgroundImage = `url('${url}')`; },

  setPortrait(url) {
    if (url) {
      const changed = el.portrait.getAttribute('src') !== url || el.portrait.hidden;
      el.portrait.classList.toggle('is-doppelganger', url.includes('doppelganger'));
      if (changed) {
        el.portrait.src = url;
        el.portrait.hidden = false;
        el.portrait.style.animation = 'none';
        void el.portrait.offsetWidth;
        el.portrait.style.animation = '';
      }
    } else {
      el.portrait.hidden = true;
      el.portrait.classList.remove('is-doppelganger');
    }
  },

  updateHUD(state, chapterTitle = '') {
    el.chapter.textContent = chapterTitle || CHAPTER_LABELS[String(state.chapter)] || `Глава ${state.chapter}`;
    el.objective.textContent = I18n.t('objective_prefix') + I18n.objective(state.chapter);
    el.panic.textContent = `${state.panic}%`;
    el.btnInv.textContent = I18n.t('clues_btn', state.inventory.length);
    document.body.classList.toggle('panic-high', state.panic >= 60);
  },

  checkPanicAttack(state) {
    if (state.panic < 100 || !el.panicOverlay.hidden) return;
    puzzles.pauseTimers(); // QA Major #1 Fix: pause rooftop lightning timer immediately!
    audio.play('heartbeat_fast');
    el.panicOverlay.hidden = false;
    el.panicOverlay.innerHTML = `
      <div class="panic-card">
        <h3>${I18n.t('panic_title')}</h3>
        <p>${I18n.t('panic_desc')}</p>
        <div class="panic-actions">
          <button class="title-btn primary" id="pa-breathe">${I18n.t('panic_breathe')}</button>
          <button class="title-btn" id="pa-succumb">${I18n.t('panic_succumb')}</button>
        </div>
      </div>
    `;
    el.panicOverlay.querySelector('#pa-breathe').onclick = () => {
      gameState.panic = 55;
      SaveManager.save('auto');
      el.panicOverlay.hidden = true;
      ui.updateHUD(gameState, runner.chapterData?.title || '');
      puzzles.resumeTimers();
    };
    el.panicOverlay.querySelector('#pa-succumb').onclick = () => {
      puzzles.close();
      el.panicOverlay.hidden = true;
      MetaManager.unlockEnding('breakdown');
      ui.setPortrait('./assets/portraits/doppelganger.webp');
      el.speaker.textContent = '';
      el.text.textContent = 'КОНЦОВКА 7/7 — «СРЫВ». Ноги подкосились, и я опустился на холодный кафель, закрыв глаза руками. В темноте рядом щелкнул затвор Полароида. Когда я снова поднял взгляд, коридор был пуст — а моя синяя куртка уже удалялась к выходу.';
      el.choices.innerHTML = '';
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      btn.textContent = I18n.t('start_new');
      btn.onclick = () => ui.restartGame();
      el.choices.appendChild(btn);
      updateTitleButtons();
    };
  },

  typeText(fullText, onDone) {
    clearInterval(typewriterTimer);
    el.text.textContent = '';
    let i = 0;
    finishTypingFn = () => {
      clearInterval(typewriterTimer);
      typewriterTimer = null;
      finishTypingFn = null;
      el.text.textContent = fullText;
      onDone?.();
    };
    typewriterTimer = setInterval(() => {
      el.text.textContent += fullText[i++];
      if (i >= fullText.length) finishTypingFn?.();
    }, 14);
  },

  renderDialogue(node, choices, onChoose) {
    el.hotspots.hidden = true;
    el.speaker.textContent = node.speaker || '';
    el.choices.innerHTML = '';
    if (node.text) {
      const last = dialogueLog[dialogueLog.length - 1];
      if (!last || last.text !== node.text) {
        dialogueLog.push({ speaker: node.speaker || '', text: node.text });
        if (dialogueLog.length > 25) dialogueLog.shift();
      }
    }
    this.typeText(node.text || '', () => {
      choices.forEach((choice, idx) => {
        const btn = document.createElement('button');
        btn.className = 'choice-btn';
        const keyHint = `<span class="kbd-hint">[${idx + 1}]</span>`;
        const isGlitched = gameState.panic >= 85 && idx === 0 && choices.length > 1;
        if (isGlitched) {
          btn.classList.add('choice-glitch');
          btn.innerHTML = `${keyHint}<span class="panic-tag">[${I18n.t('panic').toUpperCase()}]</span>${choice.label}`;
        } else {
          btn.innerHTML = `${keyHint}${choice.label}`;
        }
        btn.onclick = () => { audio.play('click'); onChoose(choice); };
        el.choices.appendChild(btn);
      });
    });
  },

  renderExplore(node, hotspots, onPick) {
    el.speaker.textContent = node.speaker || '';
    el.text.textContent = node.text || '';
    el.choices.innerHTML = '';
    el.hotspots.innerHTML = '';
    el.hotspots.hidden = false;
    hotspots.forEach((hs) => {
      const btn = document.createElement('button');
      const visited = hs.visitedFlag && gameState.flags[hs.visitedFlag];
      btn.className = visited ? 'hotspot-btn is-visited' : 'hotspot-btn';
      btn.style.left = `${hs.x}%`;
      btn.style.top = `${hs.y}%`;
      btn.textContent = visited ? `✓ ${hs.label}` : hs.label;
      btn.onclick = () => { audio.play('click'); onPick(hs); };
      el.hotspots.appendChild(btn);
    });
  },

  restartGame() {
    puzzles.close();
    SaveManager.clear('auto');
    dialogueLog = [];
    gameState.reset();
    el.hud.hidden = true;
    el.dialogueBox.hidden = true;
    el.hotspots.hidden = true;
    el.titleScreen.hidden = false;
    updateTitleButtons();
  }
};

const puzzles = new PuzzleManager({
  modalEl: el.modal,
  audio,
  onFlash: () => ui.triggerFlash(),
  onStateChange: (st) => {
    ui.updateHUD(st, runner.chapterData?.title || '');
    ui.checkPanicAttack(st);
  }
});

const runner = new SceneRunner({ ui, audio, puzzles });

// --- Drawers (Inventory, 3D Polaroid, Gallery, Menu) ---
function openDrawer(html) {
  el.drawer.hidden = false;
  el.drawer.innerHTML = `<div class="drawer-card">${html}<button class="drawer-close-btn" id="dr-close">${I18n.t('close')}</button></div>`;
  el.drawer.querySelector('#dr-close').onclick = () => { el.drawer.hidden = true; };
}

el.drawer.addEventListener('click', (e) => {
  if (e.target === el.drawer) el.drawer.hidden = true;
});

el.dialogueBox.addEventListener('click', () => { if (finishTypingFn) finishTypingFn(); });

el.btnPolaroid.onclick = () => {
  const st = POLAROID_STAGES[String(gameState.chapter)] || POLAROID_STAGES['1'];
  openDrawer(`
    <h3>📷 ${I18n.lang === 'en' ? 'Polaroid' : 'Полароид'}</h3>
    <p class="puzzle-hint">${I18n.t('polaroid_hint')}</p>
    <div class="polaroid-wrap" id="pol-card">
      <div class="polaroid-inner">
        <div class="polaroid-face front">
          <img class="polaroid-photo" src="${st.img}" alt="Polaroid" />
          <div class="polaroid-caption">${st.caption}</div>
        </div>
        <div class="polaroid-face back">
          <div class="polaroid-back-text">${st.back}</div>
        </div>
      </div>
    </div>
  `);
  el.drawer.querySelector('#pol-card').onclick = function () {
    audio.play('click');
    this.classList.toggle('flipped');
  };
};

el.btnInv.onclick = () => {
  const list = gameState.inventory.map((id) => {
    const it = itemsDB[id] || { title: id, desc: '' };
    const title = I18n.lang === 'en' && it.title_en ? it.title_en : it.title;
    const desc = I18n.lang === 'en' && it.desc_en ? it.desc_en : it.desc;
    const thumb = it.img ? `<img class="inv-thumb" src="${it.img}" alt="${title}" />` : '';
    return `<div class="inv-item-card">${thumb}<div><strong>${title}</strong><p style="margin:4px 0 0;font-size:0.84rem;color:#cbd5e1;">${desc}</p></div></div>`;
  }).join('') || `<p class="puzzle-hint">—</p>`;

  openDrawer(`
    <h3>${I18n.t('clues_btn', gameState.inventory.length)}</h3>
    <p class="puzzle-hint" style="color:#fde047;">${I18n.t('objective_prefix')}${I18n.objective(gameState.chapter)}</p>
    <div style="max-height:52vh;overflow-y:auto;">${list}</div>
  `);
};

function openGallery() {
  const unlocked = MetaManager.getUnlocked();
  const clues = MetaManager.getDiscoveredClues();
  const endingsHtml = Object.entries(ENDINGS_META).map(([id, m]) => {
    const done = unlocked.includes(id);
    const title = I18n.lang === 'en' ? m.title_en : m.title;
    const hint = I18n.lang === 'en' ? m.hint_en : m.hint;
    return `<div class="inv-item-card" style="opacity:${done ? 1 : 0.65};"><div><strong>${done ? '✅ ' : '🔒 '}${title}</strong><p style="margin:4px 0 0;font-size:0.82rem;color:#94a3b8;">${hint}</p></div></div>`;
  }).join('');

  openDrawer(`
    <h3>${I18n.t('gallery_title')}</h3>
    <p style="margin:0 0 8px;font-weight:600;color:#7dd3fc;">${I18n.t('clues_sec', clues.length)} • ${I18n.t('endings_sec', unlocked.length)}</p>
    <img class="gallery-lineup" src="./assets/bg/characters_lineup.webp" alt="Персонажи Шкафчик № 13Б" />
    <div style="max-height:42vh;overflow-y:auto;">${endingsHtml}</div>
  `);
}

el.btnGallery.onclick = openGallery;

el.btnMenu.onclick = () => {
  const jumpBtns = Object.entries(CHAPTER_LABELS).map(([id, label]) =>
    `<button class="puzzle-secondary" data-jump="${id}">${label}</button>`
  ).join('');
  openDrawer(`
    <h3>${I18n.t('menu')}</h3>
    <div style="display:flex;flex-direction:column;gap:8px;">
      <button class="puzzle-secondary" id="mn-lang">🌐 Язык / Language: ${I18n.lang.toUpperCase()}</button>
      <button class="puzzle-secondary" id="mn-gal">${I18n.t('gallery_btn', MetaManager.getUnlocked().length, MetaManager.getDiscoveredClues().length)}</button>
      <button class="puzzle-secondary" id="mn-title">${I18n.t('to_title')}</button>
      <button class="puzzle-secondary" id="mn-reset">${I18n.t('reset_progress')}</button>
    </div>
    <p class="puzzle-hint" style="margin:12px 0 4px;">${I18n.t('chapters_jump')}</p>
    <div class="chapter-jump-grid">${jumpBtns}</div>
  `);
  el.drawer.querySelector('#mn-lang').onclick = () => { I18n.toggle(); applyI18nDOM(); el.drawer.hidden = true; };
  el.drawer.querySelector('#mn-gal').onclick = () => openGallery();
  el.drawer.querySelector('#mn-title').onclick = () => { puzzles.close(); el.drawer.hidden = true; el.hud.hidden = true; el.dialogueBox.hidden = true; el.titleScreen.hidden = false; updateTitleButtons(); };
  el.drawer.querySelector('#mn-reset').onclick = () => { el.drawer.hidden = true; ui.restartGame(); };
  el.drawer.querySelectorAll('[data-jump]').forEach((b) => {
    b.onclick = () => { puzzles.close(); el.drawer.hidden = true; runner.loadChapter(b.dataset.jump); };
  });
};

el.btnSound.onclick = () => {
  const muted = audio.toggleMute();
  el.btnSound.textContent = muted ? '🔇' : '🔊';
};

el.btnLang.onclick = () => { I18n.toggle(); applyI18nDOM(); };

el.btnStartNew.onclick = () => {
  audio.init();
  SaveManager.clear('auto');
  gameState.reset();
  ui.showGame();
  runner.loadChapter('1');
};

el.btnContinue.onclick = () => {
  audio.init();
  if (SaveManager.load('auto')) {
    ui.showGame();
    runner.loadChapter(gameState.chapter, gameState.nodeId);
  }
};


el.btnLog.onclick = () => {
  audio.play('click');
  const html = dialogueLog.slice().reverse().map((entry) =>
    `<div class="log-entry">${entry.speaker ? `<strong>${entry.speaker}</strong>` : ''}${entry.text}</div>`
  ).join('') || `<p class="puzzle-hint">${I18n.t('log_empty')}</p>`;
  openDrawer(`<h3>📜 ${I18n.t('log_title')}</h3><div style="max-height:54vh;overflow-y:auto;">${html}</div>`);
};

// Keyboard navigation (Space/Enter to skip/continue, 1-6 for choices, Escape for drawer)
window.addEventListener('keydown', (e) => {
  if (!el.drawer.hidden) {
    if (e.key === 'Escape') el.drawer.hidden = true;
    return;
  }
  if (!el.titleScreen.hidden || !el.modal.hidden || !el.panicOverlay.hidden) return;
  if (e.key === ' ' || e.key === 'Enter') {
    if (finishTypingFn) {
      e.preventDefault();
      finishTypingFn();
    } else {
      const btns = el.choices.querySelectorAll('.choice-btn');
      if (btns.length === 1) {
        e.preventDefault();
        btns[0].click();
      }
    }
  } else if (e.key >= '1' && e.key <= '6') {
    const idx = Number(e.key) - 1;
    const btns = el.choices.querySelectorAll('.choice-btn');
    if (btns[idx]) {
      e.preventDefault();
      btns[idx].click();
    }
  }
});

// --- Bootstrap ---
(async function boot() {
  I18n.init();
  await VKBridgeService.init();
  try {
    const res = await fetch('./data/items.json');
    itemsDB = await res.json();
  } catch { itemsDB = {}; }
  applyI18nDOM();
})();
