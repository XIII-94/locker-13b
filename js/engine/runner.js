import { gameState, SaveManager, MetaManager } from './state.js';

const CHAPTER_FILES = {
  '1': 'chapter1.json',
  '2': 'chapter2.json',
  'office': 'chapter_office.json',
  'library': 'chapter_library.json',
  '3': 'chapter3.json',
  'biology': 'chapter_biology.json',
  '4': 'chapter4.json',
  'rooftop': 'chapter_rooftop.json',
  '5': 'chapter5.json'
};

export class SceneRunner {
  constructor({ ui, audio, puzzles }) {
    this.ui = ui;
    this.audio = audio;
    this.puzzles = puzzles;
    this.chapterData = null;
  }

  async loadChapter(chapterId, startNodeId = null) {
    const key = String(chapterId);
    const file = CHAPTER_FILES[key] || `chapter${key}.json`;
    const res = await fetch(`./data/${file}`);
    if (!res.ok) throw new Error(`Не удалось загрузить ${file}`);

    this.chapterData = await res.json();
    gameState.chapter = key;

    const targetNode = startNodeId && this.chapterData.nodes[startNodeId]
      ? startNodeId
      : this.chapterData.startNode;
    if (!startNodeId) this.ui.showChapterCard(key, this.chapterData.title);
    this.goToNode(targetNode);
  }

  goToNode(nodeId) {
    if (nodeId === 'restart') {
      this.ui.restartGame();
      return;
    }
    const node = this.chapterData.nodes[nodeId];
    if (!node) return;

    gameState.nodeId = nodeId;
    if (node.effects) {
      const { addedItems } = gameState.applyEffects(node.effects);
      addedItems.forEach((id) => this.ui.showClueToast(id));
    }
    if (node.theme) { document.body.className = `theme-${node.theme}`; this.audio.setAmbient(node.theme); }
    if (node.unlockEnding) MetaManager.unlockEnding(node.unlockEnding);
    if (node.bg) this.ui.setBackground(`./assets/bg/${node.bg}`);
    this.ui.setPortrait(node.portrait ? `./assets/portraits/${node.portrait}` : null);
    if (node.sfx) this.audio.play(node.sfx);

    SaveManager.save('auto');
    this.ui.updateHUD(gameState, this.chapterData.title);
    this.ui.checkPanicAttack(gameState);

    if (node.type === 'explore') {
      const visibleHotspots = (node.hotspots || []).filter((h) => gameState.checkCondition(h.if));
      this.ui.renderExplore(node, visibleHotspots, (hs) => this.handleAction(hs));
    } else if (node.type === 'puzzle') {
      this.puzzles.launch(
        node.puzzleId,
        () => this.goToNode(node.onSuccess),
        node.onCancel ? () => this.goToNode(node.onCancel) : null
      );
    } else if (node.type === 'nextChapter') {
      this.loadChapter(node.chapter);
    } else {
      const visibleChoices = (node.choices || []).filter((c) => gameState.checkCondition(c.if));
      this.ui.renderDialogue(node, visibleChoices, (choice) => this.handleAction(choice));
    }
  }

  handleAction(action) {
    if (action.effects) {
      const { addedItems } = gameState.applyEffects(action.effects);
      addedItems.forEach((id) => this.ui.showClueToast(id));
      this.ui.checkPanicAttack(gameState);
    }
    if (action.next) this.goToNode(action.next);
  }
}
