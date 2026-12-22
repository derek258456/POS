import React, { useState, useEffect, useMemo } from 'react';
import {
  Tv,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  EyeOff,
  Eye,
  RefreshCw,
  BellRing,
  Clock,
  CheckCircle2,
  ChefHat,
  Check,
  Trash2,
  RotateCcw,
  FileText,
  X,
} from 'lucide-react';
import { formatTimeOnly, formatDateTime, getTodayDateStr } from '../utils/format.js';
import {
  playNewOrderChime,
  preloadCantoneseAudio,
  speakCantonesePickupNumber,
  unlockAudio,
} from '../utils/sound.js';

const DISMISSED_STORAGE_KEY = 'snack_pos_display_dismissed_v1';

function makeOrderKey(order) {
  return `${order.pickupNo}|${order.orderTime}`;
}

function loadDismissedKeys() {
  try {
    const raw = localStorage.getItem(DISMISSED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (parsed && parsed.date === getTodayDateStr() && Array.isArray(parsed.keys)) {
      return parsed.keys;
    }
  } catch (err) {
    // 忽略讀取錯誤
  }
  return [];
}

function saveDismissedKeys(keys) {
  try {
    localStorage.setItem(
      DISMISSED_STORAGE_KEY,
      JSON.stringify({ date: getTodayDateStr(), keys })
    );
  } catch (err) {
    // 忽略儲存錯誤
  }
}

export default function DisplayView({
  preparingOrders = [],
  readyOrders = [],
  soundEnabled,
  onToggleSound,
  kioskMode,
  onToggleKioskMode,
  autoSync = true,
  lastSyncedAt,
  isPolling,
  onManualRefresh,
}) {
  const [clockText, setClockText] = useState(() => formatTimeOnly(formatDateTime(new Date())));
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [dismissedKeys, setDismissedKeys] = useState(() => loadDismissedKeys());
  const [detailOrder, setDetailOrder] = useState(null);

  useEffect(() => {
    preloadCantoneseAudio();
    const timer = setInterval(() => {
      setClockText(formatTimeOnly(formatDateTime(new Date())));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (err) {
      // 部分瀏覽器或平板不支援 Fullscreen API 時靜默略過
    }
  };

  const dismissedSet = useMemo(() => new Set(dismissedKeys), [dismissedKeys]);

  const visibleReadyOrders = useMemo(
    () => readyOrders.filter((o) => !dismissedSet.has(makeOrderKey(o))),
    [readyOrders, dismissedSet]
  );

  const dismissedCountInReady = readyOrders.length - visibleReadyOrders.length;

  const latestReady = visibleReadyOrders[0] || null;
  const otherReady = visibleReadyOrders.slice(1);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    if (next) {
      unlockAudio();
      if (latestReady) {
        speakCantonesePickupNumber(latestReady.pickupNo, { withChime: true });
      } else {
        playNewOrderChime();
      }
    }
    onToggleSound(next);
  };

  const handleSpeakNumber = (pickupNo) => {
    unlockAudio();
    speakCantonesePickupNumber(pickupNo, { withChime: true });
  };

  const handleDismissOrder = (order) => {
    const key = makeOrderKey(order);
    setDismissedKeys((prev) => {
      if (prev.includes(key)) return prev;
      const next = [...prev, key];
      saveDismissedKeys(next);
      return next;
    });
  };

  const handleDismissAllReady = () => {
    if (visibleReadyOrders.length === 0) return;
    setDismissedKeys((prev) => {
      const merged = Array.from(new Set([...prev, ...visibleReadyOrders.map(makeOrderKey)]));
      saveDismissedKeys(merged);
      return merged;
    });
  };

  const handleRestoreDismissed = () => {
    setDismissedKeys([]);
    saveDismissedKeys([]);
  };

  return (
    <div
      className={`min-h-[calc(100vh-76px)] bg-slate-950 text-white flex flex-col ${
        kioskMode ? 'min-h-screen' : ''
      }`}
    >
      {/* 頂部叫號螢幕控制列 */}
      <div className="px-4 sm:px-6 py-3.5 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow">
            <Tv className="w-6 h-6" strokeWidth={2.5} />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              小食部取餐叫號螢幕
            </h2>
            <p className="text-xs text-slate-400 font-medium">
              {autoSync ? '每 4 秒自動更新取餐進度' : '自動同步已暫停'}・上次同步：
              {lastSyncedAt || '--:--:--'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="min-h-[44px] px-3.5 rounded-xl bg-slate-800 border border-slate-700 font-mono text-lg font-black text-amber-300 flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-400" />
            <span>{clockText}</span>
          </div>

          <button
            type="button"
            onClick={handleToggleSound}
            className={`min-h-[44px] px-3.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 border transition ${
              soundEnabled
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{soundEnabled ? '廣東話叫號：開' : '開啟廣東話叫號'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleKioskMode}
            className={`min-h-[44px] px-3.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 border transition ${
              kioskMode
                ? 'bg-amber-400 border-amber-400 text-slate-950'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
            title="隱藏頂部收銀／後台導覽列，專供顧客觀看"
          >
            {kioskMode ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span>{kioskMode ? '顯示工作導覽列' : '純顧客展示模式'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="min-h-[44px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            <span className="hidden sm:inline">{isFullscreen ? '退出全螢幕' : '全螢幕'}</span>
          </button>

          <button
            type="button"
            onClick={onManualRefresh}
            disabled={isPolling}
            className="min-h-[44px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isPolling ? 'animate-spin text-amber-400' : ''}`} />
            <span className="hidden sm:inline">更新</span>
          </button>
        </div>
      </div>

      {/* 左右雙欄主看板 */}
      <div className="flex-1 max-w-[1680px] w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 左欄：製作中 / 準備中 */}
        <section className="lg:col-span-5 bg-slate-900 rounded-3xl border-2 border-slate-800 flex flex-col overflow-hidden">
          <div className="px-6 py-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <ChefHat className="w-7 h-7 text-amber-400" />
              <div>
                <h3 className="text-2xl font-black text-amber-400 tracking-wide">製作中・請稍候</h3>
                <div className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                  Preparing
                </div>
              </div>
            </div>
            <span className="px-3.5 py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 font-black text-lg">
              {preparingOrders.length} 單
            </span>
          </div>

          <div className="p-5 flex-1">
            {preparingOrders.length === 0 ? (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-slate-500 gap-2">
                <ChefHat className="w-14 h-14 opacity-30" />
                <p className="text-xl font-bold">目前無製作中訂單</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {preparingOrders.map((order) => (
                  <div
                    key={`${order.pickupNo}-${order.orderTime}`}
                    className="rounded-2xl bg-slate-800/90 border border-slate-700 py-4 px-3 text-center shadow-inner flex flex-col items-center justify-center gap-1"
                  >
                    <div className="text-4xl sm:text-5xl font-black tracking-tight text-amber-300 leading-none">
                      {order.pickupNo}
                    </div>
                    {order.memberName && (
                      <div className="text-sm sm:text-base font-bold text-slate-200 truncate max-w-full pt-1">
                        {order.memberName}
                      </div>
                    )}
                    {order.itemsText && (
                      <div className="text-xs text-slate-300/90 leading-snug line-clamp-2 w-full">
                        {order.itemsText}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setDetailOrder(order)}
                      className="mt-1.5 w-full min-h-[34px] px-2.5 rounded-xl bg-slate-700/80 hover:bg-slate-600 text-slate-100 font-bold text-xs flex items-center justify-center gap-1 transition"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>檢視詳情</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 右欄：請取餐（高對比翠綠重點區域） */}
        <section className="lg:col-span-7 bg-emerald-950/50 rounded-3xl border-2 border-emerald-500/60 flex flex-col overflow-hidden shadow-2xl">
          <div className="px-6 py-4 bg-emerald-600 text-white flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-8 h-8 shrink-0" />
              <div>
                <h3 className="text-2xl sm:text-3xl font-black tracking-wide">請取餐</h3>
                <div className="text-xs font-bold text-emerald-100 uppercase tracking-widest">
                  Ready for Pickup
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3.5 py-1.5 rounded-xl bg-black/20 font-black text-base sm:text-lg">
                待領取 {visibleReadyOrders.length} 單
              </span>
              {visibleReadyOrders.length > 0 && (
                <button
                  type="button"
                  onClick={handleDismissAllReady}
                  className="min-h-[44px] px-3.5 rounded-xl bg-black/25 hover:bg-black/40 active:scale-95 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 transition"
                  title="將目前畫面中所有已取餐的號碼一次清除"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>清除全部已取餐</span>
                </button>
              )}
              {dismissedCountInReady > 0 && (
                <button
                  type="button"
                  onClick={handleRestoreDismissed}
                  className="min-h-[44px] px-3 rounded-xl bg-white/15 hover:bg-white/25 text-emerald-50 font-bold text-xs flex items-center gap-1 transition"
                  title="還原今日已清除的取餐編號"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>還原 ({dismissedCountInReady})</span>
                </button>
              )}
            </div>
          </div>

          <div className="p-5 sm:p-6 flex-1 flex flex-col gap-5">
            {!latestReady ? (
              <div className="flex-1 min-h-[280px] flex flex-col items-center justify-center text-emerald-200/50 gap-3">
                <BellRing className="w-16 h-16 opacity-40" />
                <p className="text-2xl font-bold">
                  {dismissedCountInReady > 0
                    ? '目前待領取號碼已全部清除'
                    : '餐點完成後將立即於此叫號'}
                </p>
                {dismissedCountInReady > 0 && (
                  <button
                    type="button"
                    onClick={handleRestoreDismissed}
                    className="min-h-[44px] px-4 rounded-xl bg-emerald-800/70 hover:bg-emerald-700 text-emerald-100 font-bold text-sm flex items-center gap-1.5 transition"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>還原已清除的 {dismissedCountInReady} 個號碼</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* 最新叫號特大聚光燈卡片 */}
                <div className="rounded-3xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white p-6 sm:p-8 text-center shadow-xl border-2 border-emerald-300/60">
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/20 text-emerald-50 text-sm sm:text-base font-black tracking-wider">
                    <BellRing className="w-5 h-5 animate-bounce" />
                    <span>最新叫號・請前往取餐口取餐</span>
                  </div>
                  <div className="text-8xl sm:text-9xl font-black tracking-tight my-2 drop-shadow">
                    {latestReady.pickupNo}
                  </div>
                  {latestReady.memberName && (
                    <div className="text-2xl sm:text-3xl font-black text-emerald-50 tracking-wide mb-2 drop-shadow-sm">
                      {latestReady.memberName}
                    </div>
                  )}
                  {latestReady.itemsText && (
                    <div className="inline-block max-w-full px-4 py-2 rounded-2xl bg-black/15 text-base sm:text-lg font-bold text-white leading-snug mb-2">
                      {latestReady.itemsText}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
                    {latestReady.completedTime && (
                      <div className="text-sm font-mono font-bold text-emerald-100">
                        出餐時間 {formatTimeOnly(latestReady.completedTime)}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => handleSpeakNumber(latestReady.pickupNo)}
                      className="min-h-[44px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-black text-sm flex items-center gap-1.5 shadow transition"
                      title="以廣東話朗讀取餐編號"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>廣東話報號</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailOrder(latestReady)}
                      className="min-h-[44px] px-4 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 text-white font-bold text-sm flex items-center gap-1.5 border border-white/25 transition"
                    >
                      <FileText className="w-4 h-4" />
                      <span>檢視詳情</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDismissOrder(latestReady)}
                      className="min-h-[44px] px-4 rounded-xl bg-slate-950/35 hover:bg-slate-950/55 active:scale-95 text-white font-black text-sm flex items-center gap-1.5 border border-white/25 transition"
                    >
                      <Check className="w-4 h-4" />
                      <span>已取餐・清除</span>
                    </button>
                  </div>
                </div>

                {/* 其他近期已出餐取餐編號 */}
                {otherReady.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-bold text-emerald-300/80 uppercase tracking-wider px-1">
                      請盡快領取（點擊「清除」可個別隱藏已取餐號碼）
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {otherReady.map((order) => (
                        <div
                          key={`${order.pickupNo}-${order.orderTime}`}
                          className="relative rounded-2xl bg-emerald-900/70 border border-emerald-500/40 p-3 text-center flex flex-col items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => handleSpeakNumber(order.pickupNo)}
                            className="absolute top-2 right-2 w-8 h-8 rounded-xl bg-amber-400/20 hover:bg-amber-400 text-amber-300 hover:text-slate-950 border border-amber-400/40 flex items-center justify-center transition"
                            title={`以廣東話讀出 ${order.pickupNo}`}
                            aria-label={`以廣東話讀出 ${order.pickupNo}`}
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                          <div className="text-4xl sm:text-5xl font-black tracking-tight text-emerald-200 pt-1 leading-none">
                            {order.pickupNo}
                          </div>
                          {order.memberName && (
                            <div className="text-sm sm:text-base font-bold text-emerald-50 truncate max-w-full">
                              {order.memberName}
                            </div>
                          )}
                          {order.itemsText && (
                            <div className="text-xs text-emerald-100/90 leading-snug line-clamp-2 w-full">
                              {order.itemsText}
                            </div>
                          )}
                          <div className="w-full grid grid-cols-2 gap-1.5 mt-1">
                            <button
                              type="button"
                              onClick={() => setDetailOrder(order)}
                              className="min-h-[38px] px-2 rounded-xl bg-emerald-950/70 hover:bg-emerald-950 text-emerald-100 border border-emerald-500/40 font-bold text-xs flex items-center justify-center gap-1 transition whitespace-nowrap"
                            >
                              <FileText className="w-3.5 h-3.5 shrink-0" />
                              <span>詳情</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDismissOrder(order)}
                              className="min-h-[38px] px-2 rounded-xl bg-emerald-700/80 hover:bg-emerald-500 active:scale-95 text-white font-bold text-xs flex items-center justify-center gap-1 transition whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5 shrink-0" />
                              <span>清除</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>

      {/* 完整訂單詳情彈窗（解決品項較多時卡片無法完整顯示的問題） */}
      {detailOrder && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDetailOrder(null)}
        >
          <div
            className="bg-slate-900 text-white rounded-3xl shadow-2xl border-2 border-slate-700 max-w-md w-full max-h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 彈窗標頭 */}
            <div
              className={`px-6 py-4 flex items-center justify-between shrink-0 ${
                detailOrder.status === '已出餐' ? 'bg-emerald-600' : 'bg-slate-800'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-4xl font-black tracking-tight">{detailOrder.pickupNo}</span>
                <div>
                  <div className="text-lg font-black leading-tight">
                    {detailOrder.memberName || '訪客'}
                  </div>
                  <div className="text-xs font-bold opacity-90">
                    {detailOrder.status === '已出餐' ? '請取餐（已出餐）' : '製作中・請稍候'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                className="p-2 rounded-xl bg-black/20 hover:bg-black/35 text-white transition"
                aria-label="關閉詳情"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* 完整餐點明細列表（可捲動不裁切） */}
            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-slate-400">
                <span>下單時間：{formatTimeOnly(detailOrder.orderTime)}</span>
                {detailOrder.completedTime && (
                  <span className="text-emerald-400 font-bold">
                    出餐時間：{formatTimeOnly(detailOrder.completedTime)}
                  </span>
                )}
              </div>

              {detailOrder.note && (
                <div className="p-3.5 rounded-2xl bg-amber-400/20 border border-amber-400/50 text-amber-200 text-sm font-black">
                  📝 備註：{detailOrder.note}
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  完整訂單內容
                </div>
                {Array.isArray(detailOrder.items) && detailOrder.items.length > 0 ? (
                  <div className="space-y-2">
                    {detailOrder.items.map((it, idx) => (
                      <div
                        key={`${it.id || it.name}-${idx}`}
                        className="px-4 py-3 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-between gap-3"
                      >
                        <span className="text-lg font-black text-white">{it.name}</span>
                        <span className="px-3 py-1 rounded-xl bg-amber-400 text-slate-950 font-black text-lg shrink-0">
                          ×{it.qty}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : detailOrder.itemsText ? (
                  <div className="space-y-2">
                    {String(detailOrder.itemsText)
                      .split(/\s*,\s*/)
                      .filter(Boolean)
                      .map((part, idx) => (
                        <div
                          key={`${part}-${idx}`}
                          className="px-4 py-3 rounded-2xl bg-slate-800 border border-slate-700 text-lg font-black text-white"
                        >
                          {part}
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="py-6 text-center text-slate-500 font-bold">無品項明細</div>
                )}
              </div>
            </div>

            {/* 彈窗底部按鈕 */}
            <div className="px-6 py-4 bg-slate-950/60 border-t border-slate-800 flex flex-wrap gap-2.5 shrink-0">
              {detailOrder.status === '已出餐' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleSpeakNumber(detailOrder.pickupNo)}
                    className="min-h-[50px] px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm flex items-center justify-center gap-1.5 transition"
                  >
                    <Volume2 className="w-5 h-5" />
                    <span>廣東話報號</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleDismissOrder(detailOrder);
                      setDetailOrder(null);
                    }}
                    className="flex-1 min-h-[50px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-base flex items-center justify-center gap-2 transition"
                  >
                    <Check className="w-5 h-5" />
                    <span>已取餐・清除</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                className="flex-1 min-h-[50px] rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-base transition"
              >
                關閉
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
