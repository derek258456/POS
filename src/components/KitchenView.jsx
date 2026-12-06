import React, { useState, useEffect, useMemo } from 'react';
import {
  Volume2,
  VolumeX,
  RefreshCw,
  Clock,
  CheckCircle2,
  ChefHat,
  Flame,
  User,
  BellRing,
} from 'lucide-react';
import { formatTimeOnly, getWaitDuration, parseDateTime } from '../utils/format.js';
import { playNewOrderChime, unlockAudio } from '../utils/sound.js';

export default function KitchenView({
  pendingOrders,
  soundEnabled,
  onToggleSound,
  autoSync = true,
  lastSyncedAt,
  isPolling,
  onManualRefresh,
  onCompleteOrder,
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  // 每秒更新一次等待計時器
  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // 依下單時間由舊到新排列（先進先出）
  const sortedOrders = useMemo(() => {
    return [...pendingOrders].sort((a, b) => {
      const ta = parseDateTime(a.orderTime)?.getTime() || 0;
      const tb = parseDateTime(b.orderTime)?.getTime() || 0;
      if (ta !== tb) return ta - tb;
      return String(a.pickupNo).localeCompare(String(b.pickupNo));
    });
  }, [pendingOrders]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    if (next) {
      unlockAudio();
      playNewOrderChime();
    }
    onToggleSound(next);
  };

  return (
    <div className="max-w-[1600px] mx-auto p-3 sm:p-4 space-y-4">
      {/* KDS 控制列 */}
      <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-amber-400 flex items-center justify-center shrink-0">
            <ChefHat className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl sm:text-2xl font-black text-slate-900">廚房出餐看板（KDS）</h2>
              <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 font-black text-sm">
                待出餐 {sortedOrders.length} 單
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {autoSync ? '每 4 秒自動同步最新訂單' : '自動同步已暫停（請按右側按鈕手動更新）'}・上次同步：
              {lastSyncedAt || '--:--:--'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* 開啟/關閉聲音通知 */}
          <button
            type="button"
            onClick={handleToggleSound}
            className={`min-h-[48px] px-4 rounded-2xl font-bold text-sm sm:text-base flex items-center gap-2 border-2 transition ${
              soundEnabled
                ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            <span>{soundEnabled ? '聲音通知：已開啟' : '開啟聲音通知'}</span>
          </button>

          {soundEnabled && (
            <button
              type="button"
              onClick={() => {
                unlockAudio();
                playNewOrderChime();
              }}
              className="min-h-[48px] px-3.5 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-sm flex items-center gap-1.5 transition"
              title="測試新訂單提示音"
            >
              <BellRing className="w-4 h-4" />
              <span className="hidden sm:inline">試聽提示音</span>
            </button>
          )}

          {/* 手動立即重新整理 */}
          <button
            type="button"
            onClick={onManualRefresh}
            disabled={isPolling}
            className="min-h-[48px] px-5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm sm:text-base flex items-center gap-2 shadow-sm transition disabled:opacity-60"
          >
            <RefreshCw className={`w-5 h-5 ${isPolling ? 'animate-spin text-amber-400' : ''}`} />
            <span>手動立即重新整理</span>
          </button>
        </div>
      </div>

      {/* 等待時間狀態圖例 */}
      <div className="flex flex-wrap items-center gap-3 px-1 text-xs font-bold text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-slate-700" /> 正常等待（&lt; 5 分鐘）
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-orange-500" /> 偏久提醒（超過 5 分鐘）
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-rose-600" /> 緊急催單（超過 10 分鐘）
        </span>
      </div>

      {/* 訂單卡片看板 */}
      {sortedOrders.length === 0 ? (
        <div className="bg-white rounded-3xl border-2 border-dashed border-slate-200 py-24 px-6 text-center space-y-3">
          <div className="w-20 h-20 rounded-full bg-emerald-50 text-emerald-500 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-11 h-11" />
          </div>
          <h3 className="text-2xl font-black text-slate-800">目前沒有待出餐訂單</h3>
          <p className="text-slate-500 font-medium">
            所有餐點皆已出清！系統將每 4 秒自動檢查新進訂單。
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
          {sortedOrders.map((order) => {
            const wait = getWaitDuration(order.orderTime, nowMs);
            const isDanger = wait.level === 'danger';
            const isWarning = wait.level === 'warning';

            const cardBorder = isDanger
              ? 'border-rose-500 animate-urgent-card'
              : isWarning
                ? 'border-orange-400'
                : 'border-slate-200';

            const headerBg = isDanger
              ? 'bg-rose-600 text-white'
              : isWarning
                ? 'bg-orange-500 text-white'
                : 'bg-slate-900 text-white';

            const timerBadge = isDanger
              ? 'bg-white text-rose-700'
              : isWarning
                ? 'bg-white text-orange-700'
                : 'bg-slate-800 text-amber-300';

            const items = Array.isArray(order.items) && order.items.length > 0 ? order.items : null;

            return (
              <article
                key={`${order.pickupNo}-${order.orderTime}`}
                className={`bg-white rounded-3xl shadow-md border-2 overflow-hidden flex flex-col justify-between transition ${cardBorder}`}
              >
                <div>
                  {/* 卡片頂部：特大取餐編號 + 計時器 */}
                  <div className={`px-5 py-4 ${headerBg}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold opacity-80">取餐編號</div>
                        <div className="text-5xl font-black tracking-tight leading-none mt-1">
                          {order.pickupNo}
                        </div>
                      </div>
                      <div className="text-right space-y-1.5">
                        <div
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-black text-lg font-mono shadow-sm ${timerBadge}`}
                        >
                          {isDanger ? (
                            <Flame className="w-5 h-5 text-rose-600 animate-bounce" />
                          ) : (
                            <Clock className="w-4 h-4" />
                          )}
                          <span>{wait.text}</span>
                        </div>
                        <div className="text-xs font-bold opacity-90">
                          下單 {formatTimeOnly(order.orderTime)}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-white/20 flex items-center justify-between text-sm font-bold">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <User className="w-4 h-4 shrink-0" />
                        <span className="truncate">
                          {order.memberName || '訪客'}
                          {order.memberId && order.memberId !== 'GUEST' ? ` (${order.memberId})` : ''}
                        </span>
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-black/20 text-xs shrink-0">
                        {order.paymentMethod}
                      </span>
                    </div>
                  </div>

                  {/* 大字體餐點清單 */}
                  <div className="p-5 space-y-2.5">
                    {items ? (
                      items.map((item, idx) => (
                        <div
                          key={`${item.id || item.name}-${idx}`}
                          className="flex items-center justify-between gap-3 py-2 border-b border-slate-100 last:border-b-0"
                        >
                          <span className="text-xl sm:text-2xl font-black text-slate-900 leading-snug">
                            {item.name}
                          </span>
                          <span className="min-w-[52px] h-10 px-2.5 rounded-xl bg-amber-100 text-amber-950 font-black text-2xl flex items-center justify-center shrink-0">
                            ×{item.qty}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="text-xl font-black text-slate-900 leading-relaxed">
                        {order.itemsText}
                      </div>
                    )}
                  </div>
                </div>

                {/* 底部綠色大按鈕：完成出餐（Optimistic UI） */}
                <div className="p-4 pt-0">
                  <button
                    type="button"
                    onClick={() => onCompleteOrder(order)}
                    className="w-full min-h-[60px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-black text-xl flex items-center justify-center gap-2.5 shadow-md transition"
                  >
                    <CheckCircle2 className="w-7 h-7" />
                    <span>完成出餐</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
