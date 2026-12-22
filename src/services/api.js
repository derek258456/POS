import { demoStore, resetDemoDb } from './demoStore.js';

const SETTINGS_KEY = 'snack_pos_settings_v1';

function parseEnvBool(val, fallback) {
  if (val === undefined || val === null || val === '') return fallback;
  const s = String(val).trim().toLowerCase();
  if (s === 'true' || s === '1') return true;
  if (s === 'false' || s === '0') return false;
  return fallback;
}

function getDefaultSettings() {
  const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};
  const envGasUrl = String(env.VITE_GAS_API_URL || '').trim();
  const envSheetUrl = String(env.VITE_GOOGLE_SHEET_URL || '').trim();
  const envDemoMode = parseEnvBool(env.VITE_DEMO_MODE, !envGasUrl);
  const envAutoSync = parseEnvBool(env.VITE_AUTO_SYNC, true);
  const envInterval = Number(env.VITE_AUTO_SYNC_INTERVAL_SEC);

  return {
    gasUrl: envGasUrl,
    sheetUrl: envSheetUrl,
    demoMode: envGasUrl ? envDemoMode : true,
    autoSync: envAutoSync,
    autoSyncIntervalSec:
      Number.isFinite(envInterval) && envInterval >= 5 && envInterval <= 120 ? envInterval : 10,
  };
}

export function loadSettings() {
  const defaults = getDefaultSettings();
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const intervalNum = Number(parsed.autoSyncIntervalSec);
      return {
        gasUrl: String(parsed.gasUrl || '').trim(),
        sheetUrl: String(parsed.sheetUrl || '').trim(),
        demoMode: parsed.demoMode !== undefined ? Boolean(parsed.demoMode) : !parsed.gasUrl,
        autoSync: parsed.autoSync !== undefined ? Boolean(parsed.autoSync) : defaults.autoSync,
        autoSyncIntervalSec:
          Number.isFinite(intervalNum) && intervalNum >= 5 && intervalNum <= 120
            ? intervalNum
            : defaults.autoSyncIntervalSec,
      };
    }
  } catch (err) {
    // 忽略讀取錯誤
  }
  return defaults;
}

export function saveSettings(nextSettings) {
  const prev = loadSettings();
  const intervalNum = Number(
    nextSettings.autoSyncIntervalSec !== undefined
      ? nextSettings.autoSyncIntervalSec
      : prev.autoSyncIntervalSec
  );
  const clean = {
    gasUrl: String(
      nextSettings.gasUrl !== undefined ? nextSettings.gasUrl : prev.gasUrl
    ).trim(),
    sheetUrl: String(
      nextSettings.sheetUrl !== undefined ? nextSettings.sheetUrl : prev.sheetUrl
    ).trim(),
    demoMode:
      nextSettings.demoMode !== undefined ? Boolean(nextSettings.demoMode) : prev.demoMode,
    autoSync:
      nextSettings.autoSync !== undefined ? Boolean(nextSettings.autoSync) : prev.autoSync,
    autoSyncIntervalSec:
      Number.isFinite(intervalNum) && intervalNum >= 5 && intervalNum <= 120 ? intervalNum : 10,
  };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(clean));
  return clean;
}

/**
 * 檢查 GAS Web App URL 格式，提供明確的繁體中文指引
 */
export function validateGasUrl(rawUrl) {
  const url = String(rawUrl || '').trim();
  if (!url) {
    return '請先輸入 Google Apps Script Web App 網址（結尾為 /exec）';
  }
  if (url.includes('docs.google.com/spreadsheets')) {
    return '您貼上的是「Google 試算表」網址，請改貼 Apps Script 部署後的 Web App 網址（格式為 https://script.google.com/macros/s/.../exec）';
  }
  if (!/^https:\/\/script\.google\.com\/macros\//i.test(url)) {
    return 'GAS 網址格式不正確，應以 https://script.google.com/macros/ 開頭並以 /exec 結尾';
  }
  if (/\/dev(\?|$)/i.test(url)) {
    return '您貼上的是測試版 /dev 網址，請改用「部署 > 新增部署作業」產生的 /exec 正式網址';
  }
  return '';
}

/**
 * 判斷目前是否應使用本機演示模式
 */
export function isUsingDemoMode(settings) {
  return Boolean(settings.demoMode || !settings.gasUrl);
}

/**
 * 發送 GAS GET 請求
 */
async function gasGet(gasUrl, action, extraParams = {}) {
  const separator = gasUrl.includes('?') ? '&' : '?';
  const queryParts = [`action=${encodeURIComponent(action)}`];
  Object.entries(extraParams).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      queryParts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
    }
  });
  queryParts.push(`_t=${Date.now()}`);
  const url = `${gasUrl}${separator}${queryParts.join('&')}`;

  const res = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`伺服器回應異常（HTTP ${res.status}）`);
  }

  let json;
  try {
    json = await res.json();
  } catch (e) {
    throw new Error('GAS 回傳格式非 JSON，請確認部署權限已設為「所有人（Anyone）」');
  }

  if (!json.ok) {
    throw new Error(json.error || 'Google Apps Script 處理失敗');
  }
  return json.data;
}

