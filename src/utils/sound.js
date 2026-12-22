/**
 * 廚房出餐區（KDS）提示音 & 顧客叫號螢幕「香港廣東話語音報號」引擎
 * - 提示音：Web Audio API（無需外部音檔、支援離線）
 * - 廣東話報號：優先使用內建香港粵語人聲語音包（public/audio/cantonese/*.mp3），
 *   確保在任何未安裝香港粵語語音包的 Windows / 平板 / 瀏覽器上皆能穩定以純正廣東話播報，
 *   絕不會回退成普通話。
 */
let audioCtx = null;
let cachedVoices = [];
const audioBufferCache = new Map();
const audioLoadPromises = new Map();
let activeSources = [];
let activeSpeakTimer = null;
let speakRunId = 0;

const CANTONESE_CLIP_KEYS = [
  '0',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  '100',
  'no',
  'pickup',
];

function getBaseUrl() {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) {
      return import.meta.env.BASE_URL.endsWith('/')
        ? import.meta.env.BASE_URL
        : `${import.meta.env.BASE_URL}/`;
    }
  } catch (err) {
    // 非 Vite 環境（例如 Node 單元檢查）回退至根目錄
  }
  return '/';
}

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function refreshVoices() {
  if (typeof window === 'undefined' || !window.speechSynthesis) return [];
  const voices = window.speechSynthesis.getVoices();
  if (voices && voices.length > 0) {
    cachedVoices = voices;
  }
  return cachedVoices;
}

if (typeof window !== 'undefined' && window.speechSynthesis) {
  refreshVoices();
  if (typeof window.speechSynthesis.addEventListener === 'function') {
    window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
  }
}

async function loadCantoneseClipBuffer(key) {
  if (audioBufferCache.has(key)) {
    return audioBufferCache.get(key);
  }
  if (audioLoadPromises.has(key)) {
    return audioLoadPromises.get(key);
  }
  const ctx = getAudioContext();
  if (!ctx || typeof fetch !== 'function') return null;

  const url = `${getBaseUrl()}audio/cantonese/${key}.mp3`;
  const promise = fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    })
    .then((arr) => ctx.decodeAudioData(arr))
    .then((buf) => {
      audioBufferCache.set(key, buf);
      return buf;
    })
    .catch(() => null)
    .finally(() => {
      audioLoadPromises.delete(key);
    });

  audioLoadPromises.set(key, promise);
  return promise;
}

export function preloadCantoneseAudio() {
  if (typeof window === 'undefined') return;
  CANTONESE_CLIP_KEYS.forEach((key) => {
    loadCantoneseClipBuffer(key);
  });
}

export function unlockAudio() {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  refreshVoices();
  preloadCantoneseAudio();
}

export function playNewOrderChime() {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const notes = [
      { freq: 880, start: 0, dur: 0.18 },       // A5
      { freq: 1174.66, start: 0.16, dur: 0.22 }, // D6
      { freq: 1318.51, start: 0.34, dur: 0.35 }, // E6
    ];

    notes.forEach(({ freq, start, dur }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + start);

      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.28, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    });
  } catch (err) {
    // 忽略瀏覽器未解鎖音訊時的例外
  }
}

/**
 * 將正整數轉為自然廣東話讀音中文字（例如 4 -> 四、12 -> 十二、105 -> 一百零五）
 */
export function numberToCantoneseText(num) {
  const n = Math.floor(Number(num));
  if (!Number.isFinite(n) || n < 0) return String(num || '');
  const digits = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  if (n < 10) return digits[n];
  if (n < 20) return n === 10 ? '十' : `十${digits[n % 10]}`;
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return `${digits[tens]}十${ones > 0 ? digits[ones] : ''}`;
  }
  if (n < 1000) {
    const hundreds = Math.floor(n / 100);
    const rem = n % 100;
    if (rem === 0) return `${digits[hundreds]}百`;
    if (rem < 10) return `${digits[hundreds]}百零${digits[rem]}`;
    const tens = Math.floor(rem / 10);
    const ones = rem % 10;
    return `${digits[hundreds]}百${digits[tens]}十${ones > 0 ? digits[ones] : ''}`;
  }
  return String(n)
    .split('')
    .map((ch) => digits[Number(ch)] ?? ch)
    .join('');
}

/**
 * 將正整數拆解為內建廣東話音檔 key 序列（例如 12 -> ['10', '2', 'no', 'pickup']）
 */
