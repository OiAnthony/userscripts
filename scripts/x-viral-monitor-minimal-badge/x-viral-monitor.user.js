// ==UserScript==
// @name         X Viral Monitor Minimal Badge
// @namespace    https://github.com/OiAnthony/userscripts
// @version      0.3.4
// @description  X velocity badges & floating leaderboard (supports 2026 x-web Relay/Tailwind DOM & api.x.com/graphql + legacy X).
// @author       IcyCat, Chlience, OiAnthony
// @homepageURL  https://github.com/OiAnthony/userscripts
// @supportURL   https://github.com/OiAnthony/userscripts/issues
// @updateURL    https://raw.githubusercontent.com/OiAnthony/userscripts/main/scripts/x-viral-monitor-minimal-badge/x-viral-monitor.user.js
// @downloadURL  https://raw.githubusercontent.com/OiAnthony/userscripts/main/scripts/x-viral-monitor-minimal-badge/x-viral-monitor.user.js
// @license      MIT
// @match        https://x.com/*
// @match        https://pro.x.com/*
// @run-at       document-start
// @sandbox      JavaScript
// @grant        unsafeWindow
// @grant        GM_registerMenuCommand
// ==/UserScript==

(() => {
  'use strict';

  const GRAPHQL_RE = /\/(?:i\/api\/)?graphql(?:\/|\?|$)/;
  const tweetDataStore = new Map();
  const promotedTweetIds = new Set();
  const velocityThresholds = { trending: 1000, viral: 10000 };
  const DEFAULT_COLUMNS = [
    { id: 'rank', visible: true },
    { id: 'icon', visible: true },
    { id: 'handle', visible: true },
    { id: 'preview', visible: true },
    { id: 'views', visible: true },
    { id: 'velocity', visible: true },
  ];
  const I18N = {
    en: {
      colRank: 'Rank',
      colIcon: 'Icon',
      colHandle: 'Handle',
      colPreview: 'Preview',
      colViews: 'Views',
      colVelocity: 'Velocity',
      contentViews: 'Views',
      contentLikes: 'Likes',
      contentRetweets: 'Retweets',
      contentReplies: 'Replies',
      contentBookmarks: 'Bookmarks',
      contentVelocity: 'Velocity',
      contentViralScore: 'Viral Score',
      contentPosted: 'Posted',
      contentFallbackTweetLabel: 'Tweet',
      contentLeaderboardTitle: 'Velocity Monitor',
      contentLeaderboardDragToMove: 'Drag to move',
      contentLeaderboardSettings: 'Settings',
      contentLeaderboardBackToPrevious: 'Back to previous position',
      contentLeaderboardTotalViews: 'Total views',
      settingBadgeStyle: 'Badge style',
      settingBadgePillSolid: 'Pill solid',
      settingBadgeInlineClassic: 'Inline classic',
      settingTrending: 'Trending /h',
      settingViral: 'Viral /h',
      settingRows: 'Rows',
      settingColumns: 'Columns',
      settingLeaderboardEnabled: 'Floating leaderboard',
      settingSave: 'Save',
    },
    zh: {
      colRank: '排名',
      colIcon: '等级图标',
      colHandle: '用户名',
      colPreview: '推文预览',
      colViews: '浏览量',
      colVelocity: '流速',
      contentViews: '浏览量',
      contentLikes: '点赞',
      contentRetweets: '转发',
      contentReplies: '回复',
      contentBookmarks: '收藏',
      contentVelocity: '流速',
      contentViralScore: '爆帖指数',
      contentPosted: '发布时间',
      contentFallbackTweetLabel: '推文',
      contentLeaderboardTitle: '本页热点',
      contentLeaderboardDragToMove: '拖动以移动',
      contentLeaderboardSettings: '设置',
      contentLeaderboardBackToPrevious: '返回之前的滚动位置',
      contentLeaderboardTotalViews: '总浏览量',
      settingBadgeStyle: '徽章样式',
      settingBadgePillSolid: '胶囊实底',
      settingBadgeInlineClassic: '经典行内',
      settingTrending: '蹿升阈值 /h',
      settingViral: '爆款阈值 /h',
      settingRows: '显示行数',
      settingColumns: '显示字段',
      settingLeaderboardEnabled: '悬浮榜',
      settingSave: '保存',
    },
    ja: {
      colRank: '順位',
      colIcon: 'ティアアイコン',
      colHandle: 'ユーザー名',
      colPreview: '投稿プレビュー',
      colViews: '表示回数',
      colVelocity: '流速',
      contentViews: '表示回数',
      contentLikes: 'いいね',
      contentRetweets: 'リポスト',
      contentReplies: '返信',
      contentBookmarks: 'ブックマーク',
      contentVelocity: '流速',
      contentViralScore: 'バズ指数',
      contentPosted: '投稿日時',
      contentFallbackTweetLabel: '投稿',
      contentLeaderboardTitle: 'このページの注目投稿',
      contentLeaderboardDragToMove: 'ドラッグして移動',
      contentLeaderboardSettings: '設定',
      contentLeaderboardBackToPrevious: '前のスクロール位置に戻る',
      contentLeaderboardTotalViews: '総表示回数',
      settingBadgeStyle: 'バッジスタイル',
      settingBadgePillSolid: 'ソリッドピル',
      settingBadgeInlineClassic: 'クラシックインライン',
      settingTrending: '上昇中のしきい値 /h',
      settingViral: 'バズのしきい値 /h',
      settingRows: '表示件数',
      settingColumns: '表示項目',
      settingLeaderboardEnabled: 'フローティングリーダーボード',
      settingSave: '保存',
    },
  };

  function detectLanguage() {
    const candidates = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language || 'en'];
    for (const lang of candidates) {
      const normalized = String(lang || '').toLowerCase();
      if (normalized.startsWith('zh')) return 'zh';
      if (normalized.startsWith('ja')) return 'ja';
      if (normalized.startsWith('en')) return 'en';
    }
    return 'en';
  }

  const currentLanguage = detectLanguage();
  const currentLocale = currentLanguage === 'zh' ? 'zh-CN' : currentLanguage === 'ja' ? 'ja-JP' : 'en-US';

  function t(key) {
    return I18N[currentLanguage]?.[key] || I18N.en[key] || key;
  }

  function getScriptHostWindow() {
    try {
      if (typeof unsafeWindow === 'object' && unsafeWindow) return unsafeWindow;
    } catch (_) {}
    return window;
  }

  function getPageWindow() {
    const host = getScriptHostWindow();
    try {
      return host.wrappedJSObject || host;
    } catch (_) {
      return host;
    }
  }

  function exportToPage(fn) {
    const host = getScriptHostWindow();
    try {
      if (typeof exportFunction === 'function') return exportFunction(fn, host);
    } catch (_) {}
    return fn;
  }

  const COLUMN_LABELS = {
    rank: 'colRank',
    icon: 'colIcon',
    handle: 'colHandle',
    preview: 'colPreview',
    views: 'colViews',
    velocity: 'colVelocity',
  };
  const KNOWN_COLUMN_IDS = DEFAULT_COLUMNS.map((column) => column.id);
  const settings = loadSettings();
  velocityThresholds.trending = settings.trending;
  velocityThresholds.viral = Math.max(settings.viral, settings.trending + 1);
  const debugWindow = getScriptHostWindow();

  const debugState = {
    language: currentLanguage,
    locale: currentLocale,
    capturedGraphql: 0,
    extractedTweets: 0,
    leaderboardItems: 0,
    settings,
    hookInstalled: false,
    receivedMessages: 0,
    ignoredMessages: 0,
    lastMessageUrl: '',
    lastIgnoredReason: '',
    lastCapturedAt: 0,
    lastHookError: '',
    getTweets: () => Array.from(tweetDataStore.values()),
  };
  window.__xvmTampermonkey = debugState;
  try { debugWindow.__xvmTampermonkey = debugState; } catch (_) {}

  function captureGraphqlText(url, text, source) {
    debugState.receivedMessages += 1;
    debugState.lastMessageUrl = url || '';

    if (!GRAPHQL_RE.test(url || '')) {
      debugState.ignoredMessages += 1;
      debugState.lastIgnoredReason = 'non-graphql-url';
      return;
    }
    if (typeof text !== 'string' || !text) {
      debugState.ignoredMessages += 1;
      debugState.lastIgnoredReason = 'empty-response-text';
      return;
    }

    let payload;
    try {
      payload = JSON.parse(text);
    } catch (_) {
      debugState.ignoredMessages += 1;
      debugState.lastIgnoredReason = 'invalid-json';
      return;
    }

    debugState.capturedGraphql += 1;
    const found = scanForTweets(payload);
    if (found) {
      debugState.extractedTweets += found;
      console.debug('[XVM-TM] GraphQL captured', source, 'tweets:', found);
      scheduleRender();
    }
    debugState.lastCapturedAt = Date.now();
  }

  function loadSettings() {
    try {
      const parsed = JSON.parse(localStorage.getItem('xvmTampermonkeySettings') || '{}');
      const trending = Number.parseInt(parsed.trending, 10);
      const viral = Number.parseInt(parsed.viral, 10);
      const leaderboardCount = Number.parseInt(parsed.leaderboardCount, 10);
      const leaderboardWidth = Number.parseInt(parsed.leaderboardWidth, 10);
      const leaderboardHeight = Number.parseInt(parsed.leaderboardHeight, 10);
      const pos = parsed.leaderboardPos;
      return {
        trending: Number.isFinite(trending) && trending > 0 ? trending : 1000,
        viral: Number.isFinite(viral) && viral > 0 ? viral : 10000,
        leaderboardEnabled: parsed.leaderboardEnabled !== false,
        leaderboardCount: Number.isFinite(leaderboardCount) ? Math.max(1, Math.min(50, leaderboardCount)) : 10,
        leaderboardWidth: Number.isFinite(leaderboardWidth) ? Math.max(240, Math.min(640, leaderboardWidth)) : 280,
        leaderboardHeight: Number.isFinite(leaderboardHeight) ? Math.max(120, Math.min(800, leaderboardHeight)) : 360,
        leaderboardPos: pos && Number.isFinite(pos.left) && Number.isFinite(pos.top) ? { left: pos.left, top: pos.top } : null,
        leaderboardDocked: parsed.leaderboardDocked !== false,
        leaderboardColumns: normalizeColumns(parsed.leaderboardColumns),
        badgeStyle: parsed.badgeStyle === 'inline-classic' ? 'inline-classic' : 'pill-solid',
      };
    } catch (_) {
      return { trending: 1000, viral: 10000, leaderboardEnabled: true, leaderboardCount: 10, leaderboardWidth: 280, leaderboardHeight: 360, leaderboardPos: null, leaderboardDocked: true, leaderboardColumns: normalizeColumns(null), badgeStyle: 'pill-solid' };
    }
  }

  function normalizeColumns(raw) {
    if (!Array.isArray(raw)) return DEFAULT_COLUMNS.map((column) => ({ ...column }));
    const seen = new Set();
    const out = [];
    for (const column of raw) {
      if (!column || typeof column.id !== 'string' || !KNOWN_COLUMN_IDS.includes(column.id)) continue;
      if (seen.has(column.id)) continue;
      seen.add(column.id);
      out.push({ id: column.id, visible: !!column.visible });
    }
    for (const column of DEFAULT_COLUMNS) {
      if (!seen.has(column.id)) out.push({ ...column });
    }
    return out;
  }

  function saveSettings() {
    localStorage.setItem('xvmTampermonkeySettings', JSON.stringify(settings));
  }

  function applySettings() {
    velocityThresholds.trending = settings.trending;
    velocityThresholds.viral = Math.max(settings.viral, settings.trending + 1);
    document.documentElement.dataset.xvmBadgeStyle = settings.badgeStyle;
    document.querySelectorAll('article[data-xvm-tm-scored]').forEach((article) => {
      article.removeAttribute('data-xvm-tm-scored');
      article.removeAttribute('data-xvm-tm-scored-id');
    });
    document.querySelectorAll('.xvm-badge').forEach((badge) => badge.remove());
    leaderboardHtml = '';
    if (!settings.leaderboardEnabled) hideLeaderboard();
    scheduleRender();
  }

  function injectCss() {
    document.documentElement.dataset.xvmBadgeStyle = settings.badgeStyle;
    if (document.getElementById('xvm-tm-style')) return;
    const style = document.createElement('style');
    style.id = 'xvm-tm-style';
    style.textContent = `
.xvm-badge {
  display: inline-flex;
  align-items: center;
  align-self: center;
  flex-shrink: 0;
  gap: 3px;
  margin-left: auto;
  padding: 1px 8px 1px 6px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 18px;
  height: fit-content;
  color: var(--x-fg-primary, #e7e9ea);
  vertical-align: middle;
  cursor: default;
  user-select: none;
  white-space: nowrap;
}
.xvm-badge::before { content: attr(data-prefix); font-size: 11px; line-height: 1; }
.xvm-badge::after { content: attr(data-velocity) "/h"; }
.xvm-badge--green { color: var(--x-fg-success, #00ba7c); background: rgba(0, 186, 124, 0.16); }
.xvm-badge--orange { color: var(--x-orange-400, #ff7a00); background: rgba(255, 122, 0, 0.16); }
.xvm-badge--red { color: var(--x-fg-destructive, #f4212e); background: rgba(244, 33, 46, 0.16); }
html[data-xvm-badge-style="inline-classic"] .xvm-badge {
  gap: 0;
  margin-left: auto;
  margin-right: 4px;
  padding: 0;
  border-radius: 0;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  color: var(--x-fg-secondary, #71767b);
  background: transparent;
  white-space: nowrap;
  transition: color 0.2s;
}
html[data-xvm-badge-style="inline-classic"] .xvm-badge::before {
  content: attr(data-prefix) " " attr(data-velocity) "/h";
  font-size: inherit;
}
html[data-xvm-badge-style="inline-classic"] .xvm-badge::after { content: ""; }
html[data-xvm-badge-style="inline-classic"] .xvm-badge:hover { color: var(--x-fg-brand, #1d9bf0); }
html[data-xvm-badge-style="inline-classic"] .xvm-badge--green { color: var(--x-fg-success, #00ba7c); background: transparent; }
html[data-xvm-badge-style="inline-classic"] .xvm-badge--orange { color: var(--x-orange-400, #ff7a00); background: transparent; }
html[data-xvm-badge-style="inline-classic"] .xvm-badge--red { color: var(--x-fg-destructive, #f4212e); background: transparent; }
.xvm-lb {
  display: none;
  position: fixed;
  right: 16px;
  top: 72px;
  width: 280px;
  max-width: calc(100vw - 32px);
  background: var(--x-bg-primary, #000000);
  color: var(--x-fg-primary, #e7e9ea);
  border: 1px solid var(--x-border-normal, rgb(47, 51, 54));
  border-radius: 16px;
  font-family: var(--x-font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", sans-serif);
  box-shadow: 0 8px 24px var(--x-bg-alpha-50, rgba(0, 0, 0, 0.5));
  z-index: 9;
  overflow: hidden;
}
.xvm-lb.xvm-lb-docked {
  position: static;
  width: 100%;
  max-width: 100%;
  box-shadow: none;
  z-index: 1;
}
.xvm-lb.xvm-lb-docked .xvm-lb-resize,
.xvm-lb.xvm-lb-docked .xvm-lb-resize-v {
  display: none;
}
.xvm-sidebar-host {
  top: 0px !important;
  bottom: auto !important;
}
.xvm-lb.xvm-lb-dragging {
  box-shadow: 0 14px 32px var(--x-bg-alpha-70, rgba(0, 0, 0, 0.7));
  opacity: 0.96;
  z-index: 50;
}
.xvm-lb.xvm-lb-resizing {
  box-shadow: 0 14px 32px var(--x-bg-alpha-70, rgba(0, 0, 0, 0.7));
}
.xvm-lb-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px 7px;
  border-bottom: 1px solid var(--x-border-normal, rgb(47, 51, 54));
  background: var(--x-bg-primary, #000000);
  cursor: grab;
  user-select: none;
}
.xvm-lb-head:active,
.xvm-lb.xvm-lb-dragging .xvm-lb-head { cursor: grabbing; }
.xvm-lb-grip {
  font-size: 11px;
  color: var(--x-fg-secondary, #71767b);
  letter-spacing: -1px;
}
.xvm-lb-title {
  font-size: 15px;
  font-weight: 800;
  letter-spacing: -0.01em;
  color: var(--x-fg-primary, #e7e9ea);
}
.xvm-lb-count {
  font-size: 11px;
  font-weight: 700;
  color: var(--x-fg-secondary, #71767b);
  background: var(--x-bg-inputs, rgba(255, 255, 255, 0.08));
  padding: 1px 7px;
  border-radius: 999px;
  font-variant-numeric: tabular-nums;
  margin-right: auto;
}
.xvm-lb-dock-btn,
.xvm-lb-settings-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: none;
  border-radius: 9999px;
  background: transparent;
  color: var(--x-fg-secondary, #71767b);
  cursor: pointer;
  font-size: 14px;
  line-height: 1;
  transition: background 0.15s, color 0.15s;
}
.xvm-lb-dock-btn:hover,
.xvm-lb-settings-btn:hover {
  background: var(--x-btn-ghost-hover, rgba(255, 255, 255, 0.08));
  color: var(--x-fg-primary, #e7e9ea);
}
.xvm-lb-dock-btn[hidden] { display: none; }
.xvm-lb-back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: none;
  border-radius: 9999px;
  background: transparent;
  color: var(--x-fg-brand, #1d9bf0);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.xvm-lb-back:hover {
  background: var(--x-brand-subtle, rgba(29, 155, 240, 0.14));
  color: var(--x-fg-brand, #1d9bf0);
}
.xvm-lb-back[hidden] { display: none; }
.xvm-lb-resize {
  position: absolute;
  top: 0;
  right: 0;
  width: 10px;
  height: 100%;
  cursor: ew-resize;
}
.xvm-lb-resize::before {
  content: "";
  position: absolute;
  top: 50%;
  right: 3px;
  width: 3px;
  height: 28px;
  border-radius: 999px;
  background: var(--x-fg-alpha-15, rgba(255, 255, 255, 0.15));
  transform: translateY(-50%);
  transition: background 0.15s;
}
.xvm-lb:hover .xvm-lb-resize::before,
.xvm-lb.xvm-lb-resizing .xvm-lb-resize::before {
  background: var(--x-fg-alpha-40, rgba(255, 255, 255, 0.4));
}
.xvm-lb-resize-v {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 10px;
  cursor: ns-resize;
}
.xvm-lb-resize-v::before {
  content: "";
  position: absolute;
  left: 50%;
  bottom: 3px;
  width: 28px;
  height: 3px;
  border-radius: 999px;
  background: var(--x-fg-alpha-15, rgba(255, 255, 255, 0.15));
  transform: translateX(-50%);
  transition: background 0.15s;
}
.xvm-lb:hover .xvm-lb-resize-v::before,
.xvm-lb.xvm-lb-resizing .xvm-lb-resize-v::before {
  background: var(--x-fg-alpha-40, rgba(255, 255, 255, 0.4));
}
.xvm-settings {
  display: none;
  padding: 10px 14px 12px;
  border-bottom: 1px solid var(--x-border-normal, rgb(47, 51, 54));
  background: var(--x-bg-secondary, #141414);
}
.xvm-settings.xvm-settings-open { display: grid; gap: 8px; }
.xvm-setting-row {
  display: grid;
  grid-template-columns: 92px 1fr;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--x-fg-secondary, #71767b);
}
.xvm-setting-row input {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  border: 1px solid var(--x-border-normal, rgb(47, 51, 54));
  border-radius: 8px;
  padding: 5px 8px;
  background: var(--x-bg-inputs, rgba(255, 255, 255, 0.08));
  color: var(--x-fg-primary, #e7e9ea);
  font: 12px/1.3 var(--x-font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
}
.xvm-setting-select {
  position: relative;
  width: 100%;
  min-width: 0;
}
.xvm-setting-select-trigger {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  border: 1px solid var(--x-border-normal, rgb(47, 51, 54));
  border-radius: 8px;
  padding: 5px 8px;
  background: var(--x-bg-inputs, rgba(255, 255, 255, 0.08));
  color: var(--x-fg-primary, #e7e9ea);
  font: 12px/1.3 var(--x-font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
  text-align: left;
  cursor: pointer;
}
.xvm-setting-select-trigger:focus-visible {
  outline: 2px solid var(--x-fg-brand, #1d9bf0);
  outline-offset: 1px;
}
.xvm-setting-select-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.xvm-setting-select-chev {
  color: var(--x-fg-secondary, #71767b);
  transition: transform 0.12s;
}
.xvm-setting-select[data-open="1"] .xvm-setting-select-chev { transform: rotate(180deg); }
.xvm-setting-select-menu {
  position: absolute;
  z-index: 30;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  display: none;
  padding: 4px;
  border: 1px solid var(--x-border-elevated, rgb(47, 51, 54));
  border-radius: 10px;
  background: var(--x-bg-modal, #141414);
  box-shadow: 0 10px 22px var(--x-bg-alpha-60, rgba(0, 0, 0, 0.6));
}
.xvm-setting-select[data-open="1"] .xvm-setting-select-menu { display: block; }
.xvm-setting-select-choice {
  width: 100%;
  border: 0;
  border-radius: 6px;
  padding: 6px 8px;
  background: transparent;
  color: var(--x-fg-primary, #e7e9ea);
  font: 12px/1.3 var(--x-font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
  text-align: left;
  cursor: pointer;
}
.xvm-setting-select-choice:hover,
.xvm-setting-select-choice:focus-visible {
  outline: none;
  background: var(--x-fg-alpha-08, rgba(255, 255, 255, 0.08));
}
.xvm-setting-select-choice[aria-selected="true"] {
  background: var(--x-fg-brand, #1d9bf0);
  color: var(--x-fg-on-brand, #ffffff);
  font-weight: 600;
}
.xvm-setting-row input[type="checkbox"] {
  width: auto;
  min-width: 0;
  justify-self: start;
  accent-color: var(--x-fg-brand, #1d9bf0);
}
.xvm-setting-columns {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px 8px;
}
.xvm-setting-col {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  font-size: 12px;
  color: var(--x-fg-primary, #e7e9ea);
}
.xvm-setting-col input {
  width: auto;
  min-width: 0;
  margin: 0;
  accent-color: var(--x-fg-brand, #1d9bf0);
}
.xvm-settings-actions {
  display: flex;
  justify-content: flex-end;
}
.xvm-settings-save {
  border: none;
  border-radius: 9999px;
  padding: 6px 14px;
  background: var(--x-fg-brand, #1d9bf0);
  color: var(--x-fg-on-brand, #ffffff);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.xvm-lb-list {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: none;
  overflow-y: auto;
}
.xvm-lb-list::-webkit-scrollbar { width: 5px; }
.xvm-lb-list::-webkit-scrollbar-thumb {
  background: var(--x-fg-alpha-20, rgba(255, 255, 255, 0.2));
  border-radius: 999px;
}
.xvm-lb-item {
  display: grid;
  gap: 2px;
  padding: 6px 14px;
  border-bottom: 1px solid var(--x-fg-alpha-08, rgba(255, 255, 255, 0.08));
  cursor: pointer;
  user-select: none;
  transition: background 0.15s;
}
.xvm-lb-item:last-child { border-bottom: none; }
.xvm-lb-item:hover { background: var(--x-fg-alpha-05, rgba(255, 255, 255, 0.045)); }
.xvm-lb-item-selected {
  background: var(--x-brand-subtle, rgba(29, 155, 240, 0.14));
  box-shadow: inset 3px 0 0 var(--x-fg-brand, #1d9bf0);
}
.xvm-lb-item-selected:hover { background: var(--x-brand-subtle, rgba(29, 155, 240, 0.2)); }
.xvm-lb-top {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.xvm-lb-rank {
  flex: 0 0 16px;
  text-align: left;
  color: var(--x-fg-secondary, #71767b);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 700;
}
.xvm-lb-handle {
  min-width: 0;
  max-width: 136px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--x-fg-primary, #e7e9ea);
  font-size: 12.5px;
  font-weight: 700;
}
.xvm-lb-age {
  flex-shrink: 0;
  font-size: 11.5px;
  color: var(--x-fg-secondary, #71767b);
  white-space: nowrap;
}
.xvm-lb-metrics {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.xvm-lb-views {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--x-fg-secondary, #71767b);
}
.xvm-lb-vel-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 8px 1px 6px;
  border-radius: 999px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 700;
  line-height: 18px;
}
.xvm-lb-vel-emoji {
  font-size: 11px;
  line-height: 1;
}
.xvm-lb-green .xvm-lb-vel-chip {
  color: var(--x-fg-success, #00ba7c);
  background: rgba(0, 186, 124, 0.16);
}
.xvm-lb-orange .xvm-lb-vel-chip {
  color: var(--x-orange-400, #ff7a00);
  background: rgba(255, 122, 0, 0.16);
}
.xvm-lb-red .xvm-lb-vel-chip {
  color: var(--x-fg-destructive, #f4212e);
  background: rgba(244, 33, 46, 0.16);
}
.xvm-lb-snippet {
  font-size: 12.5px;
  line-height: 1.35;
  color: var(--x-fg-alpha-90, #e7e9ea);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.xvm-lb-snippet-indent {
  padding-left: 22px;
}
.xvm-article-linked {
  outline: 2px solid var(--x-fg-brand, #1d9bf0) !important;
  outline-offset: -2px;
  border-radius: 12px;
  transition: outline-color 0.18s;
}
.xvm-lb-link-path {
  stroke: var(--x-fg-brand, #1d9bf0);
  stroke-width: 2;
  stroke-linecap: round;
  filter: drop-shadow(0 2px 4px rgba(29, 155, 240, 0.35));
}
.xvm-lb-link-dot {
  fill: var(--x-bg-primary, #000000);
  stroke: var(--x-fg-brand, #1d9bf0);
  stroke-width: 2;
  filter: drop-shadow(0 1px 3px rgba(29, 155, 240, 0.4));
}
.xvm-lb-link-start { animation: xvm-lb-pulse 1.8s ease-in-out infinite; }
@keyframes xvm-lb-pulse {
  0%, 100% { r: 5; }
  50% { r: 7; }
}
.xvm-tooltip {
  position: fixed;
  z-index: 2147483647;
  display: none;
  max-width: 260px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--x-bg-modal, #141414);
  color: var(--x-fg-primary, #e7e9ea);
  border: 1px solid var(--x-border-elevated, rgb(47, 51, 54));
  font: 12px/1.45 var(--x-font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
  white-space: pre-line;
  box-shadow: 0 10px 24px var(--x-bg-alpha-60, rgba(0, 0, 0, 0.55));
  pointer-events: auto;
}`;
    (document.head || document.documentElement).appendChild(style);
  }

  function installPageHook() {
    const pageWindow = getPageWindow();
    if (!pageWindow) return;

    try {
      if (pageWindow.__xvmTampermonkeyPageHook) return;
      pageWindow.__xvmTampermonkeyPageHook = true;
    } catch (_) {}

    function extractUrl(input) {
      try {
        if (typeof input === 'string') return input;
        if (input && typeof input === 'object') {
          if (typeof input.url === 'string') return input.url;
          if (typeof input.href === 'string') return input.href;
        }
      }
      catch (_) {}
      return '';
    }

    const originalFetch = pageWindow.fetch;
    if (typeof originalFetch === 'function' && !originalFetch.__xvmTmWrapped) {
      const wrappedFetch = exportToPage(function (...args) {
        const url = extractUrl(args[0]);
        const responsePromise = originalFetch.apply(this, args);

        if (url && GRAPHQL_RE.test(url)) {
          Promise.resolve(responsePromise).then((response) => {
            try {
              response.clone().text()
                .then((text) => captureGraphqlText(url, text, 'fetch'))
                .catch(() => {});
            } catch (_) {}
          }).catch(() => {});
        }

        return responsePromise;
      });
      try { wrappedFetch.__xvmTmWrapped = true; } catch (_) {}
      pageWindow.fetch = wrappedFetch;
    }

    const xhrProto = pageWindow.XMLHttpRequest?.prototype;
    if (xhrProto && !xhrProto.__xvmTmPatched) {
      try { xhrProto.__xvmTmPatched = true; } catch (_) {}
      const xhrOpen = xhrProto.open;
      xhrProto.open = exportToPage(function (method, url, ...rest) {
        const urlStr = extractUrl(url);
        if (urlStr && GRAPHQL_RE.test(urlStr)) {
          try {
            this.addEventListener('load', exportToPage(function () {
              try {
                captureGraphqlText(urlStr, this.responseText, 'xhr');
              } catch (_) {}
            }));
          } catch (_) {}
        }
        return xhrOpen.call(this, method, url, ...rest);
      });
    }

    const ssrMaxJsonParseBytes = 6 * 1024 * 1024;
    const ssrMaxScriptBytes = 8 * 1024 * 1024;
    const ssrMaxPayloadsPerScript = 20;
    const ssrMaxScripts = 120;
    const ssrResultOkRe = /kind:"Result\.Ok",value:"((?:\\.|[^"\\])*)"/g;
    const seenSigs = new Set();
    let inInternalParse = false;

    const isRelevantTweetJsonText = (text) => typeof text === 'string' && (
      text.includes('"created_at_ms"')
      || text.includes('"ViewCountInfo"')
      || text.includes('"ext_views"')
      || text.includes('"view_count"')
      || (text.includes('"views"') && text.includes('"rest_id"'))
      || (text.includes('"tweet_results"') && text.includes('"views"'))
    );

    const rememberSig = (text) => {
      const sig = `${text.length}:${text.slice(0, 64)}:${text.slice(-64)}`;
      if (seenSigs.has(sig)) return false;
      seenSigs.add(sig);
      if (seenSigs.size > 160) {
        let drop = seenSigs.size - 100;
        for (const k of seenSigs) {
          if (drop-- <= 0) break;
          seenSigs.delete(k);
        }
      }
      return true;
    };

    try {
      const pageJson = pageWindow.JSON;
      if (pageJson && typeof pageJson.parse === 'function' && !pageJson.parse.__xvmTmWrapped) {
        const origJsonParse = pageJson.parse;
        const wrappedJsonParse = exportToPage(function (text, reviver) {
          const result = origJsonParse.call(this, text, reviver);
          if (
            !inInternalParse
            && reviver === undefined
            && typeof text === 'string'
            && text.length >= 256
            && text.length <= ssrMaxJsonParseBytes
            && result
            && typeof result === 'object'
            && isRelevantTweetJsonText(text)
            && rememberSig(text)
          ) {
            setTimeout(() => {
              try {
                const found = scanForTweets(result);
                if (found) {
                  debugState.capturedGraphql += 1;
                  debugState.extractedTweets += found;
                  debugState.lastCapturedAt = Date.now();
                  scheduleRender();
                }
              } catch (_) {}
            }, 0);
          }
          return result;
        });
        try { wrappedJsonParse.__xvmTmWrapped = true; } catch (_) {}
        pageJson.parse = wrappedJsonParse;
      }
    } catch (_) {}

    (function initXWebSsrScriptHarvester() {
      if (typeof document === 'undefined') return;
      const seenScripts = new WeakMap();
      let scriptsScanned = 0;
      let ssrObserver = null;
      let followupTimer = null;

      const isInlineScript = (node) => Boolean(
        node
        && typeof node === 'object'
        && String(node.nodeName || node.tagName || '').toUpperCase() === 'SCRIPT'
        && !node.hasAttribute?.('src'),
      );

      const scanScript = (script) => {
        if (!isInlineScript(script)) return;
        let cursor = seenScripts.get(script);
        if (!cursor) {
          if (scriptsScanned >= ssrMaxScripts) return;
          scriptsScanned += 1;
          cursor = { length: 0, lastIndex: 0, payloads: 0 };
          seenScripts.set(script, cursor);
        }
        const text = script.textContent || '';
        if (text.length <= cursor.length || text.length > ssrMaxScriptBytes) return;
        cursor.length = text.length;
        if (text.indexOf('Result.Ok', cursor.lastIndex) === -1) return;
        const re = new RegExp(ssrResultOkRe.source, 'g');
        re.lastIndex = cursor.lastIndex;
        let match;
        let added = 0;
        inInternalParse = true;
        try {
          while (cursor.payloads < ssrMaxPayloadsPerScript && (match = re.exec(text)) !== null) {
            cursor.lastIndex = re.lastIndex;
            try {
              const decoded = JSON.parse(`"${match[1]}"`);
              if (typeof decoded === 'string' && decoded.includes('{') && rememberSig(decoded)) {
                const body = JSON.parse(decoded);
                if (body && typeof body === 'object') {
                  cursor.payloads += 1;
                  added += scanForTweets(body);
                }
              }
            } catch (_) {}
          }
        } finally {
          inInternalParse = false;
        }
        if (added) {
          debugState.capturedGraphql += 1;
          debugState.extractedTweets += added;
          debugState.lastCapturedAt = Date.now();
          scheduleRender();
        }
      };

      const scanExistingScripts = () => {
        try {
          for (const script of document.querySelectorAll('script:not([src])')) {
            scanScript(script);
          }
        } catch (_) {}
      };

      try {
        if (typeof MutationObserver === 'function') {
          ssrObserver = new MutationObserver((records) => {
            for (const rec of records) {
              if (rec.target && isInlineScript(rec.target)) scanScript(rec.target);
              for (const node of rec.addedNodes || []) {
                if (isInlineScript(node)) scanScript(node);
                else if (node?.querySelectorAll) {
                  for (const nested of node.querySelectorAll('script:not([src])')) scanScript(nested);
                }
              }
            }
          });
          ssrObserver.observe(document.documentElement || document, { childList: true, subtree: true });
        }
      } catch (_) {}

      scanExistingScripts();
      const finishHarvest = () => {
        scanExistingScripts();
        if (followupTimer) clearTimeout(followupTimer);
        followupTimer = setTimeout(() => {
          scanExistingScripts();
          if (ssrObserver) {
            try { ssrObserver.disconnect(); } catch (_) {}
            ssrObserver = null;
          }
        }, 1500);
      };
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', finishHarvest, { once: true });
      } else {
        finishHarvest();
      }
    })();

    debugState.hookInstalled = true;
    console.debug('[XVM-TM] page GraphQL hook installed');
  }

  function injectPageHook() {
    try {
      installPageHook();
    } catch (err) {
      debugState.lastHookError = err?.message || String(err);
      console.debug('[XVM-TM] page GraphQL hook install failed', err);
    }
  }

  function promotedTweetIdFrom(obj) {
    if (!obj || typeof obj !== 'object') return null;
    const itemContent = obj.content?.itemContent || obj.content?.content || obj.itemContent || obj;
    const promoted = /^promoted-/i.test(String(obj.entryId || ''))
      || /^promoted-/i.test(String(obj.entry_id || ''))
      || String(obj.entryId || obj.entry_id || '').includes('promoted-tweet')
      || !!itemContent.promotedMetadata
      || !!itemContent.promoted_metadata;
    if (!promoted) return null;
    const result = itemContent.tweet_results?.result
      || itemContent.tweetResult?.result
      || itemContent.tweetResults?.result;
    const tweet = result?.tweet || result;
    return String(tweet?.rest_id || tweet?.legacy?.id_str || '');
  }

  function snowflakeToIso(id) {
    if (!/^\d{15,20}$/.test(String(id || ''))) return '';
    try {
      const ms = Number((BigInt(id) >> 22n) + 1288834974657n);
      if (!Number.isFinite(ms) || ms < 1288834974657 || ms > Date.now() + 86400000) return '';
      return new Date(ms).toISOString();
    } catch (_) {
      return '';
    }
  }

  function scanForTweets(obj) {
    if (!obj || typeof obj !== 'object') return 0;
    const promotedId = promotedTweetIdFrom(obj);
    if (promotedId !== null) {
      if (promotedId) {
        promotedTweetIds.add(promotedId);
        tweetDataStore.delete(promotedId);
      }
      return 0;
    }

    let found = 0;
    const result = obj.tweet_results?.result
      || obj.tweetResult?.result
      || obj.tweetResults?.result
      || obj.quoted_status_result?.result
      || obj.quoted_tweet_results?.result
      || obj.retweeted_status_results?.result
      || (obj.__typename === 'Tweet' ? obj : null);
    if (result) {
      const data = extractTweetData(result);
      if (data && !promotedTweetIds.has(data.id)) {
        tweetDataStore.set(data.id, data);
        found += 1;
      }
    }
    if (Array.isArray(obj)) {
      for (const item of obj) found += scanForTweets(item);
    } else {
      for (const key of Object.keys(obj)) {
        const val = obj[key];
        if (val && typeof val === 'object') found += scanForTweets(val);
      }
    }
    return found;
  }

  function extractTweetData(result) {
    const tweet = result?.tweet || result;
    if (!tweet || typeof tweet !== 'object') return null;
    const legacy = tweet.legacy || {};
    const details = tweet.details || null;
    const counts = tweet.counts || null;
    if (!tweet.legacy && !details && !counts && !tweet.rest_id) return null;

    const rtResult = legacy.retweeted_status_result?.result || tweet.retweeted_status_results?.result;
    if (rtResult) return extractTweetData(rtResult);
    if (legacy.promotedMetadata || tweet.promotedMetadata || tweet.promoted_metadata) return null;

    const rawViews = tweet.views?.count
      ?? tweet.view_count?.count
      ?? tweet.view_counts?.count
      ?? tweet.ext_views?.count
      ?? tweet.views_info?.count
      ?? tweet.view_count_info?.count
      ?? counts?.views?.count
      ?? counts?.views
      ?? counts?.view_count?.count
      ?? counts?.view_count
      ?? details?.views?.count
      ?? details?.views
      ?? tweet.view_count
      ?? legacy.ext_views?.count
      ?? legacy.view_count
      ?? legacy.views_count;
    const viewCount = Number.parseInt(rawViews, 10);
    if (!viewCount) return null;
    if (tweet.views?.state && tweet.views.state !== 'EnabledWithCount' && tweet.views?.count === rawViews) return null;

    const id = String(legacy.id_str || tweet.rest_id || result?.rest_id || '');
    if (!id) return null;

    const rawCreatedAt = legacy.created_at ?? details?.created_at_ms ?? tweet.created_at;
    let createdAt = '';
    if (typeof rawCreatedAt === 'number' && Number.isFinite(rawCreatedAt) && rawCreatedAt > 0) {
      const ms = rawCreatedAt < 1e12 ? rawCreatedAt * 1000 : rawCreatedAt;
      createdAt = new Date(ms).toISOString();
    } else if (typeof rawCreatedAt === 'string' && /^\d{10,16}$/.test(rawCreatedAt)) {
      const num = Number(rawCreatedAt);
      const ms = num < 1e12 ? num * 1000 : num;
      createdAt = new Date(ms).toISOString();
    } else if (typeof rawCreatedAt === 'string') {
      createdAt = rawCreatedAt;
    }
    if (!createdAt) createdAt = snowflakeToIso(id);
    if (!createdAt) return null;

    const user = tweet.core?.user_results?.result || {};
    const userLegacy = user.legacy || {};
    const userCore = user.core || {};
    const noteText = tweet.note_tweet?.note_tweet_results?.result?.text;
    return {
      id,
      views: viewCount,
      likes: counts?.favorite_count ?? legacy.favorite_count ?? 0,
      retweets: counts?.retweet_count ?? legacy.retweet_count ?? 0,
      replies: counts?.reply_count ?? legacy.reply_count ?? 0,
      bookmarks: counts?.bookmark_count ?? legacy.bookmark_count ?? 0,
      createdAt,
      text: noteText || details?.full_text || legacy.full_text || '',
      authorName: userCore.name || userLegacy.name || '',
      authorScreenName: userCore.screen_name || userLegacy.screen_name || '',
    };
  }

  function formatVelocity(v) {
    if (v >= 1000000) return (v / 1000000).toFixed(1) + 'M';
    if (v >= 1000) return (v / 1000).toFixed(1) + 'k';
    return Math.round(v).toString();
  }

  function computeScore(data) {
    const created = new Date(data.createdAt).getTime();
    const hours = Math.max((Date.now() - created) / 3600000, 0.1);
    const velocity = data.views / hours;
    const engagements = data.likes + data.retweets + data.replies;
    const engagementRate = data.views > 0 ? engagements / data.views : 0;
    const rtRatio = data.likes > 0 ? data.retweets / data.likes : 0;
    const bmRatio = data.likes > 0 ? data.bookmarks / data.likes : 0;
    const score = Math.round(
      Math.min(velocity / 50000, 1) * 40
      + Math.min(engagementRate / 0.1, 1) * 25
      + Math.min(rtRatio / 0.5, 1) * 20
      + Math.min(bmRatio / 0.3, 1) * 15
    );
    return { velocity, score: Math.min(score, 100) };
  }

  let tooltipEl = null;
  function getTooltip() {
    if (!tooltipEl) {
      tooltipEl = document.createElement('div');
      tooltipEl.className = 'xvm-tooltip';
      tooltipEl.addEventListener('mouseleave', () => { tooltipEl.style.display = 'none'; });
      document.body.appendChild(tooltipEl);
    }
    return tooltipEl;
  }

  function queryTweetArticles() {
    return Array.from(document.querySelectorAll('article[data-testid="tweet"], article'))
      .filter((article) => article.getAttribute?.('data-testid') === 'tweet'
        || Boolean(article.querySelector?.('a[href*="/status/"], [data-engagement-action], .x-middot-group')));
  }

  function isOwnTweetNode(article, node) {
    if (!node) return false;
    if (node.closest && node.closest('article[data-testid="tweet"], article') !== article) return false;
    const embeddedEl = node.closest?.('div[role="link"], [data-testid="simpleTweet"]');
    if (embeddedEl && embeddedEl !== article && (!article.contains || article.contains(embeddedEl))) return false;
    return true;
  }

  function getTweetIdFromArticle(article) {
    const BODY_SEL = '[data-testid="tweetText"], div[dir="auto"][lang], [data-testid="twitterArticleRichTextView"], [data-testid="longformRichTextComponent"], [data-testid="card.wrapper"]';
    const isInTweetBody = (node) => {
      const bodyEl = node?.closest?.(BODY_SEL);
      return Boolean(bodyEl && bodyEl !== article && (!article.contains || article.contains(bodyEl)));
    };
    const ownNodes = (selector) => Array.from(article.querySelectorAll(selector)).filter((node) => isOwnTweetNode(article, node));
    const idFromLink = (link) => link?.getAttribute?.('href')?.match(/\/status\/(\d+)(?:[/?#]|$)/)?.[1] || null;

    const analyticsLink = ownNodes('a[href*="/status/"][href*="/analytics"]').find((link) => !isInTweetBody(link));
    const analyticsId = idFromLink(analyticsLink);
    if (analyticsId) return analyticsId;

    const headerLink = ownNodes('[data-testid="User-Name"] a[href*="/status/"], .x-middot-group a[href*="/status/"]')[0];
    const headerId = idFromLink(headerLink);
    if (headerId) return headerId;

    for (const timeEl of ownNodes('time')) {
      const timeLink = timeEl.closest?.('a[href*="/status/"]');
      if (timeLink && isOwnTweetNode(article, timeLink) && !isInTweetBody(timeLink)) {
        const timeId = idFromLink(timeLink);
        if (timeId) return timeId;
      }
    }

    const ownStatusLinks = ownNodes('a[href*="/status/"]').filter((link) => !isInTweetBody(link));
    const pageStatusId = (location?.pathname || '').match(/\/(?:status|article)\/(\d+)/)?.[1] || '';
    if (pageStatusId) {
      const pageMatch = ownStatusLinks.find((link) => idFromLink(link) === pageStatusId);
      if (pageMatch) return pageStatusId;
    }
    const exactPermalink = ownStatusLinks.find((link) => /\/status\/\d+(?:[?#]|$)/.test(link.getAttribute?.('href') || ''));
    const exactId = idFromLink(exactPermalink);
    if (exactId) return exactId;

    return idFromLink(ownStatusLinks[0]);
  }

  function getTweetDataForArticle(article, tweetId) {
    const cached = tweetDataStore.get(tweetId);
    if (cached) return cached;

    const own = (selector) => Array.from(article.querySelectorAll(selector)).find((node) => isOwnTweetNode(article, node));
    const readCount = (element) => {
      const match = String(element?.getAttribute?.('aria-label') || '').match(/\d[\d.,\s\u00a0\u202f]*/);
      return match ? Number.parseInt(match[0].replace(/\D/g, ''), 10) || 0 : 0;
    };
    const parseCompactCount = (raw) => {
      const text = String(raw || '').trim();
      const m = text.match(/(\d+(?:[.,]\d+)?)\s*([kKmMbB万億亿千])?/);
      if (!m) return 0;
      const unit = (m[2] || '').toLowerCase();
      if (!unit) return Number.parseInt(m[1].replace(/[.,]/g, ''), 10) || 0;
      const num = Number.parseFloat(m[1].replace(',', '.'));
      if (!Number.isFinite(num)) return 0;
      const mult = unit === 'k' || unit === '千' ? 1e3
        : unit === '万' ? 1e4
        : unit === 'm' ? 1e6
        : unit === '亿' || unit === '億' ? 1e8
        : unit === 'b' ? 1e9
        : 1;
      return Math.round(num * mult);
    };

    const timeNodes = Array.from(article.querySelectorAll('time[datetime]')).filter((node) => isOwnTweetNode(article, node));
    const matchingTime = timeNodes.find((node) => {
      const href = node.closest?.('a[href*="/status/"]')?.getAttribute?.('href') || '';
      const linkId = href.match(/\/status\/(\d+)(?:[/?#]|$)/)?.[1];
      return !linkId || linkId === tweetId;
    });
    const createdAt = matchingTime?.getAttribute?.('datetime') || snowflakeToIso(tweetId);
    if (!createdAt) return null;

    const analytics = own(`a[href*="/status/${tweetId}/analytics"]`) || own('a[href*="/analytics"]');
    const group = own('[role="group"]')
      || Array.from(article.querySelectorAll('[aria-label]')).find((node) => isOwnTweetNode(article, node) && /(?:次观看|次查看|次瀏覽|views?|件の表示|조회)/i.test(node.getAttribute('aria-label') || ''));
    const groupLabel = String(group?.getAttribute?.('aria-label') || '');
    const viewsLabelMatch = groupLabel.match(/(\d[\d.,\s\u00a0\u202f]*)\s*(?:次观看|次查看|次瀏覽|views?|件の表示|조회)/i);
    const views = readCount(analytics)
      || (viewsLabelMatch ? Number.parseInt(viewsLabelMatch[1].replace(/\D/g, ''), 10) || 0 : 0)
      || parseCompactCount(analytics?.textContent);
    if (!views) return null;

    const likesMatch = groupLabel.match(/(\d[\d.,\s\u00a0\u202f]*)\s*(?:likes?|点赞|喜歡|いいね)/i);
    const repostsMatch = groupLabel.match(/(\d[\d.,\s\u00a0\u202f]*)\s*(?:reposts?|retweets?|转发|轉發|リポスト)/i);
    const repliesMatch = groupLabel.match(/(\d[\d.,\s\u00a0\u202f]*)\s*(?:replies?|reply|回复|回覆|返信)/i);
    const bookmarksMatch = groupLabel.match(/(\d[\d.,\s\u00a0\u202f]*)\s*(?:书签|書籤|次?收藏|bookmarks?|ブックマーク|북마크)/i);
    const parseMatch = (m) => (m ? Number.parseInt(m[1].replace(/\D/g, ''), 10) || 0 : 0);

    const statusLink = own(`a[href*="/status/${tweetId}"]`);
    const screenName = statusLink?.getAttribute?.('href')?.match(/(?:^|\/\/[^/]+)\/([^/]+)\/status\//)?.[1] || '';
    const textEl = own('[data-testid="tweetText"]') || own('div[dir="auto"][lang]');
    const { displayName } = getAuthorInfo(article);

    return {
      id: tweetId,
      views,
      likes: readCount(own('button[data-testid="like"], button[data-testid="unlike"], [data-engagement-action="like"] button')) || parseMatch(likesMatch),
      retweets: readCount(own('button[data-testid="retweet"], [data-engagement-action="retweet"] button')) || parseMatch(repostsMatch),
      replies: readCount(own('button[data-testid="reply"], [data-engagement-action="reply"] button')) || parseMatch(repliesMatch),
      bookmarks: parseMatch(bookmarksMatch),
      createdAt,
      text: (textEl?.textContent || '').trim(),
      authorName: displayName || '',
      authorScreenName: screenName,
    };
  }

  function getAuthorInfo(article) {
    const nameBlock = article.querySelector('[data-testid="User-Name"]')
      || article.querySelector('.x-middot-group')
      || article.querySelector('[data-anchor-to-hovered-child]');
    let displayName = '';
    let handle = '';
    if (nameBlock) {
      const spans = nameBlock.querySelectorAll('span, a');
      for (const span of spans) {
        const text = (span.textContent || '').trim();
        if (!handle && /^@[A-Za-z0-9_]+$/.test(text)) handle = text;
        else if (!displayName && text && !text.startsWith('@') && text !== '·' && text.length <= 60) displayName = text;
        if (displayName && handle) break;
      }
    }
    return { displayName, handle };
  }

  let leaderboardEl = null;
  let selectedLeaderboardId = '';
  let leaderboardHtml = '';
  let leaderboardDragInstalled = false;
  let leaderboardResizeInstalled = false;
  let leaderboardResizeHeightInstalled = false;
  let savedScrollY = null;
  let linkState = null;
  let linkUpdateRaf = 0;
  let linkFollowRaf = 0;
  let leaderboardListClickInstalled = false;
  let lbScrollTick = false;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[c]));
  }

  function formatViews(n) {
    if (!Number.isFinite(n) || n <= 0) return '0';
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'k';
    return String(n);
  }

  function decodeBasicEntities(str) {
    return String(str || '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  }

  function formatRelativeAge(createdAt) {
    const ms = new Date(createdAt).getTime();
    if (!Number.isFinite(ms)) return '';
    const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diffSec < 60) return `${Math.max(1, diffSec)}s`;
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return `${mins}m`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h`;
    const days = Math.floor(hours / 24);
    return `${days}d`;
  }

  function formatPostedDate(date, fallback) {
    if (Number.isNaN(date.getTime())) return fallback || '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}:${pad(date.getMonth() + 1)}:${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  function tierForVelocity(velocity) {
    if (velocity >= velocityThresholds.viral) return 'red';
    if (velocity >= velocityThresholds.trending) return 'orange';
    return 'green';
  }

  function iconForTier(tier) {
    if (tier === 'red') return '🔥';
    if (tier === 'orange') return '🚀';
    return '🌱';
  }

  function ensureLeaderboard() {
    if (leaderboardEl) return leaderboardEl;
    leaderboardEl = document.createElement('div');
    leaderboardEl.className = 'xvm-lb';
    leaderboardEl.innerHTML = `
      <div class="xvm-lb-head" title="${escapeHtml(t('contentLeaderboardDragToMove'))}">
        <span class="xvm-lb-grip">⋮⋮</span>
        <span class="xvm-lb-title">🔥 ${escapeHtml(t('contentLeaderboardTitle'))}</span>
        <span class="xvm-lb-count">0</span>
        <button class="xvm-lb-dock-btn" type="button" title="吸附到 Search 下方" aria-label="Dock under Search" hidden>⌖</button>
        <button class="xvm-lb-settings-btn" type="button" title="${escapeHtml(t('contentLeaderboardSettings'))}" aria-label="${escapeHtml(t('contentLeaderboardSettings'))}">⚙</button>
        <button class="xvm-lb-back" type="button" title="${escapeHtml(t('contentLeaderboardBackToPrevious'))}" aria-label="${escapeHtml(t('contentLeaderboardBackToPrevious'))}" hidden>
          <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 16 L12.5 16 Q16 16 16 12.5 L16 8.5 Q16 5 12.5 5 L5 5"></path>
            <path d="M8 2 L5 5 L8 8"></path>
          </svg>
        </button>
      </div>
      <div class="xvm-settings">
        <label class="xvm-setting-row">
          <span>${escapeHtml(t('settingLeaderboardEnabled'))}</span>
          <input class="xvm-setting-enabled" type="checkbox">
        </label>
        <label class="xvm-setting-row">
          <span>${escapeHtml(t('settingBadgeStyle'))}</span>
          <div class="xvm-setting-select" data-open="0">
            <input class="xvm-setting-badge-style" type="hidden">
            <button class="xvm-setting-select-trigger" type="button" aria-haspopup="listbox" aria-expanded="false">
              <span class="xvm-setting-select-label"></span>
              <span class="xvm-setting-select-chev" aria-hidden="true">⌄</span>
            </button>
            <div class="xvm-setting-select-menu" role="listbox">
              <button class="xvm-setting-select-choice" type="button" role="option" data-value="pill-solid">${escapeHtml(t('settingBadgePillSolid'))}</button>
              <button class="xvm-setting-select-choice" type="button" role="option" data-value="inline-classic">${escapeHtml(t('settingBadgeInlineClassic'))}</button>
            </div>
          </div>
        </label>
        <label class="xvm-setting-row">
          <span>${escapeHtml(t('settingTrending'))}</span>
          <input class="xvm-setting-trending" type="number" min="1" step="1">
        </label>
        <label class="xvm-setting-row">
          <span>${escapeHtml(t('settingViral'))}</span>
          <input class="xvm-setting-viral" type="number" min="2" step="1">
        </label>
        <label class="xvm-setting-row">
          <span>${escapeHtml(t('settingRows'))}</span>
          <input class="xvm-setting-count" type="number" min="1" max="50" step="1">
        </label>
        <div class="xvm-setting-row">
          <span>${escapeHtml(t('settingColumns'))}</span>
          <div class="xvm-setting-columns"></div>
        </div>
        <div class="xvm-settings-actions">
          <button class="xvm-settings-save" type="button">${escapeHtml(t('settingSave'))}</button>
        </div>
      </div>
      <ul class="xvm-lb-list"></ul>
      <div class="xvm-lb-resize" aria-hidden="true"></div>
      <div class="xvm-lb-resize-v" aria-hidden="true"></div>
    `;
    document.body.appendChild(leaderboardEl);
    applyLeaderboardWidth();
    applyLeaderboardHeight();
    applyLeaderboardPosition();
    installLeaderboardDrag();
    installLeaderboardDockButton();
    installLeaderboardResize();
    installLeaderboardResizeHeight();
    installLeaderboardBackButton();
    installSettingsPanel();
    return leaderboardEl;
  }

  function syncSettingsForm() {
    if (!leaderboardEl) return;
    const enabled = leaderboardEl.querySelector('.xvm-setting-enabled');
    const badgeStyle = leaderboardEl.querySelector('.xvm-setting-badge-style');
    const trending = leaderboardEl.querySelector('.xvm-setting-trending');
    const viral = leaderboardEl.querySelector('.xvm-setting-viral');
    const count = leaderboardEl.querySelector('.xvm-setting-count');
    if (enabled) enabled.checked = settings.leaderboardEnabled !== false;
    if (badgeStyle) badgeStyle.value = settings.badgeStyle;
    setSettingsBadgeStyleValue(settings.badgeStyle);
    if (trending) trending.value = String(settings.trending);
    if (viral) viral.value = String(settings.viral);
    if (count) count.value = String(settings.leaderboardCount);
    renderColumnSettings();
  }

  function renderColumnSettings() {
    const root = leaderboardEl?.querySelector('.xvm-setting-columns');
    if (!root) return;
    root.innerHTML = settings.leaderboardColumns.map((column) => `
      <label class="xvm-setting-col">
        <input type="checkbox" data-column-id="${escapeHtml(column.id)}" ${column.visible ? 'checked' : ''}>
        <span>${escapeHtml(t(COLUMN_LABELS[column.id]) || column.id)}</span>
      </label>
    `).join('');
  }

  function installSettingsPanel() {
    const btn = leaderboardEl?.querySelector('.xvm-lb-settings-btn');
    const panel = leaderboardEl?.querySelector('.xvm-settings');
    const save = leaderboardEl?.querySelector('.xvm-settings-save');
    if (!btn || !panel || !save) return;
    installSettingsSelect();
    syncSettingsForm();
    btn.addEventListener('mousedown', (event) => event.stopPropagation());
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      panel.classList.toggle('xvm-settings-open');
      syncSettingsForm();
    });
    panel.addEventListener('mousedown', (event) => event.stopPropagation());
    panel.addEventListener('click', (event) => event.stopPropagation());
    save.addEventListener('click', (event) => {
      event.stopPropagation();
      const nextTrending = Number.parseInt(leaderboardEl.querySelector('.xvm-setting-trending')?.value, 10);
      const nextViral = Number.parseInt(leaderboardEl.querySelector('.xvm-setting-viral')?.value, 10);
      const nextCount = Number.parseInt(leaderboardEl.querySelector('.xvm-setting-count')?.value, 10);
      const nextStyle = leaderboardEl.querySelector('.xvm-setting-badge-style')?.value;
      const nextEnabled = leaderboardEl.querySelector('.xvm-setting-enabled')?.checked;
      const nextColumns = settings.leaderboardColumns.map((column) => {
        const checkbox = leaderboardEl.querySelector(`.xvm-setting-columns input[data-column-id="${column.id}"]`);
        return { id: column.id, visible: checkbox ? checkbox.checked : column.visible };
      });
      settings.trending = Number.isFinite(nextTrending) && nextTrending > 0 ? nextTrending : 1000;
      settings.viral = Number.isFinite(nextViral) && nextViral > settings.trending ? nextViral : Math.max(10000, settings.trending + 1);
      settings.leaderboardCount = Number.isFinite(nextCount) ? Math.max(1, Math.min(50, nextCount)) : 10;
      settings.leaderboardColumns = normalizeColumns(nextColumns);
      settings.badgeStyle = nextStyle === 'inline-classic' ? 'inline-classic' : 'pill-solid';
      settings.leaderboardEnabled = nextEnabled !== false;
      saveSettings();
      applySettings();
      syncSettingsForm();
      panel.classList.remove('xvm-settings-open');
    });
  }

  function setSettingsBadgeStyleValue(value) {
    const root = leaderboardEl?.querySelector('.xvm-setting-select');
    const input = root?.querySelector('.xvm-setting-badge-style');
    const label = root?.querySelector('.xvm-setting-select-label');
    const choices = root?.querySelectorAll('.xvm-setting-select-choice') || [];
    const next = value === 'inline-classic' ? 'inline-classic' : 'pill-solid';
    if (input) input.value = next;
    let text = '';
    choices.forEach((choice) => {
      const selected = choice.dataset.value === next;
      choice.setAttribute('aria-selected', selected ? 'true' : 'false');
      if (selected) text = choice.textContent || '';
    });
    if (label) label.textContent = text;
  }

  function closeSettingsSelect() {
    const root = leaderboardEl?.querySelector('.xvm-setting-select');
    const trigger = root?.querySelector('.xvm-setting-select-trigger');
    if (!root || !trigger) return;
    root.dataset.open = '0';
    trigger.setAttribute('aria-expanded', 'false');
  }

  function openSettingsSelect() {
    const root = leaderboardEl?.querySelector('.xvm-setting-select');
    const trigger = root?.querySelector('.xvm-setting-select-trigger');
    if (!root || !trigger) return;
    root.dataset.open = '1';
    trigger.setAttribute('aria-expanded', 'true');
  }

  function installSettingsSelect() {
    const root = leaderboardEl?.querySelector('.xvm-setting-select');
    const trigger = root?.querySelector('.xvm-setting-select-trigger');
    const choices = root?.querySelectorAll('.xvm-setting-select-choice') || [];
    if (!root || !trigger || root.dataset.wired === '1') return;
    root.dataset.wired = '1';
    trigger.addEventListener('click', () => {
      if (root.dataset.open === '1') closeSettingsSelect();
      else openSettingsSelect();
    });
    trigger.addEventListener('keydown', (event) => {
      if (!['Enter', ' ', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      openSettingsSelect();
      root.querySelector('.xvm-setting-select-choice[aria-selected="true"]')?.focus();
    });
    choices.forEach((choice) => {
      choice.addEventListener('click', () => {
        setSettingsBadgeStyleValue(choice.dataset.value);
        closeSettingsSelect();
        trigger.focus();
      });
      choice.addEventListener('keydown', (event) => {
        const list = [...choices];
        const index = list.indexOf(choice);
        if (event.key === 'Escape') {
          event.preventDefault();
          closeSettingsSelect();
          trigger.focus();
        } else if (event.key === 'ArrowDown') {
          event.preventDefault();
          list[Math.min(index + 1, list.length - 1)]?.focus();
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          list[Math.max(index - 1, 0)]?.focus();
        } else if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          choice.click();
        }
      });
    });
    document.addEventListener('click', (event) => {
      if (!root.contains(event.target)) closeSettingsSelect();
    });
  }

  function setBackButtonVisible(visible) {
    const btn = leaderboardEl?.querySelector('.xvm-lb-back');
    if (!btn) return;
    if (visible) btn.removeAttribute('hidden');
    else btn.setAttribute('hidden', '');
  }

  function installLeaderboardBackButton() {
    const btn = leaderboardEl?.querySelector('.xvm-lb-back');
    if (!btn) return;
    btn.addEventListener('mousedown', (event) => event.stopPropagation());
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      if (savedScrollY === null) return;
      const target = savedScrollY;
      clearLink();
      window.scrollTo({ top: target, behavior: 'smooth' });
      savedScrollY = null;
      setBackButtonVisible(false);
    });
  }

  function clampLeaderboardWidth(width) {
    const safeWidth = Number.isFinite(width) ? width : 280;
    const maxByViewport = Math.max(240, Math.min(640, window.innerWidth - 16));
    const left = settings.leaderboardPos?.left;
    const maxByPosition = Number.isFinite(left)
      ? Math.max(240, Math.min(maxByViewport, window.innerWidth - left - 8))
      : maxByViewport;
    return Math.max(240, Math.min(safeWidth, maxByPosition));
  }

  function applyLeaderboardWidth() {
    if (!leaderboardEl) return;
    settings.leaderboardWidth = clampLeaderboardWidth(settings.leaderboardWidth);
    leaderboardEl.style.width = `${settings.leaderboardWidth}px`;
  }

  function clampLeaderboardHeight(height) {
    const safeHeight = Number.isFinite(height) ? height : 300;
    const maxByViewport = Math.max(120, Math.min(800, window.innerHeight - 80));
    const top = settings.leaderboardPos?.top;
    const maxByPosition = Number.isFinite(top)
      ? Math.max(120, Math.min(maxByViewport, window.innerHeight - top - 16))
      : maxByViewport;
    return Math.max(120, Math.min(safeHeight, maxByPosition));
  }

  function applyLeaderboardHeight() {
    if (!leaderboardEl) return;
    const list = leaderboardEl.querySelector('.xvm-lb-list');
    if (list) list.style.maxHeight = `${Math.max(120, window.innerHeight - 96)}px`;
  }

  function findSidebarSearchAnchor() {
    const inputs = Array.from(document.querySelectorAll(
      'input[placeholder*="Search"], input[aria-label*="Search"], input[type="search"], [data-testid="SearchBox_Search_Input"]'
    ));
    for (const input of inputs) {
      const form = input.closest('form') || input.parentElement?.parentElement || input;
      const rect = form.getBoundingClientRect();
      if (rect.width < 200 || rect.height <= 0 || rect.left <= window.innerWidth * 0.45) continue;
      let stickySearch = form;
      while (stickySearch && stickySearch !== document.body) {
        if (getComputedStyle(stickySearch).position === 'sticky') break;
        stickySearch = stickySearch.parentElement;
      }
      if (!stickySearch || stickySearch === document.body) continue;
      const sidebarCol = stickySearch.parentElement;
      if (sidebarCol && sidebarCol !== document.body && getComputedStyle(sidebarCol).display.includes('flex')) {
        return { stickySearch, sidebarCol, rect };
      }
    }
    return null;
  }

  function clearSidebarHostClass() {
    document.querySelectorAll('.xvm-sidebar-host').forEach((el) => el.classList.remove('xvm-sidebar-host'));
  }

  function detachLeaderboardToBody() {
    if (!leaderboardEl) return;
    clearSidebarHostClass();
    leaderboardEl.classList.remove('xvm-lb-docked');
    if (leaderboardEl.parentElement !== document.body) {
      document.body.appendChild(leaderboardEl);
    }
  }

  function updateDockButtonVisibility() {
    const btn = leaderboardEl?.querySelector('.xvm-lb-dock-btn');
    if (!btn) return;
    if (settings.leaderboardDocked) btn.setAttribute('hidden', '');
    else btn.removeAttribute('hidden');
  }

  function installLeaderboardDockButton() {
    const btn = leaderboardEl?.querySelector('.xvm-lb-dock-btn');
    if (!btn) return;
    btn.addEventListener('mousedown', (event) => event.stopPropagation());
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      settings.leaderboardDocked = true;
      settings.leaderboardPos = null;
      saveSettings();
      applyLeaderboardPosition();
      updateLinkGeometry();
    });
  }

  function applyLeaderboardPosition() {
    if (!leaderboardEl) return;
    updateDockButtonVisibility();
    if (settings.leaderboardDocked) {
      const anchor = findSidebarSearchAnchor();
      if (anchor) {
        const { stickySearch, sidebarCol } = anchor;
        clearSidebarHostClass();
        sidebarCol.classList.add('xvm-sidebar-host');
        if (leaderboardEl.parentElement !== sidebarCol || leaderboardEl.previousElementSibling !== stickySearch) {
          sidebarCol.insertBefore(leaderboardEl, stickySearch.nextSibling);
        }
        leaderboardEl.classList.add('xvm-lb-docked');
        leaderboardEl.style.left = '';
        leaderboardEl.style.top = '';
        leaderboardEl.style.right = '';
        leaderboardEl.style.width = '';
        const list = leaderboardEl.querySelector('.xvm-lb-list');
        if (list) list.style.maxHeight = 'none';
        return;
      }
    }
    detachLeaderboardToBody();
    applyLeaderboardWidth();
    applyLeaderboardHeight();
    const pos = settings.leaderboardPos;
    if (pos && Number.isFinite(pos.left) && Number.isFinite(pos.top)) {
      const clamped = clampLeaderboardToViewport(pos.left, pos.top);
      settings.leaderboardPos = clamped;
      leaderboardEl.style.left = `${clamped.left}px`;
      leaderboardEl.style.top = `${clamped.top}px`;
      leaderboardEl.style.right = 'auto';
    } else {
      leaderboardEl.style.left = 'auto';
      leaderboardEl.style.right = '16px';
      leaderboardEl.style.top = '72px';
    }
  }

  function clampLeaderboardToViewport(left, top) {
    const rect = leaderboardEl.getBoundingClientRect();
    return {
      left: Math.max(8, Math.min(left, window.innerWidth - rect.width - 8)),
      top: Math.max(8, Math.min(top, window.innerHeight - rect.height - 8)),
    };
  }

  function installLeaderboardDrag() {
    if (!leaderboardEl || leaderboardDragInstalled) return;
    leaderboardDragInstalled = true;
    const head = leaderboardEl.querySelector('.xvm-lb-head');
    if (!head) return;
    let dragState = null;
    let dragRaf = 0;
    let pendingX = 0;
    let pendingY = 0;

    const flush = () => {
      dragRaf = 0;
      if (!dragState) return;
      settings.leaderboardDocked = false;
      updateDockButtonVisibility();
      const pos = clampLeaderboardToViewport(pendingX - dragState.offsetX, pendingY - dragState.offsetY);
      leaderboardEl.style.left = `${pos.left}px`;
      leaderboardEl.style.top = `${pos.top}px`;
      leaderboardEl.style.right = 'auto';
      settings.leaderboardPos = pos;
      updateLinkGeometry();
    };

    head.addEventListener('mousedown', (event) => {
      if (event.button !== 0) return;
      const rect = leaderboardEl.getBoundingClientRect();
      if (leaderboardEl.classList.contains('xvm-lb-docked')) {
        settings.leaderboardDocked = false;
        detachLeaderboardToBody();
        leaderboardEl.style.left = `${Math.round(rect.left)}px`;
        leaderboardEl.style.top = `${Math.round(rect.top)}px`;
        leaderboardEl.style.right = 'auto';
        leaderboardEl.style.width = `${Math.round(rect.width)}px`;
        settings.leaderboardWidth = clampLeaderboardWidth(Math.round(rect.width));
        updateDockButtonVisibility();
      }
      dragState = {
        offsetX: event.clientX - rect.left,
        offsetY: event.clientY - rect.top,
      };
      leaderboardEl.classList.add('xvm-lb-dragging');
      event.preventDefault();
    });
    window.addEventListener('mousemove', (event) => {
      if (!dragState) return;
      pendingX = event.clientX;
      pendingY = event.clientY;
      if (!dragRaf) dragRaf = requestAnimationFrame(flush);
    }, { passive: true });
    window.addEventListener('mouseup', () => {
      if (!dragState) return;
      dragState = null;
      leaderboardEl.classList.remove('xvm-lb-dragging');
      if (dragRaf) {
        cancelAnimationFrame(dragRaf);
        dragRaf = 0;
      }
      saveSettings();
      updateLinkGeometry();
    });
  }

  function installLeaderboardResize() {
    if (!leaderboardEl || leaderboardResizeInstalled) return;
    leaderboardResizeInstalled = true;
    const handle = leaderboardEl.querySelector('.xvm-lb-resize');
    if (!handle) return;
    let resizeState = null;
    let resizeRaf = 0;
    let pendingX = 0;

    const flush = () => {
      resizeRaf = 0;
      if (!resizeState) return;
      settings.leaderboardDocked = false;
      updateDockButtonVisibility();
      settings.leaderboardWidth = clampLeaderboardWidth(resizeState.startWidth + (pendingX - resizeState.startX));
      applyLeaderboardWidth();
      applyLeaderboardPosition();
      updateLinkGeometry();
    };

    handle.addEventListener('mousedown', (event) => {
      if (event.button !== 0) return;
      resizeState = {
        startWidth: leaderboardEl.getBoundingClientRect().width,
        startX: event.clientX,
      };
      leaderboardEl.classList.add('xvm-lb-resizing');
      event.stopPropagation();
      event.preventDefault();
    });
    window.addEventListener('mousemove', (event) => {
      if (!resizeState) return;
      pendingX = event.clientX;
      if (!resizeRaf) resizeRaf = requestAnimationFrame(flush);
    }, { passive: true });
    window.addEventListener('mouseup', () => {
      if (!resizeState) return;
      resizeState = null;
      leaderboardEl.classList.remove('xvm-lb-resizing');
      if (resizeRaf) {
        cancelAnimationFrame(resizeRaf);
        resizeRaf = 0;
      }
      saveSettings();
      updateLinkGeometry();
    });
  }

  function installLeaderboardResizeHeight() {
    if (!leaderboardEl || leaderboardResizeHeightInstalled) return;
    leaderboardResizeHeightInstalled = true;
    const handle = leaderboardEl.querySelector('.xvm-lb-resize-v');
    if (!handle) return;
    let resizeState = null;
    let resizeRaf = 0;
    let pendingY = 0;

    const flush = () => {
      resizeRaf = 0;
      if (!resizeState) return;
      settings.leaderboardHeight = clampLeaderboardHeight(resizeState.startHeight + (pendingY - resizeState.startY));
      applyLeaderboardHeight();
      updateLinkGeometry();
    };

    handle.addEventListener('mousedown', (event) => {
      if (event.button !== 0) return;
      const list = leaderboardEl.querySelector('.xvm-lb-list');
      resizeState = {
        startHeight: list ? list.getBoundingClientRect().height : settings.leaderboardHeight,
        startY: event.clientY,
      };
      leaderboardEl.classList.add('xvm-lb-resizing');
      event.stopPropagation();
      event.preventDefault();
    });
    window.addEventListener('mousemove', (event) => {
      if (!resizeState) return;
      pendingY = event.clientY;
      if (!resizeRaf) resizeRaf = requestAnimationFrame(flush);
    }, { passive: true });
    window.addEventListener('mouseup', () => {
      if (!resizeState) return;
      resizeState = null;
      leaderboardEl.classList.remove('xvm-lb-resizing');
      if (resizeRaf) {
        cancelAnimationFrame(resizeRaf);
        resizeRaf = 0;
      }
      saveSettings();
      updateLinkGeometry();
    });
  }

  function getArticleByTweetId(id) {
    const articles = queryTweetArticles();
    for (const article of articles) {
      if (getTweetIdFromArticle(article) === id) return article;
    }
    return null;
  }

  function getLeaderboardItemById(id) {
    const article = getArticleByTweetId(id);
    if (!article) return null;
    const data = getTweetDataForArticle(article, id);
    if (!data) return null;
    const { velocity } = computeScore(data);
    const { displayName, handle: domHandle } = getAuthorInfo(article);
    return {
      ...data,
      velocity,
      tier: tierForVelocity(velocity),
      handle: displayName || domHandle || (data.authorScreenName ? `@${data.authorScreenName}` : '') || data.authorName || '',
      article,
    };
  }

  function collectLeaderboardItems() {
    const seen = new Set();
    const items = [];
    const articles = queryTweetArticles();
    for (const article of articles) {
      const id = getTweetIdFromArticle(article);
      if (!id || seen.has(id)) continue;
      const data = getTweetDataForArticle(article, id);
      if (!data) continue;
      seen.add(id);
      const { velocity } = computeScore(data);
      const { displayName, handle: domHandle } = getAuthorInfo(article);
      items.push({
        ...data,
        velocity,
        tier: tierForVelocity(velocity),
        handle: displayName || domHandle || (data.authorScreenName ? `@${data.authorScreenName}` : '') || data.authorName || '',
        article,
      });
    }
    return items
      .sort((a, b) => b.velocity - a.velocity)
      .slice(0, settings.leaderboardCount);
  }

  function getPostFrameElement(article) {
    if (!article) return null;
    const legacyCell = article.closest?.('[data-testid="cellInnerDiv"]');
    if (legacyCell) {
      const topArticles = Array.from(legacyCell.querySelectorAll('article[data-testid="tweet"], article'))
        .filter((node) => node.parentElement?.closest?.('article[data-testid="tweet"], article') === null);
      if (topArticles.length <= 1) return legacyCell;
    }
    const artRect = article.getBoundingClientRect();
    let best = article;
    let cur = article.parentElement;
    for (let depth = 0; depth < 4 && cur && cur !== document.body && cur.tagName !== 'UL'; depth += 1) {
      const cs = getComputedStyle(cur);
      if (cs.display === 'contents') {
        cur = cur.parentElement;
        continue;
      }
      const outerArticles = Array.from(cur.querySelectorAll('article'))
        .filter((node) => !node.parentElement?.closest?.('article'));
      if (outerArticles.length > 1) break;
      const r = cur.getBoundingClientRect();
      if (r.width >= artRect.width && r.width <= 760 && r.height >= artRect.height) {
        best = cur;
        if (cur.tagName === 'LI' || parseFloat(cs.borderBottomWidth) > 0) break;
      }
      cur = cur.parentElement;
    }
    return best;
  }

  function ensureLinkSvg() {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'xvm-lb-link');
    svg.style.position = 'fixed';
    svg.style.left = '0';
    svg.style.top = '0';
    svg.style.width = '100vw';
    svg.style.height = '100vh';
    svg.style.pointerEvents = 'none';
    svg.style.zIndex = '9';
    svg.innerHTML = `
      <path class="xvm-lb-link-path" fill="none" />
      <circle class="xvm-lb-link-dot xvm-lb-link-start" r="5" />
      <circle class="xvm-lb-link-dot xvm-lb-link-end" r="5" />
    `;
    document.body.appendChild(svg);
    return svg;
  }

  function updateLinkGeometry() {
    if (!linkState) return;
    const { tweetId, itemEl, svg } = linkState;
    let article = linkState.article;
    if (!article || !article.isConnected) {
      article = getArticleByTweetId(tweetId);
      linkState.article = article;
      linkState.frameEl = getPostFrameElement(article);
    }
    let frameEl = linkState.frameEl;
    if (!frameEl || !frameEl.isConnected) {
      frameEl = getPostFrameElement(article);
      linkState.frameEl = frameEl;
    }
    if (!itemEl.isConnected || !frameEl) {
      if (!frameEl) svg.style.display = 'none';
      return;
    }
    svg.style.display = '';
    if (!frameEl.classList.contains('xvm-article-linked')) frameEl.classList.add('xvm-article-linked');

    const itemRect = itemEl.getBoundingClientRect();
    const articleRect = frameEl.getBoundingClientRect();
    const itemCx = itemRect.left + itemRect.width / 2;
    const articleCx = articleRect.left + articleRect.width / 2;
    const startOnRight = articleCx >= itemCx;
    const startX = startOnRight ? itemRect.right : itemRect.left;
    const startY = itemRect.top + itemRect.height / 2;
    const articleVisibleTop = Math.max(articleRect.top, 8);
    const articleVisibleBottom = Math.min(articleRect.bottom, window.innerHeight - 8);
    const endY = Math.max(articleVisibleTop, Math.min(startY, articleVisibleBottom));
    const endX = startOnRight ? articleRect.left : articleRect.right;
    const dx = Math.abs(endX - startX);
    const handle = Math.max(60, dx * 0.4);
    const c1x = startX + (startOnRight ? handle : -handle);
    const c2x = endX - (startOnRight ? handle : -handle);

    svg.querySelector('.xvm-lb-link-path')?.setAttribute('d', `M ${startX},${startY} C ${c1x},${startY} ${c2x},${endY} ${endX},${endY}`);
    const start = svg.querySelector('.xvm-lb-link-start');
    start?.setAttribute('cx', startX);
    start?.setAttribute('cy', startY);
    const end = svg.querySelector('.xvm-lb-link-end');
    end?.setAttribute('cx', endX);
    end?.setAttribute('cy', endY);
  }

  function scheduleLinkUpdate() {
    if (!linkState || linkUpdateRaf) return;
    linkUpdateRaf = requestAnimationFrame(() => {
      linkUpdateRaf = 0;
      updateLinkGeometry();
    });
  }

  function startLinkFollowLoop() {
    if (linkFollowRaf) return;
    const tick = () => {
      if (!linkState) return;
      updateLinkGeometry();
      linkFollowRaf = requestAnimationFrame(tick);
    };
    linkFollowRaf = requestAnimationFrame(tick);
  }

  function setLink(tweetId, itemEl, article) {
    clearLink();
    const svg = ensureLinkSvg();
    const frameEl = getPostFrameElement(article) || article;
    selectedLeaderboardId = tweetId;
    itemEl.classList.add('xvm-lb-item-selected');
    frameEl.classList.add('xvm-article-linked');
    linkState = { tweetId, itemEl, article, frameEl, svg };
    updateLinkGeometry();
    startLinkFollowLoop();
  }

  function clearLink() {
    if (!linkState) return;
    linkState.itemEl?.classList.remove('xvm-lb-item-selected');
    linkState.frameEl?.classList.remove('xvm-article-linked');
    linkState.article?.classList.remove('xvm-article-linked');
    document.querySelectorAll('.xvm-article-linked').forEach((el) => el.classList.remove('xvm-article-linked'));
    linkState.svg?.remove();
    selectedLeaderboardId = '';
    linkState = null;
    if (linkUpdateRaf) {
      cancelAnimationFrame(linkUpdateRaf);
      linkUpdateRaf = 0;
    }
    if (linkFollowRaf) {
      cancelAnimationFrame(linkFollowRaf);
      linkFollowRaf = 0;
    }
  }

  function installLeaderboardListClick(list) {
    if (leaderboardListClickInstalled) return;
    leaderboardListClickInstalled = true;
    list.addEventListener('click', (event) => {
      const row = event.target.closest('.xvm-lb-item');
      if (!row) return;
      event.stopPropagation();
      const id = row.dataset.id;
      const item = getLeaderboardItemById(id);
      if (!item?.article?.isConnected) return;
      if (linkState && linkState.tweetId === item.id) {
        clearLink();
        return;
      }
      if (savedScrollY === null) {
        savedScrollY = window.scrollY;
        setBackButtonVisible(true);
      }
      const frameEl = getPostFrameElement(item.article) || item.article;
      frameEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setLink(item.id, row, item.article);
    });
  }

  function hideLeaderboard() {
    if (leaderboardEl) leaderboardEl.style.display = 'none';
    clearSidebarHostClass();
    clearLink();
  }

  function renderLeaderboard() {
    if (!document.body) return;
    if (!settings.leaderboardEnabled) {
      hideLeaderboard();
      return;
    }
    const items = collectLeaderboardItems();
    debugState.leaderboardItems = items.length;
    const el = ensureLeaderboard();
    const list = el.querySelector('.xvm-lb-list');
    const count = el.querySelector('.xvm-lb-count');
    installLeaderboardListClick(list);
    if (!items.length) {
      el.style.display = 'none';
      list.innerHTML = '';
      count.textContent = '0';
      leaderboardHtml = '';
      clearLink();
      return;
    }

    el.style.display = 'block';
    applyLeaderboardPosition();
    count.textContent = String(items.length);
    const visibleSet = new Set(settings.leaderboardColumns.filter((column) => column.visible).map((column) => column.id));
    const showRank = visibleSet.has('rank');
    const showIcon = visibleSet.has('icon');
    const showHandle = visibleSet.has('handle');
    const showPreview = visibleSet.has('preview');
    const showViews = visibleSet.has('views');
    const showVelocity = visibleSet.has('velocity');

    const nextHtml = items.map((item, index) => {
      const handle = (item.handle || '').trim() || item.authorName || t('contentFallbackTweetLabel');
      const text = decodeBasicEntities(item.text || '').replace(/\s+/g, ' ').trim();
      const age = formatRelativeAge(item.createdAt);
      const selected = item.id === selectedLeaderboardId ? ' xvm-lb-item-selected' : '';
      const rankHtml = showRank ? `<span class="xvm-lb-rank">${index + 1}</span>` : '';
      const handleHtml = showHandle ? `<span class="xvm-lb-handle" title="${escapeHtml(handle)}">${escapeHtml(handle)}</span>` : '';
      const ageHtml = age ? `<span class="xvm-lb-age">· ${escapeHtml(age)}</span>` : '';
      const viewsHtml = showViews
        ? `<span class="xvm-lb-views" title="${escapeHtml(t('contentLeaderboardTotalViews'))}">👁 ${formatViews(item.views)}</span>`
        : '';
      const velChipHtml = showVelocity
        ? `<span class="xvm-lb-vel-chip">${showIcon ? `<span class="xvm-lb-vel-emoji">${iconForTier(item.tier)}</span>` : ''}${formatVelocity(item.velocity)}/h</span>`
        : (showIcon ? `<span class="xvm-lb-vel-emoji">${iconForTier(item.tier)}</span>` : '');
      const metricsHtml = (viewsHtml || velChipHtml)
        ? `<span class="xvm-lb-metrics">${viewsHtml}${velChipHtml}</span>`
        : '';
      const snippetHtml = showPreview && text
        ? `<div class="xvm-lb-snippet${showRank ? ' xvm-lb-snippet-indent' : ''}">${escapeHtml(text)}</div>`
        : '';
      return `
        <li class="xvm-lb-item xvm-lb-${item.tier}${selected}" data-id="${escapeHtml(item.id)}" title="${escapeHtml(text || handle)}">
          <div class="xvm-lb-top">${rankHtml}${handleHtml}${ageHtml}${metricsHtml}</div>
          ${snippetHtml}
        </li>
      `;
    }).join('');
    if (nextHtml === leaderboardHtml) return;

    leaderboardHtml = nextHtml;
    list.innerHTML = nextHtml;
    if (linkState) {
      const row = list.querySelector(`.xvm-lb-item[data-id="${linkState.tweetId}"]`);
      if (row) {
        linkState.itemEl = row;
        row.classList.add('xvm-lb-item-selected');
        updateLinkGeometry();
      } else {
        clearLink();
      }
    }
  }

  function renderBadges() {
    const articles = queryTweetArticles();
    for (const article of articles) {
      const tweetId = getTweetIdFromArticle(article);
      if (!tweetId) continue;
      const alreadyScored = article.hasAttribute('data-xvm-tm-scored')
        && article.getAttribute('data-xvm-tm-scored-id') === tweetId;
      if (alreadyScored) continue;

      const data = getTweetDataForArticle(article, tweetId);
      if (!data) continue;

      if (article.hasAttribute('data-xvm-tm-scored')) {
        article.querySelectorAll(':scope .xvm-badge').forEach((oldBadge) => {
          if (oldBadge.closest?.('article[data-testid="tweet"], article') === article) oldBadge.remove();
        });
        article.removeAttribute('data-xvm-tm-scored');
        article.removeAttribute('data-xvm-tm-scored-id');
      }

      const own = (selector) => Array.from(article.querySelectorAll(selector)).find((node) => isOwnTweetNode(article, node));
      let caretBtn = own('[data-testid="caret"]');
      let userName = own('[data-testid="User-Name"]');
      if (!userName) {
        userName = own('.x-middot-group') || own('[data-anchor-to-hovered-child]');
      }
      if (!caretBtn) {
        caretBtn = Array.from(article.querySelectorAll('button[data-slot="xds-menu-trigger"], button[aria-label="More"]'))
          .find((node) => isOwnTweetNode(article, node) && !node.closest?.('[role="group"]'));
      }

      let headerRow = null;
      if (userName) {
        let el = (caretBtn || userName).parentElement;
        while (el && el !== article) {
          const cs = getComputedStyle(el);
          if (cs.display === 'flex' && cs.flexDirection === 'row'
            && el.contains(userName) && (caretBtn || el.children.length > 1)) {
            headerRow = el;
            break;
          }
          el = el.parentElement;
        }
        if (!headerRow && userName.parentElement && userName.parentElement !== article) {
          const cs = getComputedStyle(userName.parentElement);
          if (cs.display === 'flex' && cs.flexDirection === 'row') {
            headerRow = userName.parentElement;
          }
        }
      } else if (caretBtn) {
        let el = caretBtn;
        while (el && el !== article) {
          if (el.getBoundingClientRect().width > 200) {
            headerRow = el;
            break;
          }
          el = el.parentElement;
        }
      }
      if (!headerRow || headerRow === article) continue;

      const { velocity, score } = computeScore(data);
      const tier = velocity >= velocityThresholds.viral ? 'viral' : velocity >= velocityThresholds.trending ? 'trending' : 'normal';
      const badge = document.createElement('span');
      badge.className = `xvm-badge xvm-badge--${tier === 'viral' ? 'red' : tier === 'trending' ? 'orange' : 'green'}`;
      badge.dataset.prefix = tier === 'viral' ? '🔥' : tier === 'trending' ? '🚀' : '🌱';
      badge.dataset.velocity = formatVelocity(velocity);

      const posted = new Date(data.createdAt);
      const tooltipText = [
        `${t('contentViews')}: ${data.views.toLocaleString(currentLocale)}`,
        `${t('contentLikes')}: ${data.likes.toLocaleString(currentLocale)}`,
        `${t('contentRetweets')}: ${data.retweets.toLocaleString(currentLocale)}`,
        `${t('contentReplies')}: ${data.replies.toLocaleString(currentLocale)}`,
        `${t('contentBookmarks')}: ${data.bookmarks.toLocaleString(currentLocale)}`,
        `${t('contentVelocity')}: ${formatVelocity(velocity)}/h`,
        `${t('contentViralScore')}: ${score}/100`,
        `${t('contentPosted')}: ${formatPostedDate(posted, data.createdAt)}`,
      ].join('\n');

      badge.addEventListener('mouseenter', () => {
        const tip = getTooltip();
        tip.textContent = tooltipText;
        const rect = badge.getBoundingClientRect();
        tip.style.display = 'block';
        tip.style.top = `${rect.bottom + 6}px`;
        const tipWidth = tip.offsetWidth;
        tip.style.left = `${Math.max(8, rect.right - tipWidth)}px`;
      });
      badge.addEventListener('mouseleave', (e) => {
        const tip = getTooltip();
        if (!tip.contains(e.relatedTarget)) tip.style.display = 'none';
      });

      article.setAttribute('data-xvm-tm-scored', '1');
      article.setAttribute('data-xvm-tm-scored-id', tweetId);
      if (headerRow.children.length <= 1) {
        headerRow.appendChild(badge);
      } else {
        headerRow.insertBefore(badge, headerRow.lastElementChild);
      }
    }
  }

  function scheduleRender() {
    if (scheduleRender.raf) return;
    scheduleRender.raf = requestAnimationFrame(() => {
      scheduleRender.raf = 0;
      renderBadges();
      if (settings.leaderboardEnabled) renderLeaderboard();
      else hideLeaderboard();
    });
  }

  window.addEventListener('scroll', () => {
    if (settings.leaderboardDocked && leaderboardEl && leaderboardEl.style.display !== 'none') {
      applyLeaderboardPosition();
    }
    scheduleLinkUpdate();
  }, { capture: true, passive: true });
  window.addEventListener('scroll', () => {
    if (lbScrollTick) return;
    lbScrollTick = true;
    setTimeout(() => {
      lbScrollTick = false;
      if (settings.leaderboardEnabled) renderLeaderboard();
    }, 250);
  }, { passive: true });
  window.addEventListener('resize', () => {
    applyLeaderboardPosition();
    scheduleLinkUpdate();
  }, { passive: true });
  document.addEventListener('click', (event) => {
    if (!linkState) return;
    const insideItem = linkState.itemEl && linkState.itemEl.contains(event.target);
    const insideArticle = (linkState.frameEl && linkState.frameEl.contains(event.target))
      || (linkState.article && linkState.article.contains(event.target));
    const insidePanel = leaderboardEl && leaderboardEl.contains(event.target);
    if (!insideItem && !insideArticle && !insidePanel) clearLink();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && linkState) clearLink();
  });

  const seenGraphqlMessages = new Set();

  function handleGraphqlMessage(event) {
    if (event.data?.type !== 'XVM_TM_GRAPHQL_RESPONSE') return;
    const messageKey = [
      event.data.source || '',
      event.data.url || '',
      event.data.capturedAt || '',
    ].join('|');
    if (seenGraphqlMessages.has(messageKey)) return;
    seenGraphqlMessages.add(messageKey);
    if (seenGraphqlMessages.size > 1000) seenGraphqlMessages.clear();

    debugState.receivedMessages += 1;
    debugState.lastMessageUrl = event.data.url || '';
    if (!GRAPHQL_RE.test(event.data.url || '')) {
      debugState.ignoredMessages += 1;
      debugState.lastIgnoredReason = 'non-graphql-url';
      return;
    }
    debugState.capturedGraphql += 1;
    const found = scanForTweets(event.data.payload);
    if (found) {
      debugState.extractedTweets += found;
      console.debug('[XVM-TM] GraphQL captured', event.data.opName, 'tweets:', found);
      scheduleRender();
    }
    debugState.lastCapturedAt = Date.now();
  }

  window.addEventListener('message', handleGraphqlMessage);
  if (debugWindow !== window && debugWindow.addEventListener) {
    debugWindow.addEventListener('message', handleGraphqlMessage);
  }

  function bootDomObservers() {
    injectCss();
    const observer = new MutationObserver(scheduleRender);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    setInterval(scheduleRender, 2000);
    scheduleRender();
  }

  function openSettingsPanel() {
    settings.leaderboardEnabled = true;
    saveSettings();
    const el = ensureLeaderboard();
    el.style.display = 'block';
    const panel = el.querySelector('.xvm-settings');
    if (panel) panel.classList.add('xvm-settings-open');
    syncSettingsForm();
    scheduleRender();
  }

  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand(t('contentLeaderboardSettings') || 'Settings', openSettingsPanel);
  }

  injectPageHook();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootDomObservers, { once: true });
  } else {
    bootDomObservers();
  }
})();
