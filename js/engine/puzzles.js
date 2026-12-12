import { gameState } from './state.js';
import { I18n } from './i18n.js';
import { VKBridgeService } from './vk_bridge.js';

export class PuzzleManager {
  constructor({ modalEl, audio, onStateChange, onFlash }) {
    this.modalEl = modalEl;
    this.audio = audio;
    this.onStateChange = onStateChange;
    this.onFlash = onFlash;
    this.activeTimer = null;
    this.paused = false;
    this.currentCancel = null;

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.modalEl.hidden && this.currentCancel) {
        this.cancelActive();
      }
    });
    this.modalEl.addEventListener('click', (e) => {
      if (e.target === this.modalEl && this.currentCancel) {
        this.cancelActive();
      }
    });

    this.registry = {
      darkroom_keypad: (done, cancel) => this.renderKeypad(done, cancel),
      auditorium_spotlights: (done, cancel) => this.renderSpotlights(done, cancel),
      slide_projector: (done, cancel) => this.renderSlideProjector(done, cancel),
      archive_chronology: (done, cancel) => this.renderChronology(done, cancel),
      radio_tuner: (done, cancel) => this.renderRadioTuner(done, cancel)
    };
  }

  pauseTimers() { this.paused = true; }
  resumeTimers() { this.paused = false; }

  clearTimer() {
    if (this.activeTimer) {
      clearInterval(this.activeTimer);
      this.activeTimer = null;
    }
    this.paused = false;
  }

  close() {
    this.clearTimer();
    this.currentCancel = null;
    this.modalEl.hidden = true;
    this.modalEl.innerHTML = '';
  }

  cancelActive() {
    const fn = this.currentCancel;
    this.close();
    if (fn) fn();
  }

  launch(puzzleId, onSuccess, onCancel = null) {
    const handler = this.registry[puzzleId];
    if (!handler) { onSuccess(); return; }
    this.clearTimer();
    this.currentCancel = onCancel;
    this.modalEl.hidden = false;
    handler(() => {
      this.audio?.play('unlock');
      this.close();
      onSuccess();
    }, () => this.cancelActive());
  }

  triggerPenalty(panicDelta = 5) {
    gameState.applyEffects({ panic: panicDelta });
    this.audio?.play('error');
    this.onStateChange?.(gameState);
  }

  _bindCommonControls(onCancel, statusEl, hintText, superHintText) {
    const closeBtn = this.modalEl.querySelector('#pz-close');
    const backBtn = this.modalEl.querySelector('#pz-back');
    const hintBtn = this.modalEl.querySelector('#pz-hint');
    const superBtn = this.modalEl.querySelector('#pz-super');
    if (closeBtn) closeBtn.onclick = onCancel;
    if (backBtn) backBtn.onclick = onCancel;
    if (hintBtn) hintBtn.onclick = () => { statusEl.textContent = hintText; };
    if (superBtn) superBtn.onclick = async () => {
      const ok = await VKBridgeService.showRewardedHint();
      if (ok) statusEl.textContent = superHintText;
    };
  }

  // 1. Keypad (1394)
  renderKeypad(onSuccess, onCancel) {
    const TARGET = '1394';
    let input = '';
    this.modalEl.innerHTML = `
      <div class="puzzle-card">
        <div class="puzzle-head">
          <h3>Замок шкафа Лизы</h3>
          <button class="puzzle-close" id="pz-close">✕</button>
        </div>
        <p class="puzzle-hint">4 цифры. Проверь улики из красной комнаты.</p>
        <div class="keypad-display" id="kp-display">____</div>
        <div class="keypad-grid">
          ${[1,2,3,4,5,6,7,8,9,'C',0,'OK'].map(k => `<button class="kp-btn" data-key="${k}">${k}</button>`).join('')}
        </div>
        <div class="puzzle-status" id="kp-status"></div>
        <div class="puzzle-footer">
          <button class="puzzle-secondary" id="pz-hint">${I18n.t('hint_btn')}</button>
          <button class="puzzle-secondary puzzle-vk" id="pz-super">${I18n.t('super_hint_btn')}</button>
          <button class="puzzle-secondary" id="pz-back">${I18n.t('back_leave')}</button>
        </div>
      </div>
    `;
    const display = this.modalEl.querySelector('#kp-display');
    const status = this.modalEl.querySelector('#kp-status');
    this._bindCommonControls(
      onCancel, status,
      'Подсказка: посмотри на цифры в углу мокрого снимка.',
      'Супер-подсказка: код — 1394 (номер шкафчика 13 и год 94).'
    );
    this.modalEl.querySelectorAll('.kp-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.key;
        this.audio?.play('click');
        if (key === 'C') { input = ''; status.textContent = ''; }
        else if (key === 'OK') {
          if (input === TARGET) { status.textContent = 'Щелчок! Замок открыт.'; setTimeout(onSuccess, 400); }
          else { status.textContent = 'Неверный код. В темноте что-то скрипнуло...'; input = ''; this.triggerPenalty(5); }
        } else if (input.length < 4) { input += key; }
        display.textContent = input.padEnd(4, '_');
      });
    });
  }

  // 2. Spotlights (All 3 ON)
  renderSpotlights(onSuccess, onCancel) {
    let lights = [false, true, false];
    const labels = ['Кулисы', 'Гримерка', 'Люк в полу'];
    const render = () => {
      this.modalEl.innerHTML = `
        <div class="puzzle-card">
          <div class="puzzle-head">
            <h3>Пульт осветителя</h3>
            <button class="puzzle-close" id="pz-close">✕</button>
          </div>
          <p class="puzzle-hint">Включите все 3 софита, чтобы осветить гримерку.</p>
          <div class="lights-row">
            ${lights.map((on, i) => `<div class="light-bulb ${on ? 'on' : ''}">${labels[i]}</div>`).join('')}
          </div>
          <div class="lever-row">
            <button class="lever-btn" data-l="0">Рычаг А</button>
            <button class="lever-btn" data-l="1">Рычаг Б</button>
            <button class="lever-btn" data-l="2">Рычаг В</button>
          </div>
          <div class="puzzle-status" id="sp-status"></div>
          <div class="puzzle-footer">
            <button class="puzzle-secondary" id="pz-hint">${I18n.t('hint_btn')}</button>
            <button class="puzzle-secondary puzzle-vk" id="pz-super">${I18n.t('super_hint_btn')}</button>
            <button class="puzzle-secondary" id="pz-back">${I18n.t('back_leave')}</button>
          </div>
        </div>
      `;
      const status = this.modalEl.querySelector('#sp-status');
      this._bindCommonControls(
        onCancel, status,
        'Схема: А меняет 1 и 2; Б меняет 2 и 3; В меняет 1 и 3.',
        'Супер-подсказка: нажми «Рычаг В» — все три софита вспыхнут сразу!'
      );
      this.modalEl.querySelectorAll('.lever-btn').forEach(btn => {
        btn.onclick = () => {
          this.audio?.play('click');
          const l = Number(btn.dataset.l);
          if (l === 0) { lights[0] = !lights[0]; lights[1] = !lights[1]; }
          if (l === 1) { lights[1] = !lights[1]; lights[2] = !lights[2]; }
          if (l === 2) { lights[0] = !lights[0]; lights[2] = !lights[2]; }
          if (lights.every(Boolean)) { setTimeout(onSuccess, 350); }
          render();
        };
      });
    };
    render();
  }

  // 3. Slide Projector (Biology)
  renderSlideProjector(onSuccess, onCancel) {
    const correct = ['flash', 'shadow', 'locker', 'blank'];
    const labels = { flash: 'Вспышка', shadow: 'Тень', locker: 'Шкафчик', blank: 'Пустое лицо' };
    let selected = [];
    this.modalEl.innerHTML = `
      <div class="puzzle-card">
        <div class="puzzle-head">
          <h3>Диапроектор 1994</h3>
          <button class="puzzle-close" id="pz-close">✕</button>
        </div>
        <p class="puzzle-hint">Соберите 4 слайда в правильной последовательности.</p>
        <div class="keypad-display" id="slide-seq" style="font-size:0.95rem;">—</div>
        <div class="lever-row">
          ${['locker', 'flash', 'blank', 'shadow'].map(id => `<button class="lever-btn" data-slide="${id}">${labels[id]}</button>`).join('')}
        </div>
        <div class="puzzle-status" id="sl-status"></div>
        <div class="puzzle-footer">
          <button class="puzzle-secondary" id="sl-reset">Сбросить</button>
          <button class="puzzle-secondary" id="pz-hint">${I18n.t('hint_btn')}</button>
          <button class="puzzle-secondary puzzle-vk" id="pz-super">${I18n.t('super_hint_btn')}</button>
          <button class="puzzle-secondary" id="pz-back">${I18n.t('back_leave')}</button>
        </div>
      </div>
    `;
    const seqEl = this.modalEl.querySelector('#slide-seq');
    const status = this.modalEl.querySelector('#sl-status');
    this._bindCommonControls(
      onCancel, status,
      'Загадка на скелете: сначала свет, затем силуэт, металл и стёртое лицо.',
      'Супер-подсказка: Вспышка → Тень → Шкафчик → Пустое лицо.'
    );
    this.modalEl.querySelector('#sl-reset').onclick = () => { selected = []; seqEl.textContent = '—'; status.textContent = ''; };
    this.modalEl.querySelectorAll('[data-slide]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.slide;
        if (selected.includes(id)) return;
        this.audio?.play('click');
        selected.push(id);
        seqEl.textContent = selected.map(s => labels[s]).join(' → ');
        if (selected.length === 4) {
          if (selected.every((v, i) => v === correct[i])) { setTimeout(onSuccess, 350); }
          else {
            status.textContent = 'Кадры смазались. Попробуйте другой порядок.';
            selected = []; seqEl.textContent = '—';
            this.triggerPenalty(5);
          }
        }
      };
    });
  }

  // 4. Archive Chronology (1994 -> 2004 -> 2014 -> 2024)
  renderChronology(onSuccess, onCancel) {
    const correct = ['1994', '2004', '2014', '2024'];
    const cards = [
      { y: '2014', t: '2014 — Сбой камер у 13Б' },
      { y: '1994', t: '1994 — Пропажа Тобиаса М.' },
      { y: '2024', t: '2024 — Выпуск Макса' },
      { y: '2004', t: '2004 — Закрытие фотокружка' }
    ];
    let picked = [];
    this.modalEl.innerHTML = `
      <div class="puzzle-card">
        <div class="puzzle-head">
          <h3>Хронология архива</h3>
          <button class="puzzle-close" id="pz-close">✕</button>
        </div>
        <p class="puzzle-hint">Расставьте дела от самого старого к новому.</p>
        <div class="keypad-display" id="ch-seq" style="font-size:0.95rem;">—</div>
        <div class="lever-row" style="flex-direction:column;">
          ${cards.map(c => `<button class="lever-btn" data-y="${c.y}">${c.t}</button>`).join('')}
        </div>
        <div class="puzzle-status" id="ch-status"></div>
        <div class="puzzle-footer">
          <button class="puzzle-secondary" id="ch-reset">Сбросить</button>
          <button class="puzzle-secondary" id="pz-hint">${I18n.t('hint_btn')}</button>
          <button class="puzzle-secondary puzzle-vk" id="pz-super">${I18n.t('super_hint_btn')}</button>
          <button class="puzzle-secondary" id="pz-back">${I18n.t('back_leave')}</button>
        </div>
      </div>
    `;
    const seqEl = this.modalEl.querySelector('#ch-seq');
    const status = this.modalEl.querySelector('#ch-status');
    this._bindCommonControls(
      onCancel, status,
      'Подсказка: инциденты повторяются ровно каждые 10 лет.',
      'Супер-подсказка: порядок — 1994 → 2004 → 2014 → 2024.'
    );
    this.modalEl.querySelector('#ch-reset').onclick = () => { picked = []; seqEl.textContent = '—'; status.textContent = ''; };
    this.modalEl.querySelectorAll('[data-y]').forEach(btn => {
      btn.onclick = () => {
        const y = btn.dataset.y;
        if (picked.includes(y)) return;
        this.audio?.play('click');
        picked.push(y);
        seqEl.textContent = picked.join(' → ');
        if (picked.length === 4) {
          if (picked.every((v, i) => v === correct[i])) { setTimeout(onSuccess, 350); }
          else {
            status.textContent = 'Неверный порядок лет.';
            picked = []; seqEl.textContent = '—';
            this.triggerPenalty(5);
          }
        }
      };
    });
  }

  // 5. Rooftop Radio Tuner (94.1 MHz with 20s storm timer, cleanly pausable on Panic Attack!)
  renderRadioTuner(onSuccess, onCancel) {
    let freq = 88.5;
    const target = 94.1;
    let timeLeft = 20;

    this.modalEl.innerHTML = `
      <div class="puzzle-card">
        <div class="puzzle-head">
          <h3>Радиопередатчик (Крыша)</h3>
          <button class="puzzle-close" id="pz-close">✕</button>
        </div>
        <div class="storm-timer" id="storm-timer">⚡ До разряда молнии: 20с</div>
        <p class="puzzle-hint">Поймайте несущую частоту 1994 года до удара молнии.</p>
        <div class="keypad-display" id="radio-freq">88.5 МГц</div>
        <input type="range" id="radio-slider" min="88.0" max="100.0" step="0.1" value="88.5" style="width:100%;margin:12px 0;">
        <div class="puzzle-status" id="radio-status">Сигнал: сильные помехи</div>
        <button class="puzzle-submit" id="radio-lock" style="width:100%;margin-top:8px;">Зафиксировать волну</button>
        <div class="puzzle-footer">
          <button class="puzzle-secondary" id="pz-hint">${I18n.t('hint_btn')}</button>
          <button class="puzzle-secondary puzzle-vk" id="pz-super">${I18n.t('super_hint_btn')}</button>
          <button class="puzzle-secondary" id="pz-back">${I18n.t('back_leave')}</button>
        </div>
      </div>
    `;
    const timerEl = this.modalEl.querySelector('#storm-timer');
    const freqEl = this.modalEl.querySelector('#radio-freq');
    const slider = this.modalEl.querySelector('#radio-slider');
    const statusEl = this.modalEl.querySelector('#radio-status');

    this._bindCommonControls(
      onCancel, statusEl,
      'Частота была на слайде из кабинета биологии (и на кассете у вышки).',
      'Супер-подсказка: выстави ровно 94.1 МГц и нажми «Зафиксировать волну»!'
    );

    const updateFreq = () => {
      freq = Number(slider.value);
      freqEl.textContent = `${freq.toFixed(1)} МГц`;
      const diff = Math.abs(freq - target);
      if (diff < 0.15) { statusEl.textContent = 'Сигнал: ЧИСТЫЙ ЭФИР (голос Кларка!)'; statusEl.style.color = '#68d391'; }
      else if (diff < 1.2) { statusEl.textContent = 'Сигнал: рядом, сквозь треск пробивается голос…'; statusEl.style.color = '#ffd166'; }
      else { statusEl.textContent = 'Сигнал: сильные помехи'; statusEl.style.color = '#e5484d'; }
    };
    slider.oninput = updateFreq;

    this.activeTimer = setInterval(() => {
      if (this.paused) return; // QA Major #1 Fix: paused during Panic Attack!
      timeLeft -= 1;
      timerEl.textContent = `⚡ До разряда молнии: ${timeLeft}с`;
      timerEl.classList.toggle('danger', timeLeft <= 5);
      if (timeLeft <= 0) {
        timeLeft = 20;
        slider.value = '88.5';
        updateFreq();
        this.onFlash?.();
        statusEl.textContent = '⚡ УДАР МОЛНИИ! Частота сбилась (+15% паники)';
        statusEl.style.color = '#ef4444';
        this.triggerPenalty(15);
      }
    }, 1000);

    this.modalEl.querySelector('#radio-lock').onclick = () => {
      if (Math.abs(freq - target) < 0.15) {
        this.clearTimer();
        setTimeout(onSuccess, 300);
      } else {
        statusEl.textContent = 'Только белый шум. Подкрутите шкалу точнее.';
        this.triggerPenalty(5);
      }
    };
  }
}