export function numberToCantoneseTokens(num) {
  const n = Math.floor(Number(num));
  if (!Number.isFinite(n) || n < 0) return [];
  const tokens = [];

  if (n < 10) {
    tokens.push(String(n));
  } else if (n < 20) {
    tokens.push('10');
    if (n % 10 > 0) tokens.push(String(n % 10));
  } else if (n < 100) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    tokens.push(String(tens), '10');
    if (ones > 0) tokens.push(String(ones));
  } else if (n < 1000) {
    const hundreds = Math.floor(n / 100);
    const rem = n % 100;
    tokens.push(String(hundreds), '100');
    if (rem > 0) {
      if (rem < 10) {
        tokens.push('0', String(rem));
      } else {
        const tens = Math.floor(rem / 10);
        const ones = rem % 10;
        tokens.push(String(tens), '10');
        if (ones > 0) tokens.push(String(ones));
      }
    }
  } else {
    String(n)
      .split('')
      .forEach((ch) => {
        if (/^[0-9]$/.test(ch)) tokens.push(ch);
      });
  }

  tokens.push('no', 'pickup');
  return tokens;
}

/**
 * 嚴格只挑選真正的香港廣東話語音（絕不回退成普通話 zh-CN / 國語 zh-TW）
 */
function pickStrictCantoneseVoice() {
  const voices = refreshVoices();
  if (!voices || voices.length === 0) return null;

  const exactHk = voices.find((v) => /^(zh[-_]HK|yue)/i.test(String(v.lang || '')));
  if (exactHk) return exactHk;

  const byName = voices.find((v) =>
    /(cantonese|粵語|粤语|香港|hong\s*kong|sinji|hiugaai|hiumaan|wanlung|tracy|danny)/i.test(
      String(v.name || '')
    )
  );
  return byName || null;
}

function stopActiveSpeech() {
  if (activeSpeakTimer) {
    clearTimeout(activeSpeakTimer);
    activeSpeakTimer = null;
  }
  activeSources.forEach((src) => {
    try {
      src.stop();
      src.disconnect();
    } catch (err) {
      // 忽略已停止的音源
    }
  });
  activeSources = [];
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    try {
      window.speechSynthesis.cancel();
    } catch (err) {
      // 忽略取消例外
    }
  }
}

async function playBundledCantoneseTokens(tokens, myRunId) {
  const ctx = getAudioContext();
  if (!ctx || tokens.length === 0) return false;
  if (ctx.state === 'suspended') {
    await ctx.resume().catch(() => {});
  }

  const buffers = await Promise.all(tokens.map((key) => loadCantoneseClipBuffer(key)));
  if (myRunId !== speakRunId) return true; // 已被較新的報號取代
  if (buffers.some((b) => !b)) return false;

  let cursor = ctx.currentTime + 0.03;
  const scheduled = [];

  buffers.forEach((buffer, idx) => {
    const key = tokens[idx];
    // 「號」與「請取餐」之間留出自然停頓
    if (key === 'pickup') {
      cursor += 0.16;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(1.15, cursor);
    source.connect(gain);
    gain.connect(ctx.destination);

    source.start(cursor);
    scheduled.push(source);

    // 數字之間稍微緊湊銜接，聽起來更自然流暢
    const gap = key === 'no' ? 0.02 : 0.025;
    cursor += buffer.duration + gap;
  });

  activeSources = scheduled;
  return true;
}

function speakViaNativeCantoneseVoice(phrase) {
  if (typeof window === 'undefined' || !window.speechSynthesis) return false;
  const voice = pickStrictCantoneseVoice();
  if (!voice) return false;

  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(phrase);
    utter.voice = voice;
    utter.lang = voice.lang || 'zh-HK';
    utter.rate = 0.95;
    utter.pitch = 1.0;
    utter.volume = 1.0;
    window.speechSynthesis.speak(utter);
    return true;
  } catch (err) {
    return false;
  }
}

/**
 * 以純正香港廣東話朗讀取餐號碼（例如 #004 -> 「四號，請取餐」）
 * 1. 優先使用內建香港粵語人聲語音包（100% 離線、跨平台一致廣東話）
 * 2. 若音檔無法載入，僅在系統真正具備香港粵語語音時使用 Web Speech（絕不回退普通話）
 */
export function speakCantonesePickupNumber(pickupNo, { withChime = true } = {}) {
  speakRunId += 1;
  const myRunId = speakRunId;
  stopActiveSpeech();

  if (withChime) {
    playNewOrderChime();
  }

  const match = String(pickupNo || '').match(/(\d+)$/);
  const numVal = match ? parseInt(match[1], 10) : null;
  const tokens = numVal !== null ? numberToCantoneseTokens(numVal) : [];
  const spokenNumber =
    numVal !== null ? numberToCantoneseText(numVal) : String(pickupNo || '').replace(/^#/, '');
  const phrase = spokenNumber ? `${spokenNumber}號，請取餐` : '';

  const run = async () => {
    if (myRunId !== speakRunId) return;
    if (tokens.length > 0) {
      const ok = await playBundledCantoneseTokens(tokens, myRunId);
      if (ok) return;
    }
    if (myRunId === speakRunId && phrase) {
      speakViaNativeCantoneseVoice(phrase);
    }
  };

  if (withChime) {
    activeSpeakTimer = setTimeout(run, 420);
  } else {
    run();
  }
  return true;
}
