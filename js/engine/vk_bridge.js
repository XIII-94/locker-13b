export const VKBridgeService = {
  isVK: false,
  initialized: false,

  async init() {
    try {
      const bridge = window.vkBridge;
      if (bridge && typeof bridge.send === 'function') {
        await bridge.send('VKWebAppInit');
        this.isVK = true;
        this.initialized = true;
      }
    } catch {
      this.isVK = false;
    }
  },

  async showRewardedHint() {
    if (this.isVK && window.vkBridge) {
      try {
        const res = await window.vkBridge.send('VKWebAppShowNativeAds', { ad_format: 'reward' });
        return Boolean(res?.result);
      } catch {
        return true; // graceful fallback if ad inventory unavailable
      }
    }
    return true; // Outside VK (GitHub Pages / itch.io): allow free super-hint
  }
};
