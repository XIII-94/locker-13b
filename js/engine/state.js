const SAVE_PREFIX = 'locker13b_slot_v4_';
const META_KEY = 'locker13b_meta_v4';

const memStore = {};
const safeStorage = {
  getItem(k) { try { return localStorage.getItem(k); } catch { return memStore[k] ?? null; } },
  setItem(k, v) { try { localStorage.setItem(k, v); } catch { memStore[k] = String(v); } },
  removeItem(k) { try { localStorage.removeItem(k); } catch { delete memStore[k]; } }
};

export const ENDINGS_META = {
  false_escape: {
    title: 'Концовка 1/7: Ложное спасение',
    title_en: 'Ending 1/7: False Escape',
    hint: 'Выбежать на улицу к машине в финале.',
    hint_en: 'Run outside to the car in the finale.'
  },
  replacement: {
    title: 'Концовка 2/7: Замена',
    title_en: 'Ending 2/7: Replacement',
    hint: 'Заглянуть внутрь шкафчика № 13Б.',
    hint_en: 'Step inside Locker #13B.'
  },
  true_ending: {
    title: 'Концовка 3/7: Снимок на память',
    title_en: 'Ending 3/7: Snapshot Memory',
    hint: 'Засветить снимок 1994 года перед шкафчиком.',
    hint_en: 'Overexpose the 1994 photo in front of the locker.'
  },
  secret_partners: {
    title: 'Концовка 4/7: Напарники',
    title_en: 'Ending 4/7: Partners',
    hint: 'Узнать тайну мистера Кларка в Кабинете директора.',
    hint_en: "Uncover Mr. Clark's secret in the Principal's Office."
  },
  ether_1994: {
    title: 'Концовка 5/7: Эфир 1994',
    title_en: 'Ending 5/7: Broadcast 1994',
    hint: 'Настроить передатчик 94.1 МГц на крыше и перегрузить шкафчик.',
    hint_en: 'Tune 94.1 MHz on the rooftop and overload the locker.'
  },
  break_the_loop: {
    title: 'Концовка 6/7: Разрыв петли (Истинная)',
    title_en: 'Ending 6/7: Break the Loop (True)',
    hint: 'Собрать отчёт Кларка, фото 1994 года и активировать сигнал 94.1 на крыше.',
    hint_en: "Collect Clark's report, 1994 photo, and activate the 94.1 rooftop signal."
  },
  breakdown: {
    title: 'Концовка 7/7: Срыв',
    title_en: 'Ending 7/7: Breakdown',
    hint: 'Довести шкалу паники до 100% и поддаться страху.',
    hint_en: 'Reach 100% panic and give in to fear.'
  }
};

export const MetaManager = {
  _load() {
    try {
      const raw = safeStorage.getItem(META_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        endings: Array.isArray(parsed.endings) ? parsed.endings : [],
        clues: Array.isArray(parsed.clues) ? parsed.clues : []
      };
    } catch {
      return { endings: [], clues: [] };
    }
  },
  _save(data) { safeStorage.setItem(META_KEY, JSON.stringify(data)); },
  getUnlocked() { return this._load().endings; },
  getDiscoveredClues() { return this._load().clues; },
  unlockEnding(id) {
    if (!id || !ENDINGS_META[id]) return;
    const data = this._load();
    if (!data.endings.includes(id)) {
      data.endings.push(id);
      this._save(data);
    }
  },
  discoverClue(id) {
    if (!id) return;
    const data = this._load();
    if (!data.clues.includes(id)) {
      data.clues.push(id);
      this._save(data);
    }
  }
};

export const gameState = {
  chapter: '1',
  nodeId: 'intro_bell',
  panic: 0,
  flags: {},
  inventory: [],

  reset() {
    this.chapter = '1';
    this.nodeId = 'intro_bell';
    this.panic = 0;
    this.flags = {};
    this.inventory = [];
  },

  applyEffects(effects = {}) {
    const addedItems = [];
    if (effects.panic) {
      this.panic = Math.max(0, Math.min(100, this.panic + effects.panic));
    }
    if (effects.setFlag) {
      Object.assign(this.flags, effects.setFlag);
    }
    if (effects.flag) {
      this.flags[effects.flag] = true;
    }
    const itemsToAdd = [];
    if (effects.addItem) itemsToAdd.push(effects.addItem);
    if (effects.addItem2) itemsToAdd.push(effects.addItem2);
    if (Array.isArray(effects.addItems)) itemsToAdd.push(...effects.addItems);
    itemsToAdd.forEach((id) => {
      if (id && !this.inventory.includes(id)) {
        this.inventory.push(id);
        addedItems.push(id);
        MetaManager.discoverClue(id);
      }
    });
    return { addedItems };
  },

  checkCondition(cond) {
    if (!cond) return true;
    if (cond.flag && !this.flags[cond.flag]) return false;
    if (cond.notFlag && this.flags[cond.notFlag]) return false;
    if (cond.minPanic !== undefined && this.panic < cond.minPanic) return false;
    if (cond.hasItem && !this.inventory.includes(cond.hasItem)) return false;
    if (cond.hasItem2 && !this.inventory.includes(cond.hasItem2)) return false;
    return true;
  }
};

export const SaveManager = {
  save(slot = 'auto') {
    const data = {
      chapter: gameState.chapter,
      nodeId: gameState.nodeId,
      panic: gameState.panic,
      flags: gameState.flags,
      inventory: gameState.inventory,
      savedAt: new Date().toISOString()
    };
    safeStorage.setItem(SAVE_PREFIX + slot, JSON.stringify(data));
  },
  load(slot = 'auto') {
    const raw = safeStorage.getItem(SAVE_PREFIX + slot);
    if (!raw) return false;
    try {
      const data = JSON.parse(raw);
      Object.assign(gameState, data);
      return true;
    } catch { return false; }
  },
  hasSave(slot = 'auto') { return safeStorage.getItem(SAVE_PREFIX + slot) !== null; },
  clear(slot = 'auto') { safeStorage.removeItem(SAVE_PREFIX + slot); }
};
