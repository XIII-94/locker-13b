const LANG_KEY = 'locker13b_lang_v4';

const DICT = {
  ru: {
    eyebrow: "DIRECTOR'S CUT • v5.2",
    game_title: 'Шкафчик № 13Б',
    game_sub: '«Не оставайся в школе после пяти. И никогда не переворачивай чужие снимки.»',
    start_new: 'Начать игру',
    continue: 'Продолжить',
    gallery_btn: (e, c) => `Галерея (${e}/7 • ${c}/13)`,
    panic: 'Паника',
    menu: 'Меню',
    clues_btn: (n) => `Улики (${n})`,
    clue_found: (t) => `Найдена улика: ${t}`,
    objective_prefix: 'Цель: ',
    back_leave: '← Отойти',
    hint_btn: '💡 Подсказка',
    super_hint_btn: '🎬 Супер-подсказка',
    panic_title: 'ПАНИЧЕСКАЯ АТАКА (100%)',
    panic_desc: 'Пульс стучит в висках, коридор расплывается в красном тумане. Ты можешь взять себя в руки — или сдаться ужасу.',
    panic_breathe: 'Перевести дух (сбросить панику до 55%)',
    panic_succumb: 'Поддаться панике (Открыть концовку 7/7 «Срыв»)',
    polaroid_hint: 'Нажми на снимок, чтобы перевернуть его',
    close: 'Закрыть',
    log_title: 'История диалогов',
    log_empty: 'История пока пуста.',
    gallery_title: 'Галерея прохождения',
    endings_sec: (n) => `Концовки (${n}/7)`,
    clues_sec: (n) => `Найденные улики (${n}/13)`,
    chapters_jump: 'Быстрый переход по главам',
    to_title: 'На титульный экран',
    reset_progress: 'Сбросить текущее сохранение',
    objectives: {
      '1': 'Открыть шкафчик 13Б и разобраться со снимком',
      '2': 'Найти карту доступа Лизы в фотолаборатории',
      'office': 'Изучить архив директора 1994 года',
      'library': 'Проверить картотеку и пережить встречу в библиотеке',
      '3': 'Настроить софиты в актовом зале и найти ключ от подвала',
      'biology': 'Собрать слайды 1994 года в диапроекторе',
      '4': 'Восстановить хронологию выпусков и найти мастер-ключ',
      'rooftop': 'Поймать частоту 94.1 МГц на крыше во время грозы',
      '5': 'Выжить у шкафчика № 13Б и выбрать свою концовку'
    }
  },
  en: {
    eyebrow: "DIRECTOR'S CUT • v5.2",
    game_title: 'Locker #13B',
    game_sub: '"Never stay at school past five. And never flip someone else\'s Polaroid."',
    start_new: 'New Game',
    continue: 'Continue',
    gallery_btn: (e, c) => `Gallery (${e}/7 • ${c}/13)`,
    panic: 'Panic',
    menu: 'Menu',
    clues_btn: (n) => `Clues (${n})`,
    clue_found: (t) => `Clue found: ${t}`,
    objective_prefix: 'Objective: ',
    back_leave: '← Step Back',
    hint_btn: '💡 Hint',
    super_hint_btn: '🎬 Super Hint',
    panic_title: 'PANIC ATTACK (100%)',
    panic_desc: 'Your pulse hammers in your ears as the hallway blurs in red haze. Catch your breath — or surrender to the terror.',
    panic_breathe: 'Catch your breath (reset panic to 55%)',
    panic_succumb: 'Give in to panic (Unlock Ending 7/7 "Breakdown")',
    polaroid_hint: 'Click the Polaroid to flip it over',
    close: 'Close',
    log_title: 'Dialogue Log',
    log_empty: 'No dialogue history yet.',
    gallery_title: 'Progress Gallery',
    endings_sec: (n) => `Endings (${n}/7)`,
    clues_sec: (n) => `Discovered Clues (${n}/13)`,
    chapters_jump: 'Quick Chapter Select',
    to_title: 'Title Screen',
    reset_progress: 'Clear Current Save',
    objectives: {
      '1': 'Open Locker 13B and investigate the Polaroid',
      '2': "Find Lisa's access card in the darkroom",
      'office': "Search the Principal's 1994 files",
      'library': 'Check the card catalog and survive the library',
      '3': 'Align auditorium spotlights and find the basement key',
      'biology': 'Order the 1994 slides in the biology projector',
      '4': 'Reconstruct the yearbook timeline and find the master key',
      'rooftop': 'Tune 94.1 MHz on the rooftop during the storm',
      '5': 'Confront Locker #13B and choose your ending'
    }
  }
};

export const I18n = {
  lang: 'ru',
  init() {
    try { this.lang = localStorage.getItem(LANG_KEY) || 'ru'; } catch { this.lang = 'ru'; }
  },
  toggle() {
    this.lang = this.lang === 'ru' ? 'en' : 'ru';
    try { localStorage.setItem(LANG_KEY, this.lang); } catch {}
    return this.lang;
  },
  t(key, ...args) {
    const val = DICT[this.lang]?.[key] ?? DICT.ru[key] ?? key;
    return typeof val === 'function' ? val(...args) : val;
  },
  objective(chapterId) {
    const map = DICT[this.lang]?.objectives || DICT.ru.objectives;
    return map[String(chapterId)] || '';
  }
};
