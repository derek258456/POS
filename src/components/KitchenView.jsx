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
  CheckSquare,
  Square,
  RotateCcw,
  Utensils,
  MessageSquareWarning,
} from 'lucide-react';
import {
  formatHKD,
  formatTimeOnly,
  getWaitDuration,
  parseDateTime,
  parseDailyOrderSeq,
} from '../utils/format.js';
import { playNewOrderChime, unlockAudio } from '../utils/sound.js';
import ConfirmModal from './ConfirmModal.jsx';

export default function KitchenView({
  pendingOrders,
  soundEnabled,
  onToggleSound,
  autoSync = true,
  lastSyncedAt,
  isPolling,
  onManualRefresh,
  onToggleOrderItem,
  onCompleteOrder,
  onVoidOrder,
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);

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

  // 彙總所有待出餐訂單中「尚未勾選完成」的同品項總份數，方便廚房一次看清要煮幾份
  const batchCookSummary = useMemo(() => {
    const map = {};
    let totalPortions = 0;

    sortedOrders.forEach((order) => {
      (order.items || []).forEach((item) => {
        if (item.done) return; // 已單獨勾選完成的項目不再計入待煮總數
        const qty = Math.max(0, Math.floor(Number(item.qty || 0)));
        if (qty <= 0) return;
        const key = item.name || item.id;
        if (!map[key]) {
          map[key] = {
            name: item.name || item.id,
            totalQty: 0,
            orders: [],
          };
        }
        map[key].totalQty += qty;
        map[key].orders.push({ pickupNo: order.pickupNo, qty });
        totalPortions += qty;
      });
    });

    const items = Object.values(map).sort((a, b) => {
      if (b.totalQty !== a.totalQty) return b.totalQty - a.totalQty;
      return a.name.localeCompare(b.name, 'zh-Hant');
    });

    return { items, totalPortions };
  }, [sortedOrders]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    if (next) {
      unlockAudio();
      playNewOrderChime();
    }
    onToggleSound(next);
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget || !onVoidOrder) return;
    setCancelLoading(true);
    try {
      await onVoidOrder(cancelTarget);
      setCancelTarget(null);
    } catch (err) {
      // 錯誤通知已由 App.jsx Toast 處理
    } finally {
      setCancelLoading(false);
    }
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
            <div className="flex items-center gap-2.5 flex-wrap">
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

      {/* ==================== 一次性待煮餐點彙總面板 ==================== */}
      {sortedOrders.length > 0 && (
        <section className="bg-slate-900 text-white rounded-3xl shadow-md border border-slate-800 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                <Utensils className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-black text-amber-400">
                  待煮餐點總計（依同種食物彙總）
                </h3>
                <p className="text-xs text-slate-400">
                  單張訂單內勾選個別品項完成後，待煮份數會即時扣減
                </p>
              </div>
            </div>
            <span className="px-3.5 py-1.5 rounded-xl bg-amber-400/20 border border-amber-400/40 text-amber-300 font-black text-sm">
              尚待製作共 {batchCookSummary.totalPortions} 份
            </span>
          </div>

          {batchCookSummary.items.length === 0 ? (
            <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold text-sm text-center">
              🎉 目前所有待出餐品項皆已勾選製作完成，點擊卡片「完成出餐」即可結單！
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
              {batchCookSummary.items.map((entry) => (
                <div
                  key={entry.name}
                  className="bg-slate-800/95 border border-slate-700 rounded-2xl px-3.5 py-3 flex flex-col justify-between gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-base text-white leading-snug">
                      {entry.name}
                    </span>
                    <span className="min-w-[50px] h-9 px-2.5 rounded-xl bg-amber-400 text-slate-950 font-black text-xl flex items-center justify-center shrink-0 shadow-sm">
                      ×{entry.totalQty}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 truncate">
                    {entry.orders.map((o) => `${o.pickupNo}(${o.qty})`).join('、')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 等待時間狀態圖例 */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs font-bold text-slate-500">
        <div className="flex flex-wrap items-center gap-3">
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
        <span className="text-slate-400">💡 點擊單一餐點可逐項勾選完成，或直接按綠色按鈕一次出餐</span>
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

            const items = Array.isArray(order.items) && order.items.length > 0 ? order.items : [];
            const doneItemsCount = items.filter((it) => it.done).length;
            const allItemsDone = items.length > 0 && doneItemsCount === items.length;
            const dailySeq = parseDailyOrderSeq(order.pickupNo);

            return (
              <article
                key={`${order.pickupNo}-${order.orderTime}`}
                className={`bg-white rounded-3xl shadow-md border-2 overflow-hidden flex flex-col justify-between transition ${cardBorder}`}
              >
                <div>
                  {/* 卡片頂部：今日取餐編號（主）+ 累計單號（副）+ 計時器 */}
                  <div className={`px-5 py-4 ${headerBg}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-bold opacity-85">
                          <span>{dailySeq ? `今日第 ${dailySeq} 單` : '取餐編號'}</span>
                          {order.globalOrderNo > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-black/25 font-mono text-[11px]">
                              累計第 {order.globalOrderNo} 單
                            </span>
                          )}
                        </div>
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

                    <div className="mt-3 pt-2.5 border-t border-white/20 flex items-center justify-between text-sm font-bold gap-2">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <User className="w-4 h-4 shrink-0" />
                        <span className="truncate">
                          {order.memberName || '訪客'}
                          {order.memberId && order.memberId !== 'GUEST' ? ` (${order.memberId})` : ''}
                        </span>
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {items.length > 1 && (
                          <span
                            className={`px-2 py-0.5 rounded-lg text-xs font-black ${
                              allItemsDone
                                ? 'bg-emerald-400 text-slate-950'
                                : 'bg-white/20 text-white'
                            }`}
                          >
                            {doneItemsCount}/{items.length} 項
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-lg bg-black/20 text-xs">
                          {order.paymentMethod}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 醒目顧客備註／口味提醒區塊 */}
                  {order.note && (
                    <div className="px-4 py-3 bg-amber-300 border-b-2 border-amber-400 text-slate-950 flex items-start gap-2">
                      <MessageSquareWarning className="w-6 h-6 shrink-0 mt-0.5 text-slate-950" />
                      <div className="text-base sm:text-lg font-black leading-snug break-words">
                        備註：{order.note}
                      </div>
                    </div>
                  )}

                  {/* 可個別勾選的大字體餐點清單 */}
                  <div className="p-4 space-y-2">
                    {items.length > 0 ? (
                      items.map((item, idx) => {
                        const isDone = Boolean(item.done);
                        return (
                          <button
                            key={`${item.id || item.name}-${idx}`}
                            type="button"
                            onClick={() =>
                              onToggleOrderItem && onToggleOrderItem(order, idx, !isDone)
                            }
                            className={`w-full min-h-[56px] px-3.5 py-2.5 rounded-2xl border-2 text-left flex items-center justify-between gap-2.5 transition active:scale-[0.98] ${
                              isDone
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                : 'bg-slate-50 border-slate-200 hover:border-amber-400 hover:bg-amber-50/40 text-slate-900'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {isDone ? (
                                <CheckSquare className="w-6 h-6 text-emerald-600 shrink-0" />
                              ) : (
                                <Square className="w-6 h-6 text-slate-400 shrink-0" />
                              )}
                              <span
                                className={`text-lg sm:text-xl font-black leading-snug ${
                                  isDone ? 'line-through text-emerald-700/80' : 'text-slate-900'
                                }`}
                              >
                                {item.name}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isDone && (
                                <span className="text-[11px] font-black px-2 py-0.5 rounded-lg bg-emerald-200 text-emerald-900">
                                  已完成
                                </span>
                              )}
                              <span
                                className={`min-w-[48px] h-9 px-2 rounded-xl font-black text-xl flex items-center justify-center ${
                                  isDone
                                    ? 'bg-emerald-200/70 text-emerald-900'
                                    : 'bg-amber-100 text-amber-950'
                                }`}
                              >
                                ×{item.qty}
                              </span>
                            </div>
                          </button>
                        );
                      })
                    ) : (
                      <div className="text-xl font-black text-slate-900 leading-relaxed px-1">
                        {order.itemsText}
                      </div>
                    )}
                  </div>
                </div>

                {/* 底部操作列：取消並退款 + 保留原有一次性完成所有項目出餐 */}
                <div className="p-4 pt-1 flex items-center gap-2">
                  {onVoidOrder && (
                    <button
                      type="button"
                      onClick={() => setCancelTarget(order)}
                      title="取消此訂單並退還款項與庫存"
                      className="min-h-[58px] px-3.5 rounded-2xl border-2 border-rose-200 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white hover:border-rose-600 font-black text-sm flex items-center justify-center gap-1.5 transition shrink-0"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>取消退款</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onCompleteOrder(order)}
                    className={`flex-1 min-h-[58px] px-4 rounded-2xl active:scale-[0.98] text-white font-black text-lg sm:text-xl flex items-center justify-center gap-2 shadow-md transition ${
                      allItemsDone
                        ? 'bg-emerald-500 hover:bg-emerald-600 ring-2 ring-emerald-300'
                        : 'bg-emerald-600 hover:bg-emerald-500'
                    }`}
                  >
                    <CheckCircle2 className="w-6 h-6 shrink-0" />
                    <span>{allItemsDone ? '全部完成・確認出餐' : '全部完成'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* KDS 取消訂單並退款確認對話框 */}
      <ConfirmModal
        open={Boolean(cancelTarget)}
        danger
        loading={cancelLoading}
        title={`取消訂單 ${cancelTarget?.pickupNo || ''} 並返還款項？`}
        description={
          cancelTarget
            ? `訂單編號：${cancelTarget.pickupNo}${
                cancelTarget.globalOrderNo ? `（累計第 ${cancelTarget.globalOrderNo} 單）` : ''
              }\n餐點內容：${cancelTarget.itemsText}\n訂單金額：${formatHKD(cancelTarget.total)}（${
                cancelTarget.paymentMethod
              }）\n\n確認後系統將自動：\n1. 將訂單標記為「已作廢」並移出廚房看板\n2. 加回所有餐點剩餘庫存${
                cancelTarget.paymentMethod === '儲值扣款'
                  ? `\n3. 自動退還 ${formatHKD(cancelTarget.total)} 至會員「${
                      cancelTarget.memberName
                    }」儲值餘額並寫入退款流水帳`
                  : `\n3. 此為訪客現金付款，請現場退還現金 ${formatHKD(cancelTarget.total)} 給顧客`
              }`
            : ''
        }
        confirmText="確認取消並退款"
        onConfirm={handleConfirmCancel}
        onCancel={() => !cancelLoading && setCancelTarget(null)}
      />
    </div>
  );
}
