/**
 * 格式化港幣金額（例如 HK$15 或 HK$15.5）
 */
export function formatHKD(amount) {
  const num = Number(amount || 0);
  if (Number.isNaN(num)) return 'HK$0';
  const rounded = Math.round(num * 100) / 100;
  const isInt = Math.abs(rounded - Math.round(rounded)) < 0.001;
  const formatted = isInt ? Math.round(rounded).toLocaleString('zh-HK') : rounded.toFixed(2);
  return `HK$${formatted}`;
}

export function roundCurrency(val) {
  const n = Number(val);
  if (Number.isNaN(n)) return 0;
  return Math.round(n * 100) / 100;
}

/**
 * 產生本地 yyyy-MM-dd HH:mm:ss 字串
 */
export function formatDateTime(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}:${pad(d.getSeconds())}`;
}

export function getTodayDateStr(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * 安全解析 yyyy-MM-dd HH:mm:ss（相容 iPad Safari）
 */
export function parseDateTime(dateTimeStr) {
  if (!dateTimeStr) return null;
  if (dateTimeStr instanceof Date) return dateTimeStr;
  const normalized = String(dateTimeStr).trim().replace(' ', 'T');
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

/**
 * 僅取時間 HH:mm:ss
 */
export function formatTimeOnly(dateTimeStr) {
  if (!dateTimeStr) return '--:--:--';
  const parts = String(dateTimeStr).trim().split(' ');
  return parts[1] || String(dateTimeStr);
}

/**
 * 計算等待秒數並格式化為 MM:SS
 */
export function getWaitDuration(orderTimeStr, nowMs = Date.now()) {
  const start = parseDateTime(orderTimeStr);
  if (!start) {
    return { seconds: 0, minutes: 0, text: '00:00', level: 'normal' };
  }
  const diffSec = Math.max(0, Math.floor((nowMs - start.getTime()) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  const text = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  let level = 'normal';
  if (mins >= 10) {
    level = 'danger';
  } else if (mins >= 5) {
    level = 'warning';
  }
  return { seconds: diffSec, minutes: mins, text, level };
}

/**
 * 解析取餐編號中的今日序號（例如 '#004' -> 4）
 */
export function parseDailyOrderSeq(pickupNo) {
  const match = String(pickupNo || '').match(/(\d+)$/);
  return match ? parseInt(match[1], 10) : null;
}