/**
 * 發送 GAS POST 請求
 * 規範：必須使用 Content-Type: text/plain;charset=utf-8 傳送 JSON 字串，
 * 以避免瀏覽器觸發 OPTIONS Preflight 導致 CORS 報錯。
 */
async function gasPost(gasUrl, action, payload = {}) {
  const res = await fetch(gasUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({ action, ...payload }),
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`伺服器回應異常（HTTP ${res.status}）`);
  }

  let json;
  try {
    json = await res.json();
  } catch (e) {
    throw new Error('GAS 回傳格式非 JSON，請確認部署網址是否正確且已授權存取');
  }

  if (!json.ok) {
    throw new Error(json.error || 'Google Apps Script 寫入失敗');
  }
  return json.data;
}

/**
 * 統一 API 介面：根據設定自動切換本機演示模式或真實 Google Apps Script 後端
 */
export const api = {
  resetDemoData() {
    return resetDemoDb();
  },

  async testConnection(gasUrl) {
    const trimmed = String(gasUrl || '').trim();
    const validationError = validateGasUrl(trimmed);
    if (validationError) {
      throw new Error(validationError);
    }
    const start = performance.now();
    const data = await gasGet(trimmed, 'ping');
    const latencyMs = Math.round(performance.now() - start);
    return { ...data, latencyMs };
  },

  async getInitData(settings) {
    if (isUsingDemoMode(settings)) {
      return demoStore.getInitData();
    }
    return gasGet(settings.gasUrl, 'getInitData');
  },

  async getPendingOrders(settings) {
    if (isUsingDemoMode(settings)) {
      return demoStore.getPendingOrders();
    }
    return gasGet(settings.gasUrl, 'getPendingOrders');
  },

  async getDisplayOrders(settings) {
    if (isUsingDemoMode(settings)) {
      return demoStore.getDisplayOrders();
    }
    return gasGet(settings.gasUrl, 'getDisplayOrders');
  },

  async getMemberHistory(settings, memberId) {
    if (isUsingDemoMode(settings)) {
      return demoStore.getMemberHistory(memberId);
    }
    return gasGet(settings.gasUrl, 'getMemberHistory', { memberId });
  },

  async createOrder(settings, payload) {
    if (isUsingDemoMode(settings)) {
      return demoStore.createOrder(payload);
    }
    return gasPost(settings.gasUrl, 'createOrder', payload);
  },

  async topupMember(settings, payload) {
    if (isUsingDemoMode(settings)) {
      return demoStore.topupMember(payload);
    }
    return gasPost(settings.gasUrl, 'topupMember', payload);
  },

  async completeOrder(settings, payload) {
    if (isUsingDemoMode(settings)) {
      return demoStore.completeOrder(payload);
    }
    return gasPost(settings.gasUrl, 'completeOrder', payload);
  },

  async toggleOrderItem(settings, payload) {
    if (isUsingDemoMode(settings)) {
      return demoStore.toggleOrderItem(payload);
    }
    return gasPost(settings.gasUrl, 'toggleOrderItem', payload);
  },

  async voidOrder(settings, payload) {
    if (isUsingDemoMode(settings)) {
      return demoStore.voidOrder(payload);
    }
    return gasPost(settings.gasUrl, 'voidOrder', payload);
  },

  async updateMenuItem(settings, payload) {
    if (isUsingDemoMode(settings)) {
      return demoStore.updateMenuItem(payload);
    }
    return gasPost(settings.gasUrl, 'updateMenuItem', payload);
  },

  async addMenuItem(settings, payload) {
    if (isUsingDemoMode(settings)) {
      return demoStore.addMenuItem(payload);
    }
    return gasPost(settings.gasUrl, 'addMenuItem', payload);
  },

  async saveCombo(settings, payload) {
    if (isUsingDemoMode(settings)) {
      return demoStore.saveCombo(payload);
    }
    return gasPost(settings.gasUrl, 'saveCombo', payload);
  },

  async deleteCombo(settings, payload) {
    if (isUsingDemoMode(settings)) {
      return demoStore.deleteCombo(payload);
    }
    return gasPost(settings.gasUrl, 'deleteCombo', payload);
  },

  async verifyPagePassword(settings, payload) {
    if (isUsingDemoMode(settings)) {
      return demoStore.verifyPagePassword(payload);
    }
    return gasPost(settings.gasUrl, 'verifyPagePassword', payload);
  },

  async updatePagePasswords(settings, payload) {
    if (isUsingDemoMode(settings)) {
      return demoStore.updatePagePasswords(payload);
    }
    return gasPost(settings.gasUrl, 'updatePagePasswords', payload);
  },
};
