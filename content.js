(() => {
  "use strict";

  const DEFAULT_SETTINGS = {
    enabled: true,
    theme: "teams",                 // "teams" | "outlook"
    onlyDirect: true,
    disguiseTab: true,
    hideNotes: true,                // Hide IG Notes (便利貼)
    blurMedia: true,
    hideStoryRings: true,
    disguiseNames: true,
    nameMode: "template_plus_auto", // "template_only" | "template_plus_auto"
    nameStyle: "en",                // "en" | "zh" | "anon"
    avatarMode: "initials",         // "initials" | "silhouette" | "muted" | "off"
    customNames: ""
  };

  const FAKE_NAMES = {
    en: [
      "Alex Chen (PM)",
      "Emily Wu",
      "Kevin Lin (Dev)",
      "Sarah Chang",
      "David Huang (QA)",
      "Chloe Tsai",
      "Jason Liu (Ops)",
      "Grace Wang",
      "Ryan Hsu",
      "Olivia Yang (HR)",
      "Daniel Kuo",
      "Hannah Cheng",
      "Michael Lee (IT)",
      "Sophia Chou",
      "Eric Kao",
      "Rachel Su (Design)",
      "Brian Lo",
      "Claire Ho",
      "Andrew Yeh",
      "Natalie Tseng"
    ],
    zh: [
      "陳志豪 (專案)",
      "林怡君",
      "張家銘 (研發)",
      "王雅婷 (行銷)",
      "李俊傑 (QA)",
      "黃詩涵",
      "吳承翰 (維運)",
      "劉佩珊 (人資)",
      "蔡宗翰",
      "楊佳穎 (設計)",
      "許冠宇",
      "鄭宜靜 (財務)",
      "謝明哲 (IT)",
      "周郁婷",
      "郭柏翰",
      "洪婉瑜",
      "曾建宏",
      "蘇品潔",
      "羅志明",
      "何欣怡"
    ],
    anon: [
      "Project Alpha",
      "QA Sync",
      "Frontend Squad",
      "Backend Ops",
      "Product Planning",
      "Design Review",
      "Release Desk",
      "Client Support",
      "IT Helpdesk",
      "Sprint Planning",
      "Data Analytics",
      "Security Team",
      "Infra Monitor",
      "Vendor Liaison",
      "HR Operations",
      "Finance Desk"
    ]
  };

  const TEAMS_AVATAR_COLORS = [
    "#4f52b2", "#2b7a78", "#6b4c9a", "#2f6f9f", "#9b4d6d",
    "#3d7a5a", "#8c5e3c", "#536878", "#7c5295", "#3a6b7c"
  ];

  const OUTLOOK_AVATAR_COLORS = [
    "#0f6cbd", "#0078d4", "#038387", "#4f6bed", "#8764b8",
    "#005b70", "#498205", "#69797e", "#8e562e", "#986f0b"
  ];

  let settings = { ...DEFAULT_SETTINGS };
  let customAliasMap = new Map();
  let discoveredRealNames = new Set(); // Collected for Popup "Generate Template" button
  let avatarSvgCache = new Map();

  let scannedBubbles = new WeakSet();
  let scannedImgs = new WeakSet();
  let scannedRows = new WeakSet();
  let scannedSurfaces = new WeakSet();
  let headerDisguised = false;

  let lastUrl = location.href;
  let originalTitle = "";
  let disguiseActive = false;
  let renderedShellTheme = "";
  let isApplyingOwnDom = false;
  let scanTimer = null;

  const SCAN_DEBOUNCE_MS = 450;
  const FRAME_BUDGET_MS = 12;

  const TEAMS_LOGO_SVG = `
    <svg width="24" height="24" viewBox="0 0 64 64" aria-hidden="true">
      <rect x="2" y="2" width="60" height="60" rx="14" fill="#4B53BC"/>
      <circle cx="45" cy="21" r="7" fill="#7B83EB"/>
      <path d="M36 31h16a4 4 0 0 1 4 4v11a8 8 0 0 1-8 8h-8V31z" fill="#7B83EB"/>
      <rect x="8" y="18" width="28" height="28" rx="5" fill="#5B5FC7" stroke="#2D3178" stroke-width="2"/>
      <path d="M15 25h14v3.6h-5.1V40h-3.8V28.6H15V25z" fill="#FFFFFF"/>
    </svg>`;

  const OUTLOOK_LOGO_SVG = `
    <svg width="24" height="24" viewBox="0 0 64 64" aria-hidden="true">
      <rect x="18" y="8" width="40" height="44" rx="4" fill="#0364B8"/>
      <path d="M18 18h40v28a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4V18z" fill="#0078D4"/>
      <path d="M18 22l20 14 20-14v24a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4V22z" fill="#28A8EA"/>
      <rect x="4" y="18" width="28" height="28" rx="4" fill="#0F6CBD" stroke="#083B68" stroke-width="1.5"/>
      <circle cx="18" cy="32" r="7" fill="none" stroke="#FFFFFF" stroke-width="3.2"/>
    </svg>`;

  const FAVICONS = {
    teams:
      "data:image/svg+xml," +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
          <rect x="2" y="2" width="60" height="60" rx="14" fill="#4B53BC"/>
          <circle cx="45" cy="21" r="7" fill="#7B83EB"/>
          <path d="M36 31h16a4 4 0 0 1 4 4v11a8 8 0 0 1-8 8h-8V31z" fill="#7B83EB"/>
          <rect x="8" y="18" width="28" height="28" rx="5" fill="#5B5FC7" stroke="#2D3178" stroke-width="2"/>
          <path d="M15 25h14v3.6h-5.1V40h-3.8V28.6H15V25z" fill="#FFFFFF"/>
        </svg>`
      ),
    outlook:
      "data:image/svg+xml," +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
          <rect x="18" y="8" width="40" height="46" rx="5" fill="#0364B8"/>
          <path d="M18 22l20 14 20-14v26a5 5 0 0 1-5 5H23a5 5 0 0 1-5-5V22z" fill="#28A8EA"/>
          <rect x="4" y="18" width="28" height="28" rx="5" fill="#0F6CBD" stroke="#083B68" stroke-width="2"/>
          <circle cx="18" cy="32" r="7" fill="none" stroke="#FFFFFF" stroke-width="3.4"/>
        </svg>`
      )
  };

  const SILHOUETTE_AVATAR_CSS_URL =
    `url("data:image/svg+xml,` +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r="32" fill="#555562"/>
        <circle cx="32" cy="24" r="11" fill="#8e8e9c"/>
        <path d="M12 56c3-11 11-17 20-17s17 6 20 17" fill="#8e8e9c"/>
      </svg>`
    ) +
    `")`;

  function isOutlook() {
    return settings.theme === "outlook";
  }

  /* ========================================================================
     Deterministic Hash, Custom Alias Parsing & Fake Identity Generation
     ======================================================================== */
  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function parseCustomNames(raw) {
    const map = new Map();
    if (!raw || typeof raw !== "string") return map;
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const sepMatch = trimmed.match(/^(.+?)\s*(?:=|＝|->|：)\s*(.+)$/);
      if (sepMatch) {
        const real = sepMatch[1].trim().toLowerCase();
        const fake = sepMatch[2].trim();
        if (real && fake) map.set(real, fake);
      }
    }
    return map;
  }

  function getAutoSuggestedName(realName) {
    const pool = FAKE_NAMES[settings.nameStyle] || FAKE_NAMES.en;
    return pool[hashString((realName || "member").toLowerCase()) % pool.length];
  }

  // Returns fake name string, or null if template_only mode and not in template
  function resolveFakeName(realName) {
    const cleaned = (realName || "").trim();
    if (!cleaned) return null;

    const lower = cleaned.toLowerCase();
    if (customAliasMap.has(lower)) return customAliasMap.get(lower);

    const noAt = lower.replace(/^@/, "");
    if (customAliasMap.has(noAt)) return customAliasMap.get(noAt);

    if (settings.nameMode === "template_only") {
      return null;
    }

    return getAutoSuggestedName(cleaned);
  }

  function getInitialsFromName(name) {
    const raw = (name || "").trim();
    // Never derive initials from a URL (avoids "HF" from https://...ftpe8...)
    if (!raw || /^https?:\/\//i.test(raw)) {
      const fallbackPool = ["AC", "EW", "KL", "SC", "DH", "CT", "JL", "GW", "RH", "OY", "DK", "HC"];
      return fallbackPool[hashString(raw || "tm") % fallbackPool.length];
    }

    const stripped = raw.replace(/\(.*?\)|（.*?）/g, "").trim();
    if (!stripped) return "TM";

    if (/[\u4e00-\u9fff]/.test(stripped)) {
      const chars = stripped.replace(/[^\u4e00-\u9fff]/g, "");
      if (chars.length >= 3) return chars.slice(-2);
      return chars.slice(0, 2) || "同事";
    }

    const latin = stripped.replace(/[^a-zA-Z0-9\s._-]/g, "").trim();
    if (!latin) {
      // Emoji-only name like "🌱" -> pick clean initials
      const fallbackPool = ["AC", "EW", "KL", "SC", "DH", "CT", "JL", "GW"];
      return fallbackPool[hashString(stripped) % fallbackPool.length];
    }

    const parts = latin.split(/[\s._-]+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return latin.slice(0, 2).toUpperCase();
  }

  function escapeXml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getAvatarCssUrl(seedKey, displayNameForInitials) {
    if (settings.avatarMode === "silhouette") {
      return SILHOUETTE_AVATAR_CSS_URL;
    }

    const initials = getInitialsFromName(displayNameForInitials || seedKey);
    const cacheKey = `${settings.theme}|${settings.avatarMode}|${seedKey}|${initials}`;
    if (avatarSvgCache.has(cacheKey)) return avatarSvgCache.get(cacheKey);

    const palette = isOutlook() ? OUTLOOK_AVATAR_COLORS : TEAMS_AVATAR_COLORS;
    const color = palette[hashString(seedKey || initials) % palette.length];
    const fontSize = /[\u4e00-\u9fff]/.test(initials)
      ? initials.length >= 2 ? 21 : 26
      : 24;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <circle cx="32" cy="32" r="32" fill="${color}"/>
      <text x="50%" y="53%" dominant-baseline="middle" text-anchor="middle"
            fill="#ffffff" font-family="Segoe UI, Microsoft JhengHei, sans-serif"
            font-size="${fontSize}" font-weight="600">${escapeXml(initials)}</text>
    </svg>`;

    const cssUrl = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    avatarSvgCache.set(cacheKey, cssUrl);
    return cssUrl;
  }

  /* ========================================================================
     Route & HTML Attribute Management
     ======================================================================== */
  function isDirectRoute() {
    return location.pathname.startsWith("/direct");
  }

  function shouldActivate() {
    if (!settings.enabled) return false;
    if (settings.onlyDirect && !isDirectRoute()) return false;
    return true;
  }

  function applyHtmlAttributes() {
    const html = document.documentElement;
    disguiseActive = shouldActivate();

    if (disguiseActive) {
      html.setAttribute("data-teams-disguise", "on");
      html.setAttribute("data-disguise-theme", isOutlook() ? "outlook" : "teams");
      html.setAttribute("data-teams-hide-notes", settings.hideNotes ? "on" : "off");
      html.setAttribute("data-teams-blur", settings.blurMedia ? "on" : "off");
      html.setAttribute("data-teams-hide-rings", settings.hideStoryRings ? "on" : "off");
      html.setAttribute("data-teams-names", settings.disguiseNames ? "on" : "off");
      html.setAttribute("data-teams-avatars", settings.avatarMode || "initials");
    } else {
      html.removeAttribute("data-teams-disguise");
      html.removeAttribute("data-disguise-theme");
      html.removeAttribute("data-teams-hide-notes");
      html.removeAttribute("data-teams-blur");
      html.removeAttribute("data-teams-hide-rings");
      html.removeAttribute("data-teams-names");
      html.removeAttribute("data-teams-avatars");
    }
  }

  /* ========================================================================
     Tab Title & Favicon Disguise
     ======================================================================== */
  function extractUnreadCount(titleStr) {
    const match = /^\((\d+\+?)\)/.exec((titleStr || "").trim());
    return match ? match[1] : "";
  }

  function isDisguisedTitle(t) {
    return t.includes("Microsoft Teams") || t.includes("- Outlook");
  }

  function updateTabDisguise() {
    const badgeEl = document.getElementById("igt-activity-badge");

    if (!disguiseActive || !settings.disguiseTab) {
      const appIcon = document.getElementById("igt-teams-favicon");
      if (appIcon) appIcon.remove();
      if (document.head) {
        document.head.querySelectorAll('link[rel*="icon"][data-igt-orig-href]').forEach((icon) => {
          icon.href = icon.dataset.igtOrigHref;
          delete icon.dataset.igtOrigHref;
        });
      }
      if (originalTitle && isDisguisedTitle(document.title)) {
        document.title = originalTitle;
      }
      if (badgeEl) badgeEl.classList.remove("visible");
      return;
    }

    if (!isDisguisedTitle(document.title)) {
      originalTitle = document.title;
    }

    const unread = extractUnreadCount(document.title);
    const targetTitle = unread
      ? isOutlook()
        ? `(${unread}) Inbox - Outlook`
        : `(${unread}) Chat | Microsoft Teams`
      : isOutlook()
        ? "Mail - Outlook"
        : "Chat | Microsoft Teams";

    if (document.title !== targetTitle) {
      document.title = targetTitle;
    }

    if (badgeEl) {
      if (unread) {
        badgeEl.textContent = unread;
        badgeEl.classList.add("visible");
      } else {
        badgeEl.classList.remove("visible");
      }
    }

    const head = document.head;
    if (!head) return;
    const targetHref = isOutlook() ? FAVICONS.outlook : FAVICONS.teams;

    const icons = head.querySelectorAll('link[rel*="icon"]');
    let hasOurIcon = false;
    for (const icon of icons) {
      if (icon.id === "igt-teams-favicon") {
        hasOurIcon = true;
        if (icon.href !== targetHref) icon.href = targetHref;
      } else if (icon.href !== targetHref) {
        if (!icon.dataset.igtOrigHref) icon.dataset.igtOrigHref = icon.href;
        icon.href = targetHref;
      }
    }
    if (!hasOurIcon) {
      const link = document.createElement("link");
      link.id = "igt-teams-favicon";
      link.rel = "icon";
      link.type = "image/svg+xml";
      link.href = targetHref;
      head.appendChild(link);
    }
  }

  /* ========================================================================
     Inject & Switch Shell (Teams <-> Outlook)
     ======================================================================== */
  function getTeamsRailHtml() {
    return `
      <div class="igt-rail-group">
        <button class="igt-rail-item" data-rail="activity" title="活動">
          <span id="igt-activity-badge" class="igt-badge"></span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"></path>
            <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
          </svg>
          <span class="igt-rail-label">活動</span>
        </button>

        <button class="igt-rail-item active" data-rail="primary" title="聊天">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm3 6a1.2 1.2 0 1 0 0 2.4A1.2 1.2 0 0 0 7 10zm5 0a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zm5 0a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z"/>
          </svg>
          <span class="igt-rail-label">聊天</span>
        </button>

        <button class="igt-rail-item" data-rail="teams" title="團隊">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
            <circle cx="9" cy="7" r="4"></circle>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
          </svg>
          <span class="igt-rail-label">團隊</span>
        </button>

        <button class="igt-rail-item" data-rail="calendar" title="行事曆">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
            <rect x="3" y="4" width="18" height="18" rx="2"></rect>
            <line x1="16" y1="2" x2="16" y2="6"></line>
            <line x1="8" y1="2" x2="8" y2="6"></line>
            <line x1="3" y1="10" x2="21" y2="10"></line>
          </svg>
          <span class="igt-rail-label">行事曆</span>
        </button>

        <button class="igt-rail-item" data-rail="calls" title="通話">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"></path>
          </svg>
          <span class="igt-rail-label">通話</span>
        </button>

        <button class="igt-rail-item" data-rail="files" title="OneDrive">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
            <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"></path>
          </svg>
          <span class="igt-rail-label">OneDrive</span>
        </button>

        <button class="igt-rail-item" data-rail="switch-app" title="切換到 Outlook 介面 (Alt+Shift+S)">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
            <rect x="3" y="5" width="18" height="14" rx="2"></rect>
            <polyline points="3 7 12 13 21 7"></polyline>
          </svg>
          <span class="igt-rail-label">Outlook</span>
        </button>
      </div>

      <div class="igt-rail-group">
        <button class="igt-rail-item" data-rail="settings" title="切換媒體模糊 (Alt+Shift+B)">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
            <circle cx="12" cy="12" r="3"></circle>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
          </svg>
          <span class="igt-rail-label">應用程式</span>
        </button>

        <button class="igt-avatar-btn" id="igt-avatar-toggle" title="點擊快速開關偽裝 (Alt+Shift+T)">
          <span>ME</span>
          <span class="igt-status-dot"></span>
        </button>
      </div>
    `;
  }

  function getOutlookRailHtml() {
    return `
      <div class="igt-rail-group">
        <button class="igt-rail-item active" data-rail="primary" title="郵件">
          <span id="igt-activity-badge" class="igt-badge"></span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <rect x="3" y="5" width="18" height="14" rx="2"></rect>
            <polyline points="3 7 12 13 21 7"></polyline>
          </svg>
          <span class="igt-rail-label">郵件</span>
        </button>

        <button class="igt-rail-item" data-rail="calendar" title="行事曆">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
            <rect x="3" y="4" width="18" height="18" rx="2"></rect>
            <line x1="16" y1="2" x2="16" y2="6"></line>
            <line x1="8" y1="2" x2="8" y2="6"></line>
            <line x1="3" y1="10" x2="21" y2="10"></line>
          </svg>
          <span class="igt-rail-label">行事曆</span>
        </button>

        <button class="igt-rail-item" data-rail="people" title="連絡人">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
            <circle cx="9" cy="7" r="4"></circle>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
          </svg>
          <span class="igt-rail-label">連絡人</span>
        </button>

        <button class="igt-rail-item" data-rail="todo" title="待辦事項">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          <span class="igt-rail-label">待辦</span>
        </button>

        <button class="igt-rail-item" data-rail="onedrive" title="OneDrive">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
            <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"></path>
          </svg>
          <span class="igt-rail-label">OneDrive</span>
        </button>

        <button class="igt-rail-item" data-rail="switch-app" title="切換回 Teams 介面 (Alt+Shift+S)">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
          </svg>
          <span class="igt-rail-label">Teams</span>
        </button>
      </div>

      <div class="igt-rail-group">
        <button class="igt-rail-item" data-rail="settings" title="切換媒體模糊 (Alt+Shift+B)">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
            <circle cx="12" cy="12" r="3"></circle>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
          </svg>
          <span class="igt-rail-label">設定</span>
        </button>

        <button class="igt-avatar-btn" id="igt-avatar-toggle" title="點擊快速開關偽裝 (Alt+Shift+T)">
          <span>ME</span>
          <span class="igt-status-dot"></span>
        </button>
      </div>
    `;
  }

  function buildOrUpdateShell() {
    if (!document.body) return;
    const targetTheme = isOutlook() ? "outlook" : "teams";

    isApplyingOwnDom = true;
    try {
      let topbar = document.getElementById("ig-teams-topbar");
      if (!topbar) {
        topbar = document.createElement("div");
        topbar.id = "ig-teams-topbar";
        topbar.innerHTML = `
          <div class="igt-top-left">
            <div class="igt-waffle" id="igt-waffle-switch" title="切換 Teams / Outlook (Alt+Shift+S)">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <circle cx="2.5" cy="2.5" r="1.3"/><circle cx="8" cy="2.5" r="1.3"/><circle cx="13.5" cy="2.5" r="1.3"/>
                <circle cx="2.5" cy="8" r="1.3"/><circle cx="8" cy="8" r="1.3"/><circle cx="13.5" cy="8" r="1.3"/>
                <circle cx="2.5" cy="13.5" r="1.3"/><circle cx="8" cy="13.5" r="1.3"/><circle cx="13.5" cy="13.5" r="1.3"/>
              </svg>
            </div>
            <span id="igt-brand-icon"></span>
            <span id="igt-brand-text" class="igt-top-brand"></span>
          </div>
          <div class="igt-top-search-wrap">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#a0a0a0" stroke-width="2">
              <circle cx="11" cy="11" r="7"></circle>
              <line x1="20" y1="20" x2="16.65" y2="16.65"></line>
            </svg>
            <input id="igt-search-proxy" class="igt-top-search-input" type="text" autocomplete="off" />
          </div>
          <div class="igt-top-right">
            <button class="igt-theme-pill" id="igt-switch-theme-btn" title="一秒切換 Teams / Outlook (Alt+Shift+S)"></button>
            <button class="igt-win-btn" id="igt-toggle-names-btn" title="切換人名與頭像偽裝 (Alt+Shift+N)">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                <circle cx="12" cy="7" r="4"></circle>
              </svg>
            </button>
            <button class="igt-win-btn" id="igt-toggle-blur-btn" title="切換媒體模糊 (Alt+Shift+B)">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
            </button>
            <button class="igt-win-btn" id="igt-win-min" title="切換偽裝開關 (Alt+Shift+T)">
              <svg width="12" height="12" viewBox="0 0 12 12"><rect x="1" y="6" width="10" height="1" fill="currentColor"/></svg>
            </button>
            <button class="igt-win-btn" id="igt-win-max" title="全螢幕切換">
              <svg width="11" height="11" viewBox="0 0 12 12"><rect x="1.5" y="1.5" width="9" height="9" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>
            </button>
            <button class="igt-win-btn igt-win-close" id="igt-win-close" title="暫時關閉偽裝 (Alt+Shift+T)">
              <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="1.2"/></svg>
            </button>
          </div>
        `;
        document.body.appendChild(topbar);

        const proxyInput = topbar.querySelector("#igt-search-proxy");
        proxyInput.addEventListener("focus", () => {
          const igSearch = document.querySelector('input[placeholder*="Search"], input[placeholder*="搜尋"]');
          if (igSearch && igSearch !== proxyInput) igSearch.focus();
        });

        topbar.querySelector("#igt-waffle-switch").addEventListener("click", switchTheme);
        topbar.querySelector("#igt-switch-theme-btn").addEventListener("click", switchTheme);
        topbar.querySelector("#igt-toggle-names-btn").addEventListener("click", toggleIdentityDisguise);
        topbar.querySelector("#igt-toggle-blur-btn").addEventListener("click", () => toggleSetting("blurMedia"));
        topbar.querySelector("#igt-win-min").addEventListener("click", () => toggleSetting("enabled"));
        topbar.querySelector("#igt-win-close").addEventListener("click", () => toggleSetting("enabled"));
        topbar.querySelector("#igt-win-max").addEventListener("click", () => {
          if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {});
          } else {
            document.exitFullscreen?.().catch(() => {});
          }
        });
      }

      let rail = document.getElementById("ig-teams-rail");
      if (!rail) {
        rail = document.createElement("aside");
        rail.id = "ig-teams-rail";
        document.body.appendChild(rail);
      }

      if (renderedShellTheme !== targetTheme) {
        renderedShellTheme = targetTheme;

        const brandIcon = topbar.querySelector("#igt-brand-icon");
        const brandText = topbar.querySelector("#igt-brand-text");
        const searchInput = topbar.querySelector("#igt-search-proxy");
        const switchBtn = topbar.querySelector("#igt-switch-theme-btn");

        if (targetTheme === "outlook") {
          brandIcon.innerHTML = OUTLOOK_LOGO_SVG;
          brandText.textContent = "Outlook";
          searchInput.placeholder = "搜尋郵件和連絡人";
          switchBtn.textContent = "⇄ Teams";
          rail.innerHTML = getOutlookRailHtml();
        } else {
          brandIcon.innerHTML = TEAMS_LOGO_SVG;
          brandText.textContent = "Microsoft Teams";
          searchInput.placeholder = "搜尋 (Ctrl+Alt+E)";
          switchBtn.textContent = "⇄ Outlook";
          rail.innerHTML = getTeamsRailHtml();
        }

        rail.querySelector('[data-rail="primary"]')?.addEventListener("click", () => {
          if (!location.pathname.startsWith("/direct")) {
            location.href = "https://www.instagram.com/direct/inbox/";
          }
        });
        rail.querySelector('[data-rail="switch-app"]')?.addEventListener("click", switchTheme);
        rail.querySelector('[data-rail="settings"]')?.addEventListener("click", () => toggleSetting("blurMedia"));
        rail.querySelector("#igt-avatar-toggle")?.addEventListener("click", () => toggleSetting("enabled"));
      }
    } finally {
      isApplyingOwnDom = false;
    }
  }

  /* ========================================================================
     Fast, Budget-Capped, Zero-Thrash DOM Enhancer (Read Phase -> Write Phase)
     ======================================================================== */
  const SYSTEM_TEXT_RE =
    /^(?:\d+\s*[smhdw分鐘小時天週年]+|\d{1,2}:\d{2}(?:\s*[AP]M)?|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|Yesterday|Today|Mon|Tue|Wed|Thu|Fri|Sat|Sun|Seen|Sent|Active.*|Just now|Typing.*|Messages?|Primary|General|Requests?|Notes?|Your note|Note\.\.\.|Leave a note|Share a note|Search|Send|Unread|Chat|Inbox|昨天|今天|前天|剛剛|已讀|傳送|回覆|目前在線上|在線上|輸入中.*|主要|一般|陌生訊息|訊息|便利貼|你的便利貼|留下便利貼|新增便利貼|分享想法.*|搜尋|全部|未讀)$/i;

  const NOTES_MARKER_RE =
    /(?:你的便利貼|留下便利貼|新增便利貼|分享便利貼|便利貼|分享歌曲|分享想法|分享近況|你在想什麼|目前在做什麼|your note|leave a note|share a note|share a thought|note\.\.\.)/i;

  const MESSAGES_HEADER_RE = /^(?:訊息|陌生訊息|Messages|Requests|Primary|General|主要|一般)$/i;

  const EMPTY_INBOX_RE = /^(?:你的訊息|Your messages)$/i;

  function isLikelyPersonName(text) {
    const s = (text || "").trim();
    if (!s || s.length > 42) return false;
    if (SYSTEM_TEXT_RE.test(s)) return false;
    if (s.includes(" · ") || /^(?:You:|你：|你傳送了|Sent a |Reacted )/i.test(s)) return false;
    return true;
  }

  function extractNameFromAlt(alt) {
    if (!alt) return "";
    const s = alt.trim();
    if (/^(User avatar|Profile photo|Avatar|用戶頭像|大頭貼照|头像)$/i.test(s)) {
      return "";
    }
    return s
      .replace(/'s profile picture$/i, "")
      .replace(/的大頭貼照$/, "")
      .replace(/的头像$/, "")
      .replace(/的個人資料相片$/, "")
      .trim();
  }

  function isAvatarImgFast(img) {
    if (!img || img.closest("#ig-teams-topbar, #ig-teams-rail")) return false;
    const alt = img.getAttribute("alt") || "";
    const src = img.getAttribute("src") || "";
    // Exclude pinned message preview thumbnails & inline emojis
    if (/pinned message/i.test(alt) || src.includes("emoji.php") || src.includes("external.")) {
      return false;
    }
    if (/profile picture|user avatar|profile photo|大頭貼|頭像|头像/i.test(alt)) {
      return true;
    }
    const w = img.clientWidth || img.width || 0;
    const h = img.clientHeight || img.height || 0;
    return w >= 20 && w <= 76 && Math.abs(w - h) <= 4;
  }

  function isLightRgb(rgbStr) {
    const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(rgbStr);
    if (!m) return false;
    if (m[4] !== undefined && Number(m[4]) < 0.2) return false;
    const r = Number(m[1]);
    const g = Number(m[2]);
    const b = Number(m[3]);
    return r > 225 && g > 225 && b > 225;
  }

  function isBlueOrAccentRgb(rgbStr) {
    const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(rgbStr);
    if (!m) return false;
    const r = Number(m[1]);
    const g = Number(m[2]);
    const b = Number(m[3]);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return max - min > 45 && b > 140;
  }

  function getThemeHeaderLabel() {
    return isOutlook() ? "收件匣" : "聊天";
  }

  function getThemeSubtitleLabel() {
    return isOutlook() ? "RE: 每週專案進度同步" : "有空";
  }

  // Clean Teams-style left-rail header (and Outlook Inbox header in Outlook mode)
  function getFakeLeftHeaderHtml() {
    const title = getThemeHeaderLabel();
    const composeLabel = isOutlook() ? "新郵件" : "新訊息";
    return `
      <h1 class="igt-fui-title">${title}</h1>
      <div role="toolbar" aria-label="Rail actions" class="igt-fui-toolbar">
        <button type="button" class="igt-fui-btn" data-fui-action="more" aria-label="其他清單選項" title="其他清單選項">
          <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <circle cx="5" cy="10" r="1.25"/><circle cx="10" cy="10" r="1.25"/><circle cx="15" cy="10" r="1.25"/>
          </svg>
        </button>
        <button type="button" class="igt-fui-btn" data-fui-action="filter" aria-label="顯示篩選文字方塊" title="篩選">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
            <circle cx="9" cy="9" r="5.2"/><line x1="12.9" y1="12.9" x2="17" y2="17"/>
          </svg>
        </button>
        <button type="button" class="igt-fui-btn" data-fui-action="compose" aria-label="${composeLabel}" title="${composeLabel}">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M10.5 4.5H5.5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-5"/>
            <path d="M15.6 3.4a1.4 1.4 0 0 1 2 2L10.4 12.6l-2.6.6.6-2.6z"/>
          </svg>
        </button>
        <button type="button" class="igt-fui-btn igt-fui-split-caret" data-fui-action="add" aria-label="新項目" title="新項目">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="4 6 8 10 12 6"/>
          </svg>
        </button>
      </div>
    `;
  }

  function findIgInboxLeftHeader(mount) {
    if (mount.querySelector('[data-igt-left-header="true"]')) return null;

    // Exact match: header row holding both <h2> (own IG handle) and svg[aria-label="新訊息"/"New message"]
    const composeSvg = mount.querySelector(
      'svg[aria-label="新訊息"], svg[aria-label="New message"], svg[aria-label="New Message"]'
    );
    if (!composeSvg) return null;

    let cur = composeSvg.parentElement;
    for (let i = 0; i < 8 && cur && cur !== mount; i++) {
      if (cur.querySelector("h2") && !cur.querySelector("input") && !cur.querySelector('[role="list"]')) {
        const r = cur.getBoundingClientRect();
        if (r.height >= 36 && r.height <= 110 && r.width <= 520) {
          return cur;
        }
      }
      cur = cur.parentElement;
    }
    return null;
  }

  function mountOrUpdateFakeLeftHeader(headerContainer) {
    if (!headerContainer) return;
    headerContainer.setAttribute("data-igt-left-header", "true");

    let fake = headerContainer.querySelector(":scope > .igt-fake-left-header");
    if (!fake) {
      fake = document.createElement("div");
      fake.className = "igt-fake-left-header";
      headerContainer.appendChild(fake);

      fake.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-fui-action]");
        if (!btn) return;
        const action = btn.getAttribute("data-fui-action");
        if (action === "compose") {
          // Click IG's real "新訊息" button underneath
          const realBtn = headerContainer
            .querySelector('svg[aria-label="新訊息"], svg[aria-label="New message"], svg[aria-label="New Message"]')
            ?.closest('[role="button"], button');
          realBtn?.click();
        } else if (action === "filter") {
          // Toggle IG's hidden search input just like real Teams' filter button
          const html = document.documentElement;
          const isOpen = html.getAttribute("data-igt-show-filter") === "on";
          if (isOpen) {
            html.removeAttribute("data-igt-show-filter");
          } else {
            html.setAttribute("data-igt-show-filter", "on");
            setTimeout(() => {
              const igSearch = document.querySelector('input[name="searchInput"], input[placeholder*="搜尋"], input[placeholder*="Search"]');
              igSearch?.focus();
            }, 30);
          }
        } else if (action === "more") {
          switchTheme();
        }
      });
    }

    fake.innerHTML = getFakeLeftHeaderHtml();
  }

  /* ========================================================================
     Authentic Teams 2.0 Filter Pills + Copilot + 快速檢視 + 聊天 Folder
     (and Outlook 焦點 / 其他 Tabs in Outlook mode)
     ======================================================================== */
  function findIgInboxSubheader(mount) {
    const pagelet = mount.querySelector('[data-pagelet="IGDInboxThreadListScrollableAreaPagelet"]');
    if (!pagelet) return null;
    const existing = pagelet.querySelector('[data-igt-inbox-subheader="true"]');
    if (existing) return existing;

    const h1 = pagelet.querySelector("h1");
    if (h1 && h1.parentElement && h1.parentElement !== pagelet) {
      return h1.parentElement;
    }
    return null;
  }

  function getInboxSubheaderHtml() {
    if (isOutlook()) {
      return `
        <div class="igt-outlook-tabs">
          <div class="igt-ol-tab-group">
            <button type="button" class="igt-ol-tab active" data-ol-tab="focused">焦點</button>
            <button type="button" class="igt-ol-tab" data-ol-tab="other">其他</button>
          </div>
          <button type="button" class="igt-ol-tab" data-ol-tab="requests" title="陌生訊息">篩選 ▾</button>
        </div>
      `;
    }

    return `
      <div class="igt-filter-pills" role="toolbar" aria-label="篩選選項">
        <button type="button" class="igt-filter-pill" data-pill="unread" aria-pressed="false">未讀取</button>
        <button type="button" class="igt-filter-pill" data-pill="channels" aria-pressed="false">頻道</button>
        <button type="button" class="igt-filter-pill" data-pill="chats" aria-pressed="true">聊天</button>
      </div>

      <button type="button" class="igt-tree-item" data-tree-action="copilot">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M7.5 6h5.5a3 3 0 0 1 2.9 3.7l-1.3 5.1a3 3 0 0 1-2.9 2.2H6.2a3 3 0 0 1-2.9-3.7l1.3-5.1A3 3 0 0 1 7.5 6z"/>
          <path d="M15.8 9.2h2a3 3 0 0 1 2.9 3.7l-1.1 4.4a3 3 0 0 1-2.9 2.2h-4.8a3 3 0 0 1-2.7-1.7"/>
        </svg>
        <span>Copilot</span>
      </button>

      <button type="button" class="igt-tree-folder-btn" data-folder="quick" aria-expanded="true">
        <svg class="igt-tree-chevron" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="4.5 2.5 8 6 4.5 9.5"/>
        </svg>
        <span>快速檢視</span>
      </button>

      <div class="igt-tree-children" data-folder-body="quick">
        <button type="button" class="igt-tree-item indent" data-tree-action="mentions">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="10" cy="10" r="3"/>
            <path d="M13 10v1.2a2 2 0 0 0 4 0V10a7 7 0 1 0-3.2 5.9"/>
          </svg>
          <span>提及</span>
        </button>

        <button type="button" class="igt-tree-item indent" data-tree-action="drafts">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="3" y1="4.5" x2="10.5" y2="4.5"/>
            <line x1="3" y1="8" x2="8.5" y2="8"/>
            <line x1="3" y1="11.5" x2="6.5" y2="11.5"/>
            <path d="M14.2 3.8a1.5 1.5 0 0 1 2.1 2.1L8.8 13.4l-2.8.8.8-2.8z"/>
          </svg>
          <span>草稿</span>
          <span class="igt-tree-new-badge">新增</span>
        </button>
      </div>

      <hr class="igt-tree-hr" />

      <button type="button" class="igt-tree-folder-btn" data-folder="chats" aria-expanded="true">
        <svg class="igt-tree-chevron" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="4.5 2.5 8 6 4.5 9.5"/>
        </svg>
        <span>聊天</span>
      </button>
    `;
  }

  function mountOrUpdateInboxSubheader(container) {
    if (!container) return;
    const themeSig = settings.theme || "teams";
    container.setAttribute("data-igt-inbox-subheader", "true");
    if (container.getAttribute("data-igt-sub-theme") === themeSig && container.querySelector(":scope > .igt-left-tree-shell")) {
      return;
    }
    container.setAttribute("data-igt-sub-theme", themeSig);

    let shell = container.querySelector(":scope > .igt-left-tree-shell");
    if (!shell) {
      shell = document.createElement("div");
      shell.className = "igt-left-tree-shell";
      container.appendChild(shell);

      shell.addEventListener("click", (e) => {
        // Collapsible folder toggle (快速檢視)
        const folderBtn = e.target.closest("button[data-folder]");
        if (folderBtn) {
          const name = folderBtn.getAttribute("data-folder");
          const body = shell.querySelector(`[data-folder-body="${name}"]`);
          if (body) {
            const expanded = folderBtn.getAttribute("aria-expanded") !== "false";
            folderBtn.setAttribute("aria-expanded", expanded ? "false" : "true");
            body.classList.toggle("collapsed", expanded);
          }
          return;
        }

        // Filter pills (未讀取 / 頻道 / 聊天)
        const pill = e.target.closest("button[data-pill]");
        if (pill) {
          const mode = pill.getAttribute("data-pill");
          const wasPressed = pill.getAttribute("aria-pressed") === "true";
          shell.querySelectorAll("button[data-pill]").forEach((b) => b.setAttribute("aria-pressed", "false"));
          if (!wasPressed) {
            pill.setAttribute("aria-pressed", "true");
            if (mode === "unread") {
              document.documentElement.setAttribute("data-igt-filter", "unread");
            } else {
              document.documentElement.removeAttribute("data-igt-filter");
            }
          } else {
            document.documentElement.removeAttribute("data-igt-filter");
          }
          return;
        }

        // Outlook tabs & Requests link shortcut
        const olTab = e.target.closest("button[data-ol-tab]");
        if (olTab) {
          const tab = olTab.getAttribute("data-ol-tab");
          if (tab === "requests") {
            container.querySelector('a[href="/direct/requests/"]')?.click();
          } else {
            shell.querySelectorAll("button[data-ol-tab]").forEach((b) => b.classList.remove("active"));
            olTab.classList.add("active");
          }
          return;
        }

        // "提及" opens IG requests if user ever wants it; otherwise visual only
        const treeBtn = e.target.closest("button[data-tree-action]");
        if (treeBtn && treeBtn.getAttribute("data-tree-action") === "mentions") {
          container.querySelector('a[href="/direct/requests/"]')?.click();
        }
      });
    }

    shell.innerHTML = getInboxSubheaderHtml();
  }

  /* ========================================================================
     Authentic Teams Fluent UI Right Chat Header (and Outlook Reading Header)
     ======================================================================== */
  function findIgChatHeader(mount) {
    const infoSvg = mount.querySelector(
      'svg[aria-label="對話資料"], svg[aria-label="Conversation information"], svg[aria-label="Thread details"], svg[aria-label="語音通話"], svg[aria-label="Audio call"]'
    );
    if (!infoSvg) return null;

    let cur = infoSvg.parentElement;
    for (let i = 0; i < 10 && cur && cur !== mount; i++) {
      if (
        cur.querySelector("h2") &&
        !cur.querySelector('[role="grid"]') &&
        !cur.querySelector('[role="textbox"]') &&
        !cur.querySelector('[data-pagelet="IGDMessagesList"]') &&
        !cur.closest('[data-pagelet="IGDInboxThreadListScrollableAreaPagelet"]')
      ) {
        const r = cur.getBoundingClientRect();
        if (r.height >= 40 && r.height <= 120 && r.width > 240) {
          return cur;
        }
      }
      cur = cur.parentElement;
    }
    return null;
  }

  function extractChatHeaderRealName(headerEl) {
    const titled = headerEl.querySelector("h2 span[title]");
    if (titled) {
      return (titled.getAttribute("data-igt-orig-title") || titled.getAttribute("title") || titled.textContent || "").trim();
    }
    const h2 = headerEl.querySelector("h2");
    return h2 ? (h2.textContent || "").trim() : "";
  }

  function getFakeChatHeaderHtml(displayName, avatarCssUrl) {
    const safeName = escapeXml(displayName || "Team Member");

    if (isOutlook()) {
      return `
        <div class="igt-ch-left">
          <div class="igt-ch-avatar-wrap">
            <div class="igt-ch-avatar-img" style="background-image: ${avatarCssUrl};"></div>
          </div>
          <span class="igt-ch-name" title="${safeName}">${safeName}</span>
          <span class="igt-ol-subject">RE: 每週專案進度同步</span>
        </div>
        <div role="toolbar" aria-label="郵件動作" class="igt-ch-toolbar">
          <button type="button" class="igt-fui-btn" data-ch-action="audio" title="回覆">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="8 5 4 9 8 13"/>
              <path d="M4 9h8.5a4 4 0 0 1 4 4v2"/>
            </svg>
          </button>
          <button type="button" class="igt-fui-btn" data-ch-action="info" title="郵件詳細資料">
            <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <circle cx="5" cy="10" r="1.25"/><circle cx="10" cy="10" r="1.25"/><circle cx="15" cy="10" r="1.25"/>
            </svg>
          </button>
        </div>
      `;
    }

    return `
      <div class="igt-ch-left">
        <div class="igt-ch-avatar-wrap">
          <div class="igt-ch-avatar-img" style="background-image: ${avatarCssUrl};"></div>
          <div class="igt-ch-presence" title="有空">
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
              <circle cx="5" cy="5" r="5" fill="currentColor"/>
              <polyline points="3 5.1 4.4 6.5 7.2 3.6" fill="none" stroke="#1f1f1f" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>
        </div>
        <span class="igt-ch-name" title="${safeName}">${safeName}</span>
        <div role="tablist" aria-label="索引標籤" class="igt-ch-tabs">
          <button type="button" role="tab" class="igt-ch-tab active" aria-selected="true">聊天</button>
          <button type="button" role="tab" class="igt-ch-tab" aria-selected="false">已共用</button>
          <button type="button" role="tab" class="igt-ch-tab" aria-selected="false">備註</button>
          <button type="button" role="tab" class="igt-ch-tab" aria-selected="false">重點回顧</button>
          <button type="button" role="tab" class="igt-ch-tab" aria-selected="false">+其他 4</button>
          <button type="button" role="tab" class="igt-ch-tab igt-ch-tab-add" aria-label="新增索引標籤" title="新增索引標籤">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" aria-hidden="true">
              <rect x="2.5" y="2.5" width="11" height="11" rx="2.2"/>
              <line x1="8" y1="5" x2="8" y2="11"/><line x1="5" y1="8" x2="11" y2="8"/>
            </svg>
          </button>
        </div>
      </div>

      <div role="toolbar" aria-label="聊天動作" class="igt-ch-toolbar">
        <div class="igt-ch-call-split">
          <button type="button" class="igt-fui-btn" data-ch-action="audio" aria-label="語音通話" title="語音通話">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5.5 3.5h2.2l1.1 2.8-1.4 1.3a9.5 9.5 0 0 0 5 5l1.3-1.4 2.8 1.1v2.2a1.5 1.5 0 0 1-1.6 1.5A12.5 12.5 0 0 1 4 5.1 1.5 1.5 0 0 1 5.5 3.5z"/>
            </svg>
          </button>
          <button type="button" class="igt-fui-btn" data-ch-action="video" aria-label="其他通話選項" title="視訊 / 其他通話選項">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="5 8 10 13 15 8"/>
            </svg>
          </button>
        </div>

        <button type="button" class="igt-fui-btn" data-ch-action="info" aria-label="新增人員與代理程式" title="參與者 / 對話資料">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="7.5" cy="6.2" r="2.6"/>
            <path d="M2.5 15.5c.4-2.6 2.4-4.2 5-4.2s4.6 1.6 5 4.2"/>
            <line x1="15.5" y1="8.5" x2="15.5" y2="13.5"/><line x1="13" y1="11" x2="18" y2="11"/>
          </svg>
        </button>

        <div class="igt-ch-divider" role="separator"></div>

        <button type="button" class="igt-fui-btn" data-ch-action="search" aria-label="在聊天中尋找" title="在聊天中尋找">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
            <circle cx="9" cy="9" r="5.2"/><line x1="12.9" y1="12.9" x2="17" y2="17"/>
          </svg>
        </button>

        <button type="button" class="igt-fui-btn" data-ch-action="info" aria-label="其他聊天選項" title="其他聊天選項">
          <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <circle cx="5" cy="10" r="1.25"/><circle cx="10" cy="10" r="1.25"/><circle cx="15" cy="10" r="1.25"/>
          </svg>
        </button>
      </div>
    `;
  }

  function mountOrUpdateFakeChatHeader(headerEl) {
    if (!headerEl) return;
    const realName = extractChatHeaderRealName(headerEl);
    if (realName) discoveredRealNames.add(realName);

    const displayName = settings.disguiseNames
      ? (resolveFakeName(realName) || realName)
      : realName;
    const avatarUrl = getAvatarCssUrl(realName || "member", displayName || realName);
    const sig = `${settings.theme}|${settings.avatarMode}|${displayName}`;

    headerEl.setAttribute("data-igt-chat-header", "true");
    if (headerEl.getAttribute("data-igt-chat-header-sig") === sig && headerEl.querySelector(":scope > .igt-fake-chat-header")) {
      return;
    }
    headerEl.setAttribute("data-igt-chat-header-sig", sig);

    let fake = headerEl.querySelector(":scope > .igt-fake-chat-header");
    if (!fake) {
      fake = document.createElement("div");
      fake.className = "igt-fake-chat-header";
      headerEl.appendChild(fake);

      fake.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-ch-action]");
        if (!btn) return;
        const action = btn.getAttribute("data-ch-action");
        if (action === "audio") {
          headerEl.querySelector('svg[aria-label="語音通話"], svg[aria-label="Audio call"]')?.closest('[role="button"], button')?.click();
        } else if (action === "video") {
          headerEl.querySelector('svg[aria-label="視訊通話"], svg[aria-label="Video call"]')?.closest('[role="button"], button')?.click();
        } else if (action === "info") {
          headerEl.querySelector('svg[aria-label="對話資料"], svg[aria-label="Conversation information"], svg[aria-label="Thread details"]')?.closest('[role="button"], button')?.click();
        } else if (action === "search") {
          const html = document.documentElement;
          html.setAttribute("data-igt-show-filter", "on");
          setTimeout(() => {
            document.querySelector('input[name="searchInput"]')?.focus();
          }, 30);
        }
      });
    }

    fake.innerHTML = getFakeChatHeaderHtml(displayName, avatarUrl);
  }

  function getFirstCandidateNameSpan(row) {
    // Priority 1: Exact IG Direct thread list contact span (<span title="Display Name">Display Name</span>)
    const titledSpan = row.querySelector("span[title]");
    if (titledSpan && titledSpan.childElementCount === 0) {
      const real = (titledSpan.getAttribute("data-igt-orig-title") || titledSpan.getAttribute("title") || titledSpan.textContent || "").trim();
      if (real) {
        return { el: titledSpan, text: real };
      }
    }

    // Priority 2: Fallback for chat header / non-titled spans
    const nodes = row.querySelectorAll("span, a, h1, h2");
    for (const el of nodes) {
      if (el.childElementCount > 0) continue;
      const text = (el.textContent || "").trim();
      if (isLikelyPersonName(text)) {
        return { el, text };
      }
    }
    return null;
  }

  function containsMessagesHeading(el) {
    const nodes = el.querySelectorAll("span, h1, h2, a, div[role='tab']");
    for (const n of nodes) {
      if (n.childElementCount > 0) continue;
      const t = (n.textContent || "").trim();
      if (t && MESSAGES_HEADER_RE.test(t)) return true;
    }
    return false;
  }

  function climbToNotesTrayWrapper(startEl, mount) {
    let candidate = startEl;
    let best = null;
    for (let i = 0; i < 12 && candidate && candidate !== mount && candidate !== document.body; i++) {
      if (
        candidate.matches('[role="main"]') ||
        candidate.querySelector('[role="textbox"], [role="grid"], [role="list"], [role="listitem"], [aria-label="聊天室"], [aria-label="Chats"]') ||
        candidate.querySelector("input") ||
        containsMessagesHeading(candidate)
      ) {
        break;
      }
      const rect = candidate.getBoundingClientRect();
      if (rect.height >= 60 && rect.height <= 265 && rect.width >= 100 && rect.width <= 560) {
        best = candidate;
      }
      candidate = candidate.parentElement;
    }
    return best;
  }

  // Scoped IG Notes (便利貼) detector — strictly inside Inbox so chat carousels are NEVER affected
  function findNotesTrayElement(mount) {
    if (mount.querySelector('[data-igt-notes-tray="true"]')) return null;

    const inboxPagelet = mount.querySelector('[data-pagelet="IGDInboxThreadListScrollableAreaPagelet"]');
    if (!inboxPagelet) return null;

    const presList = inboxPagelet.querySelectorAll('div[role="presentation"] > div > ul');
    for (const ul of presList) {
      const wrapper = climbToNotesTrayWrapper(ul.parentElement, inboxPagelet);
      if (wrapper) return wrapper;
    }
    return null;
  }

  function runSingleScanPass() {
    if (!disguiseActive || document.hidden) return;
    const mount = document.querySelector('body > div[id^="mount_"]');
    if (!mount) return;

    const startTime = performance.now();
    let hitBudget = false;
    const pendingNameWrites = [];
    const pendingSubWrites = [];
    const pendingAvatarWrites = [];
    const pendingBubbleWrites = [];
    const pendingSurfaceWrites = [];
    const pendingFitVhWrites = [];
    let composerTarget = null;
    let notesTrayTarget = null;
    let emptyStateTarget = null;
    let clearEmptyStates = false;
    let leftHeaderTarget = null;
    let inboxSubheaderTarget = null;
    let chatHeaderTarget = null;

    // Prevent browser focus-scroll from shifting fixed mount off-alignment
    if (window.scrollY !== 0 || window.scrollX !== 0) {
      window.scrollTo(0, 0);
    }
    if (mount.scrollTop !== 0) {
      mount.scrollTop = 0;
    }

    // ------------------------------------------------------------------
    // PHASE 1: READ ONLY (strictly time-budgeted, WeakSet-deduplicated)
    // ------------------------------------------------------------------

    // 1-PRE. Fit any deep 100vh ancestors above IGDMessagesList / Inbox list to calc(100dvh - 48px)
    // so the bottom message composer box is NEVER pushed off-screen!
    const availH = window.innerHeight - 48;
    const vhAnchors = [
      mount.querySelector('[data-pagelet="IGDMessagesList"]'),
      mount.querySelector('[data-pagelet="IGDInboxThreadListScrollableAreaPagelet"]')
    ];
    const seenAnc = new Set();
    for (const anchor of vhAnchors) {
      let cur = anchor ? anchor.parentElement : null;
      for (let i = 0; i < 16 && cur && cur !== mount && cur !== document.body; i++) {
        if (!seenAnc.has(cur)) {
          seenAnc.add(cur);
          if (!cur.hasAttribute("data-igt-fit-vh")) {
            const h = cur.getBoundingClientRect().height;
            if (h > availH + 6) {
              pendingFitVhWrites.push(cur);
            }
          }
        }
        cur = cur.parentElement;
      }
    }

    // 1A. Hide IG Notes (便利貼) tray
    if (settings.hideNotes) {
      notesTrayTarget = findNotesTrayElement(mount);
    }

    // 1B. Fix any leaked white Light-Mode backgrounds on primary panels
    const majorPanels = mount.querySelectorAll('section, main, [role="main"], [role="navigation"], [role="list"]');
    for (const panel of majorPanels) {
      if (scannedSurfaces.has(panel)) continue;
      scannedSurfaces.add(panel);
      const cs = getComputedStyle(panel);
      if (isLightRgb(cs.backgroundColor)) {
        const isMain = Boolean(panel.matches('[role="main"], main') || panel.closest('[role="main"]'));
        pendingSurfaceWrites.push({ el: panel, kind: isMain ? "chat" : "list" });
      }
    }

    const listEl = mount.querySelector('[data-pagelet="IGDInboxThreadListScrollableAreaPagelet"], [role="list"]');
    if (listEl) {
      let p = listEl.parentElement;
      for (let i = 0; i < 4 && p && p !== mount; i++) {
        if (!scannedSurfaces.has(p)) {
          scannedSurfaces.add(p);
          if (isLightRgb(getComputedStyle(p).backgroundColor)) {
            pendingSurfaceWrites.push({ el: p, kind: "list" });
          }
        }
        p = p.parentElement;
      }
    }

    // 1C. Empty Inbox State ("你的訊息" / "Your messages") — ALWAYS clear when a chat is open!
    const mainEl = mount.querySelector('[role="main"]');
    const textbox = mainEl ? mainEl.querySelector('[role="textbox"]') : null;
    if (textbox) {
      clearEmptyStates = true;
    } else if (mainEl) {
      const spans = mainEl.querySelectorAll("span, h1, h2");
      for (const sp of spans) {
        if (sp.childElementCount > 0) continue;
        if (EMPTY_INBOX_RE.test((sp.textContent || "").trim())) {
          const box = sp.parentElement?.parentElement || mainEl;
          if (!box.hasAttribute("data-igt-empty-state")) {
            emptyStateTarget = box;
          }
          break;
        }
      }
    }

    // 1D. Composer box
    if (textbox && !textbox.dataset.igtComposerChecked) {
      let parent = textbox.parentElement;
      for (let i = 0; i < 5 && parent; i++) {
        const style = getComputedStyle(parent);
        if (parseFloat(style.borderRadius) >= 12 || parseFloat(style.borderWidth) > 0) {
          composerTarget = parent;
          break;
        }
        parent = parent.parentElement;
      }
      textbox.dataset.igtComposerChecked = "1";
    }

    // 1E. Thread list items (re-verify text cheaply in case React recycled virtualized rows!)
    const rows = mount.querySelectorAll(
      '[data-pagelet="IGDInboxThreadListScrollableAreaPagelet"] [role="button"], [role="listitem"], [role="list"] [role="button"]'
    );
    for (const row of rows) {
      if (performance.now() - startTime > FRAME_BUDGET_MS) { hitBudget = true; break; }
      if (row.closest('[data-igt-notes-tray="true"], div[role="presentation"][data-interactable*="click"]')) {
        continue;
      }

      const nameHit = getFirstCandidateNameSpan(row);
      if (nameHit && scannedRows.has(row)) {
        if (nameHit.el.getAttribute("data-igt-real-name") === nameHit.text) {
          continue;
        }
      }

      const imgs = row.querySelectorAll("img");
      if (imgs.length === 0) continue;

      const avatarImgs = [];
      for (const img of imgs) {
        if (isAvatarImgFast(img)) avatarImgs.push(img);
      }
      if (avatarImgs.length === 0) {
        scannedRows.add(row);
        continue;
      }

      let detectedRealName = "";
      if (nameHit) {
        detectedRealName = nameHit.text;
        discoveredRealNames.add(detectedRealName);
        const fakeName = resolveFakeName(detectedRealName);
        const cs = nameHit.el.hasAttribute("data-igt-orig-saved") ? null : getComputedStyle(nameHit.el);
        pendingNameWrites.push({
          el: nameHit.el,
          realName: detectedRealName,
          fakeName,
          fs: cs ? (cs.fontSize || "14px") : "",
          lh: cs ? (cs.lineHeight === "normal" ? "1.35" : cs.lineHeight) : "",
          fw: cs ? (cs.fontWeight || "600") : "",
          isSectionHeader: false
        });
      }

      for (const img of avatarImgs) {
        scannedImgs.add(img);
        const altName = extractNameFromAlt(img.getAttribute("alt"));
        const keyName = altName || detectedRealName;
        const fakeName = keyName ? (resolveFakeName(keyName) || keyName) : "";
        pendingAvatarWrites.push({
          img,
          seed: keyName || img.src || "member",
          fakeName
        });
      }

      scannedRows.add(row);
    }

    // 1F. Replace IG's top-left username header, inbox subheader (filter pills + tree) AND right chat header
    if (performance.now() - startTime < FRAME_BUDGET_MS) {
      leftHeaderTarget = findIgInboxLeftHeader(mount);
      inboxSubheaderTarget = findIgInboxSubheader(mount);
      chatHeaderTarget = findIgChatHeader(mount);
    }

    // 1G. Remaining avatars (e.g., incoming message avatars inside chat)
    if (performance.now() - startTime < FRAME_BUDGET_MS) {
      const allImgs = mount.querySelectorAll("img");
      for (const img of allImgs) {
        if (performance.now() - startTime > FRAME_BUDGET_MS) { hitBudget = true; break; }
        if (scannedImgs.has(img)) continue;
        scannedImgs.add(img);
        if (!isAvatarImgFast(img)) continue;

        const altName = extractNameFromAlt(img.getAttribute("alt"));
        const seed = altName || img.src || "member";
        const fakeName = altName ? (resolveFakeName(altName) || altName) : "";
        pendingAvatarWrites.push({ img, seed, fakeName });
      }
    }

    // 1H. Message bubbles & reply labels inside [data-pagelet="IGDMessagesList"]
    const messagesList = mount.querySelector('[data-pagelet="IGDMessagesList"]');
    const chatPane = messagesList || (mainEl && mainEl.querySelector('[role="grid"]')) || mainEl;
    if (chatPane && performance.now() - startTime < FRAME_BUDGET_MS) {
      const paneRect = chatPane.getBoundingClientRect();
      const paneMidX = paneRect.left + paneRect.width * 0.5;

      // Exact message bubble targeting: [role="article"] [role="presentation"]
      const articles = chatPane.querySelectorAll('[role="article"]');
      for (const art of articles) {
        if (performance.now() - startTime > FRAME_BUDGET_MS) { hitBudget = true; break; }
        const bubble = art.querySelector('[role="presentation"]');
        if (!bubble || scannedBubbles.has(bubble)) continue;
        scannedBubbles.add(bubble);

        if (bubble.hasAttribute("data-igt-bubble")) continue;
        const bRect = bubble.getBoundingClientRect();
        if (bRect.width === 0 || bRect.height === 0) continue;

        const cs = getComputedStyle(bubble);
        const bg = cs.backgroundColor || "";
        const bgImg = cs.backgroundImage || "";
        // Skip transparent sticker/emoji-only wrappers
        if (!bgImg.includes("gradient") && (!bg || bg === "rgba(0, 0, 0, 0)" || bg === "transparent")) {
          continue;
        }
        const isRightSide = bRect.left + bRect.width / 2 > paneMidX;
        const isOutgoing = isRightSide || bgImg.includes("gradient") || isBlueOrAccentRgb(bg);
        pendingBubbleWrites.push({ el: bubble, type: isOutgoing ? "outgoing" : "incoming" });
      }

      // Disguise "你回覆了XXX" / "XXX已回覆你" labels inside IGDMessagesList
      if (messagesList && performance.now() - startTime < FRAME_BUDGET_MS) {
        const replySpans = messagesList.querySelectorAll('span[dir="auto"]');
        for (const sp of replySpans) {
          if (performance.now() - startTime > FRAME_BUDGET_MS) break;
          if (sp.childElementCount > 0 || sp.hasAttribute("data-igt-fake-name")) continue;
          const t = (sp.textContent || "").trim();
          if (!t || t.length > 50) continue;
          let m = /^你回覆了(.+)$/.exec(t);
          if (m) {
            const fake = resolveFakeName(m[1].trim());
            if (fake) {
              pendingNameWrites.push({
                el: sp, realName: t, fakeName: `你回覆了 ${fake}`,
                fs: "12px", lh: "16px", fw: "400", isSectionHeader: false
              });
            }
            continue;
          }
          m = /^(.+)已回覆你$/.exec(t);
          if (m) {
            const fake = resolveFakeName(m[1].trim());
            if (fake) {
              pendingNameWrites.push({
                el: sp, realName: t, fakeName: `${fake} 已回覆你`,
                fs: "12px", lh: "16px", fw: "400", isSectionHeader: false
              });
            }
          }
        }
      }
    }

    // ------------------------------------------------------------------
    // PHASE 2: WRITE ONLY (zero reads -> zero layout thrashing!)
    // ------------------------------------------------------------------
    isApplyingOwnDom = true;
    try {
      if (notesTrayTarget) {
        notesTrayTarget.setAttribute("data-igt-notes-tray", "true");
      }

      if (leftHeaderTarget) {
        mountOrUpdateFakeLeftHeader(leftHeaderTarget);
      }

      if (inboxSubheaderTarget) {
        mountOrUpdateInboxSubheader(inboxSubheaderTarget);
      }

      if (chatHeaderTarget) {
        mountOrUpdateFakeChatHeader(chatHeaderTarget);
      }

      if (clearEmptyStates) {
        mount.querySelectorAll('[data-igt-empty-state="true"]').forEach((el) => {
          el.removeAttribute("data-igt-empty-state");
        });
      } else if (emptyStateTarget) {
        emptyStateTarget.setAttribute("data-igt-empty-state", "true");
      }

      if (composerTarget) {
        composerTarget.setAttribute("data-igt-composer", "true");
      }

      for (const el of pendingFitVhWrites) {
        el.setAttribute("data-igt-fit-vh", "true");
      }

      for (const item of pendingSurfaceWrites) {
        item.el.setAttribute("data-igt-dark-surface", item.kind);
      }

      for (const item of pendingNameWrites) {
        const { el, realName, fakeName, fs, lh, fw, isSectionHeader } = item;
        if (!el.hasAttribute("data-igt-orig-saved")) {
          el.style.setProperty("--igt-orig-fs", fs);
          el.style.setProperty("--igt-orig-lh", lh);
          el.style.setProperty("--igt-orig-fw", fw);
          if (el.hasAttribute("title") && !el.hasAttribute("data-igt-orig-title")) {
            el.setAttribute("data-igt-orig-title", el.getAttribute("title") || "");
          }
          el.setAttribute("data-igt-orig-saved", "1");
        }
        if (isSectionHeader) el.setAttribute("data-igt-section-header", "1");
        el.setAttribute("data-igt-real-name", realName);
        if (fakeName) {
          el.setAttribute("data-igt-fake-name", fakeName);
          if (el.hasAttribute("title")) el.setAttribute("title", fakeName);
        } else {
          el.removeAttribute("data-igt-fake-name");
          if (el.hasAttribute("data-igt-orig-title")) {
            el.setAttribute("title", el.getAttribute("data-igt-orig-title") || "");
          }
        }
      }

      for (const item of pendingSubWrites) {
        item.el.setAttribute("data-igt-fake-sub", item.label);
      }

      for (const item of pendingAvatarWrites) {
        const { img, seed, fakeName } = item;
        const cssUrl = getAvatarCssUrl(seed, fakeName);
        img.setAttribute("data-igt-avatar-fake", "true");
        img.setAttribute("data-igt-avatar-seed", seed);
        if (fakeName) img.setAttribute("data-igt-avatar-name", fakeName);
        img.style.setProperty("--igt-avatar-url", cssUrl);
      }

      for (const item of pendingBubbleWrites) {
        item.el.setAttribute("data-igt-bubble", item.type);
      }
    } finally {
      isApplyingOwnDom = false;
    }

    if (hitBudget) {
      scheduleScan();
    }
  }

  function scheduleScan() {
    if (!disguiseActive || scanTimer !== null) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      runSingleScanPass();
    }, SCAN_DEBOUNCE_MS);
  }

  function refreshExistingDisguisedNodes() {
    avatarSvgCache.clear();

    isApplyingOwnDom = true;
    try {
      document.querySelectorAll('[data-igt-left-header="true"]').forEach((hdr) => {
        mountOrUpdateFakeLeftHeader(hdr);
      });

      document.querySelectorAll('[data-igt-inbox-subheader="true"]').forEach((sub) => {
        sub.removeAttribute("data-igt-sub-theme");
        mountOrUpdateInboxSubheader(sub);
      });

      document.querySelectorAll('[data-igt-chat-header="true"]').forEach((hdr) => {
        hdr.removeAttribute("data-igt-chat-header-sig");
        mountOrUpdateFakeChatHeader(hdr);
      });

      document.querySelectorAll("[data-igt-real-name]").forEach((el) => {
        const real = el.getAttribute("data-igt-real-name") || "";
        if (el.hasAttribute("data-igt-section-header")) {
          el.setAttribute("data-igt-fake-name", getThemeHeaderLabel());
          return;
        }
        let nextFake = null;
        const r1 = /^你回覆了(.+)$/.exec(real);
        const r2 = /^(.+)已回覆你$/.exec(real);
        if (r1) {
          const f = resolveFakeName(r1[1].trim());
          nextFake = f ? `你回覆了 ${f}` : null;
        } else if (r2) {
          const f = resolveFakeName(r2[1].trim());
          nextFake = f ? `${f} 已回覆你` : null;
        } else {
          nextFake = resolveFakeName(real);
        }
        if (nextFake && settings.disguiseNames && disguiseActive) {
          el.setAttribute("data-igt-fake-name", nextFake);
          if (el.hasAttribute("title")) el.setAttribute("title", nextFake);
        } else {
          el.removeAttribute("data-igt-fake-name");
          if (el.hasAttribute("data-igt-orig-title")) {
            el.setAttribute("title", el.getAttribute("data-igt-orig-title") || "");
          }
        }
      });

      document.querySelectorAll("[data-igt-fake-sub]").forEach((el) => {
        el.setAttribute("data-igt-fake-sub", getThemeSubtitleLabel());
      });

      document.querySelectorAll('img[data-igt-avatar-fake="true"]').forEach((img) => {
        const seed = img.getAttribute("data-igt-avatar-seed") || img.src || "member";
        const isUrlSeed = /^https?:\/\//i.test(seed);
        const fakeName = isUrlSeed ? "" : (resolveFakeName(seed) || seed);
        img.style.setProperty("--igt-avatar-url", getAvatarCssUrl(seed, fakeName));
      });
    } finally {
      isApplyingOwnDom = false;
    }
  }

  /* ========================================================================
     Message Bridge for Popup ("讀取目前聊天室名單產生範本")
     ======================================================================== */
  function collectCurrentContactsForTemplate() {
    const contacts = [];
    const seen = new Set();

    const addContact = (rawName) => {
      const n = (rawName || "").trim();
      if (!n || seen.has(n.toLowerCase())) return;
      seen.add(n.toLowerCase());
      const customVal = customAliasMap.get(n.toLowerCase()) || customAliasMap.get(n.toLowerCase().replace(/^@/, "")) || "";
      contacts.push({
        real: n,
        custom: customVal,
        suggested: getAutoSuggestedName(n)
      });
    };

    // 1. Direct exact scan of IGDInboxThreadListScrollableAreaPagelet span[title]
    document
      .querySelectorAll('[data-pagelet="IGDInboxThreadListScrollableAreaPagelet"] [role="button"] span[title]')
      .forEach((sp) => {
        const n = sp.getAttribute("data-igt-orig-title") || sp.getAttribute("title") || sp.textContent;
        addContact(n);
      });

    // 2. Any already-tagged real names (e.g., opened chat header)
    document.querySelectorAll("[data-igt-real-name]:not([data-igt-section-header])").forEach((el) => {
      addContact(el.getAttribute("data-igt-real-name"));
    });

    // 3. Previously discovered names from scrolled rows
    for (const n of discoveredRealNames) {
      if (contacts.length >= 60) break;
      addContact(n);
    }

    return contacts;
  }

  chrome.runtime?.onMessage?.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === "GET_DETECTED_CONTACTS") {
      sendResponse({ contacts: collectCurrentContactsForTemplate() });
    }
  });

  /* ========================================================================
     Settings Sync, Theme Switching & Keyboard Shortcuts
     ======================================================================== */
  function toggleSetting(key) {
    settings[key] = !settings[key];
    chrome.storage?.local?.set({ [key]: settings[key] });
    refreshAll();
  }

  function switchTheme() {
    settings.theme = isOutlook() ? "teams" : "outlook";
    chrome.storage?.local?.set({ theme: settings.theme });
    refreshAll();
  }

  function toggleIdentityDisguise() {
    const currentlyOn = settings.disguiseNames || settings.avatarMode !== "off";
    const nextNames = !currentlyOn;
    const nextAvatar = currentlyOn ? "off" : "initials";
    settings.disguiseNames = nextNames;
    settings.avatarMode = nextAvatar;
    chrome.storage?.local?.set({
      disguiseNames: nextNames,
      avatarMode: nextAvatar
    });
    refreshAll();
  }

  function refreshAll() {
    customAliasMap = parseCustomNames(settings.customNames);
    applyHtmlAttributes();
    if (document.body) {
      buildOrUpdateShell();
    }
    updateTabDisguise();
    refreshExistingDisguisedNodes();
    scheduleScan();
  }

  function loadSettings() {
    if (!chrome.storage?.local) {
      refreshAll();
      return;
    }
    chrome.storage.local.get(DEFAULT_SETTINGS, (stored) => {
      settings = { ...DEFAULT_SETTINGS, ...stored };
      refreshAll();
    });
  }

  chrome.storage?.onChanged?.addListener((changes, area) => {
    if (area !== "local") return;
    for (const [k, v] of Object.entries(changes)) {
      settings[k] = v.newValue;
    }
    refreshAll();
  });

  window.addEventListener("keydown", (e) => {
    if (!e.altKey || !e.shiftKey) return;
    if (e.code === "KeyT") {
      e.preventDefault();
      toggleSetting("enabled");
    } else if (e.code === "KeyS") {
      e.preventDefault();
      switchTheme();
    } else if (e.code === "KeyN") {
      e.preventDefault();
      toggleIdentityDisguise();
    } else if (e.code === "KeyB") {
      e.preventDefault();
      toggleSetting("blurMedia");
    }
  });

  const observer = new MutationObserver(() => {
    if (isApplyingOwnDom) return;
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      headerDisguised = false;
      scannedRows = new WeakSet();
      scannedBubbles = new WeakSet();
      scannedSurfaces = new WeakSet();
      applyHtmlAttributes();
    }
    if (disguiseActive) {
      scheduleScan();
    }
  });

  setInterval(() => {
    if (document.hidden) return;
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      headerDisguised = false;
      scannedRows = new WeakSet();
      scannedBubbles = new WeakSet();
      scannedSurfaces = new WeakSet();
      applyHtmlAttributes();
      scheduleScan();
    }
    if (disguiseActive) {
      if (document.body && !document.getElementById("ig-teams-topbar")) {
        renderedShellTheme = "";
        buildOrUpdateShell();
      }
      updateTabDisguise();
    }
  }, 1500);

  function startObserver() {
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  function init() {
    loadSettings();
    if (document.body) {
      startObserver();
    } else {
      document.addEventListener("DOMContentLoaded", () => {
        startObserver();
        refreshAll();
      }, { once: true });
    }
  }

  init();
})();
