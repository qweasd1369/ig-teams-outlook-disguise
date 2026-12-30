const DEFAULT_SETTINGS = {
  enabled: true,
  theme: "teams",
  onlyDirect: true,
  disguiseTab: true,
  hideNotes: true,
  blurMedia: true,
  hideStoryRings: true,
  disguiseNames: true,
  nameMode: "template_plus_auto",
  nameStyle: "en",
  avatarMode: "initials",
  customNames: ""
};

const CHECKBOX_KEYS = [
  "enabled",
  "hideNotes",
  "disguiseTab",
  "disguiseNames",
  "blurMedia",
  "hideStoryRings",
  "onlyDirect"
];

const SELECT_KEYS = ["nameMode", "avatarMode"];

// Ordered map of realName (preserving original casing) -> { fake, suggested }
let contactEntries = new Map(); // lowerKey -> { real, fake, suggested }
let liveSaveTimer = null;

function renderThemeButtons(theme) {
  const isOutlook = theme === "outlook";
  document.body.setAttribute("data-theme", isOutlook ? "outlook" : "teams");
  document.getElementById("themeTeams")?.classList.toggle("active-teams", !isOutlook);
  document.getElementById("themeOutlook")?.classList.toggle("active-outlook", isOutlook);
}

function showStatus(text) {
  const statusEl = document.getElementById("saveStatus");
  if (!statusEl) return;
  statusEl.textContent = text;
  statusEl.classList.add("show");
  setTimeout(() => statusEl.classList.remove("show"), 1800);
}

function parseSavedAliases(rawText) {
  const map = new Map();
  for (const line of (rawText || "").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const m = trimmed.match(/^(.+?)\s*(?:=|＝|->|：)\s*(.+)$/);
    if (m) {
      const real = m[1].trim();
      const fake = m[2].trim();
      if (real && fake) {
        map.set(real.toLowerCase(), { real, fake, suggested: fake });
      }
    }
  }
  return map;
}

function serializeAliases() {
  const lines = [];
  for (const entry of contactEntries.values()) {
    const fake = (entry.fake || "").trim();
    if (entry.real && fake) {
      lines.push(`${entry.real} = ${fake}`);
    }
  }
  return lines.join("\n");
}

function persistAliases(message = "已即時套用！") {
  const serialized = serializeAliases();
  chrome.storage.local.set({ customNames: serialized }, () => {
    showStatus(message);
  });
}

function scheduleLivePersist() {
  clearTimeout(liveSaveTimer);
  liveSaveTimer = setTimeout(() => persistAliases("已自動套用"), 300);
}

