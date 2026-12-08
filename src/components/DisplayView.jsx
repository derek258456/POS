import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { formatTimeOnly, formatDateTime } from '../utils/format.js';
import { playNewOrderChime, unlockAudio } from '../utils/sound.js';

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

  useEffect(() => {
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

  const handleToggleSound = () => {
    const next = !soundEnabled;
    if (next) {
      unlockAudio();
      playNewOrderChime();
    }
    onToggleSound(next);
  };

  const latestReady = readyOrders[0] || null;
  const otherReady = readyOrders.slice(1);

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
            <span>{soundEnabled ? '叫號提示音：開' : '開啟叫號音'}</span>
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
                    className="rounded-2xl bg-slate-800/90 border border-slate-700 py-5 px-3 text-center shadow-inner"
                  >
                    <div className="text-4xl sm:text-5xl font-black tracking-tight text-amber-300">
                      {order.pickupNo}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 右欄：請取餐（高對比翠綠重點區域） */}
        <section className="lg:col-span-7 bg-emerald-950/50 rounded-3xl border-2 border-emerald-500/60 flex flex-col overflow-hidden shadow-2xl">
          <div className="px-6 py-4 bg-emerald-600 text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-8 h-8" />
              <div>
                <h3 className="text-2xl sm:text-3xl font-black tracking-wide">請取餐</h3>
                <div className="text-xs font-bold text-emerald-100 uppercase tracking-widest">
                  Ready for Pickup
                </div>
              </div>
            </div>
            <span className="px-3.5 py-1.5 rounded-xl bg-black/20 font-black text-lg">
              最新 {readyOrders.length} 單
            </span>
          </div>

          <div className="p-5 sm:p-6 flex-1 flex flex-col gap-5">
            {!latestReady ? (
              <div className="flex-1 min-h-[280px] flex flex-col items-center justify-center text-emerald-200/50 gap-2">
                <BellRing className="w-16 h-16 opacity-40" />
                <p className="text-2xl font-bold">餐點完成後將立即於此叫號</p>
              </div>
            ) : (
              <>
                {/* 最新叫號特大聚光燈卡片 */}
                <div className="rounded-3xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white p-6 sm:p-8 text-center shadow-xl border-2 border-emerald-300/60">
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/20 text-emerald-50 text-sm sm:text-base font-black tracking-wider">
                    <BellRing className="w-5 h-5 animate-bounce" />
                    <span>最新叫號・請前往取餐口取餐</span>
                  </div>
                  <div className="text-8xl sm:text-9xl font-black tracking-tight my-3 drop-shadow">
                    {latestReady.pickupNo}
                  </div>
                  {latestReady.completedTime && (
                    <div className="text-sm font-mono font-bold text-emerald-100">
                      出餐時間 {formatTimeOnly(latestReady.completedTime)}
                    </div>
                  )}
                </div>

                {/* 其他近期已出餐取餐編號 */}
                {otherReady.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-bold text-emerald-300/80 uppercase tracking-wider px-1">
                      請盡快領取（已出餐）
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {otherReady.map((order) => (
                        <div
                          key={`${order.pickupNo}-${order.orderTime}`}
                          className="rounded-2xl bg-emerald-900/70 border border-emerald-500/40 py-4 px-3 text-center"
                        >
                          <div className="text-4xl sm:text-5xl font-black tracking-tight text-emerald-200">
                            {order.pickupNo}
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
    </div>
  );
}