function renderContactList() {
  const listEl = document.getElementById("contactList");
  const countEl = document.getElementById("detectedCount");
  if (!listEl) return;

  if (countEl) {
    countEl.textContent = contactEntries.size > 0 ? `共 ${contactEntries.size} 位對象` : "尚未偵測到";
  }

  if (contactEntries.size === 0) {
    listEl.innerHTML =
      `<div class="contact-empty">請先開啟 IG 聊天室頁面（/direct/inbox/），<br/>或點上方「重新偵測名單」 / 下方手動新增。</div>`;
    return;
  }

  listEl.innerHTML = "";
  for (const [key, entry] of contactEntries.entries()) {
    const row = document.createElement("div");
    row.className = "contact-row";

    const realLabel = document.createElement("div");
    realLabel.className = "contact-real";
    realLabel.textContent = entry.real;
    realLabel.title = entry.real;

    const arrow = document.createElement("div");
    arrow.className = "contact-arrow";
    arrow.textContent = "→";

    const input = document.createElement("input");
    input.type = "text";
    input.className = "contact-input";
    input.value = entry.fake || "";
    input.placeholder = entry.suggested ? `建議：${entry.suggested}` : "輸入偽裝名稱";
    input.addEventListener("input", () => {
      entry.fake = input.value;
      scheduleLivePersist();
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "contact-del";
    delBtn.title = "清除此人自訂名稱";
    delBtn.textContent = "×";
    delBtn.addEventListener("click", () => {
      if (entry.fake) {
        entry.fake = "";
        input.value = "";
      } else {
        contactEntries.delete(key);
        renderContactList();
      }
      persistAliases("已更新");
    });

    row.appendChild(realLabel);
    row.appendChild(arrow);
    row.appendChild(input);
    row.appendChild(delBtn);
    listEl.appendChild(row);
  }
}

function scanActiveIgTab(silent = false) {
  if (!chrome.tabs?.query) return;

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs && tabs[0];
    if (!tab?.id || !tab.url?.includes("instagram.com")) {
      if (!silent) showStatus("請先切到 IG 聊天室分頁");
      renderContactList();
      return;
    }

    chrome.tabs.sendMessage(tab.id, { type: "GET_DETECTED_CONTACTS" }, (res) => {
      if (chrome.runtime.lastError || !res || !Array.isArray(res.contacts)) {
        if (!silent) showStatus("請先重整 IG 頁面再偵測");
        renderContactList();
        return;
      }

      let added = 0;
      for (const item of res.contacts) {
        const key = item.real.toLowerCase();
        if (contactEntries.has(key)) {
          const existing = contactEntries.get(key);
          existing.suggested = item.suggested || existing.suggested;
          if (!existing.fake && item.custom) existing.fake = item.custom;
        } else {
          contactEntries.set(key, {
            real: item.real,
            fake: item.custom || "",
            suggested: item.suggested || ""
          });
          added++;
        }
      }

      renderContactList();
      if (!silent) {
        showStatus(added > 0 ? `偵測到 ${added} 位新對象！` : `已更新名單（共 ${contactEntries.size} 人）`);
      }
    });
  });
}

chrome.storage.local.get(DEFAULT_SETTINGS, (stored) => {
  renderThemeButtons(stored.theme || "teams");

  // Load previously saved custom aliases first
  contactEntries = parseSavedAliases(stored.customNames || "");
  renderContactList();
  // Automatically scan currently visible IG contacts when popup opens
  scanActiveIgTab(true);

  document.getElementById("themeTeams")?.addEventListener("click", () => {
    chrome.storage.local.set({ theme: "teams" });
    renderThemeButtons("teams");
  });

  document.getElementById("themeOutlook")?.addEventListener("click", () => {
    chrome.storage.local.set({ theme: "outlook" });
    renderThemeButtons("outlook");
  });

  CHECKBOX_KEYS.forEach((key) => {
    const el = document.getElementById(key);
    if (!el) return;
    el.checked = Boolean(stored[key]);
    el.addEventListener("change", () => {
      chrome.storage.local.set({ [key]: el.checked });
    });
  });

  SELECT_KEYS.forEach((key) => {
    const el = document.getElementById(key);
    if (!el) return;
    el.value = stored[key] || DEFAULT_SETTINGS[key];
    el.addEventListener("change", () => {
      chrome.storage.local.set({ [key]: el.value });
    });
  });

  document.getElementById("rescanBtn")?.addEventListener("click", () => {
    scanActiveIgTab(false);
  });

  document.getElementById("autoFillBtn")?.addEventListener("click", () => {
    let filled = 0;
    for (const entry of contactEntries.values()) {
      if (!entry.fake && entry.suggested) {
        entry.fake = entry.suggested;
        filled++;
      }
    }
    renderContactList();
    persistAliases(filled > 0 ? `已自動填入 ${filled} 位同事名！` : "全部皆已填寫");
  });

  document.getElementById("addManualBtn")?.addEventListener("click", () => {
    const realEl = document.getElementById("manualReal");
    const fakeEl = document.getElementById("manualFake");
    const real = (realEl?.value || "").trim();
    const fake = (fakeEl?.value || "").trim();
    if (!real) {
      showStatus("請輸入原本名稱");
      return;
    }
    contactEntries.set(real.toLowerCase(), {
      real,
      fake,
      suggested: fake || "Alex Chen (PM)"
    });
    if (realEl) realEl.value = "";
    if (fakeEl) fakeEl.value = "";
    renderContactList();
    persistAliases("已新增並套用！");
  });

  document.getElementById("saveAliases")?.addEventListener("click", () => {
    persistAliases("已儲存並套用！");
  });
});
