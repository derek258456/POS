import React from 'react';
import {
  ShoppingBag,
  ChefHat,
  BarChart3,
  ExternalLink,
  RefreshCw,
  Settings,
  Store,
  Tv,
  Wallet,
  Lock,
} from 'lucide-react';

export default function Navbar({
  role,
  onRoleChange,
  pendingCount,
  connectionStatus, // 'connected' | 'demo' | 'error'
  sheetUrl,
  hasSheetUrl,
  isSheetLocked,
  onRequestLockedSheet,
  isSyncing,
  autoSync,
  autoSyncIntervalSec,
  lastSyncedAt,
  onToggleAutoSync,
  onManualSync,
  onOpenSettings,
  passwordPolicy,
  unlockedRoles,
  onLockAll,
}) {
  const tabs = [
    { id: 'pos', label: '點餐收銀台', shortLabel: '點餐', icon: ShoppingBag },
    { id: 'topup', label: '增值餘額', shortLabel: '增值', icon: Wallet },
    { id: 'kitchen', label: '廚房出餐區', shortLabel: '廚房', icon: ChefHat, badge: pendingCount },
    { id: 'display', label: '叫號螢幕', shortLabel: '叫號', icon: Tv },
    { id: 'admin', label: '結算與後台', shortLabel: '後台', icon: BarChart3 },
  ];

  const statusConfig = {
    connected: {
      dot: 'bg-emerald-400',
      bg: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200',
      label: '🟢 已連接',
    },
    demo: {
      dot: 'bg-amber-400',
      bg: 'bg-amber-500/15 border-amber-500/40 text-amber-200',
      label: '🟡 本機演示模式',
    },
    error: {
      dot: 'bg-rose-500',
      bg: 'bg-rose-500/20 border-rose-500/50 text-rose-200',
      label: '🔴 連線異常',
    },
  };

  const statusInfo = statusConfig[connectionStatus] || statusConfig.demo;

  return (
    <header className="sticky top-0 z-30 bg-slate-900 text-white shadow-lg border-b border-slate-800">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        {/* 左上角品牌 */}
        <div className="flex items-center gap-2.5 order-1 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shadow-sm shrink-0">
            <Store className="w-6 h-6" strokeWidth={2.5} />
          </div>
          <div className="leading-tight">
            <h1 className="text-base sm:text-lg font-black tracking-tight text-white whitespace-nowrap">
              小食部 POS 系統
            </h1>
            <p className="text-[11px] text-slate-400 hidden 2xl:block whitespace-nowrap">
              儲值點餐・KDS 出餐・即時結算
            </p>
          </div>
        </div>

        {/* 右上角連線狀態、試算表與自動／手動同步（縮放時優先固定於右上角，僅極窄螢幕才換行） */}
        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 order-2 xl:order-3 ml-auto xl:ml-0">
          <button
            type="button"
            onClick={onOpenSettings}
            title="點擊切換演示模式或設定 GAS API 網址"
            className={`min-h-[48px] px-2.5 sm:px-3 rounded-xl border text-xs sm:text-sm font-bold flex items-center gap-1.5 transition hover:brightness-110 whitespace-nowrap ${statusInfo.bg}`}
          >
            <span>{statusInfo.label}</span>
            <Settings className="w-4 h-4 opacity-75 hidden sm:inline shrink-0" />
          </button>

          {hasSheetUrl && !isSheetLocked && sheetUrl ? (
            <a
              href={sheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[48px] px-2.5 sm:px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 transition shadow-sm whitespace-nowrap"
              title="在新分頁開啟 Google 試算表資料庫"
            >
              <ExternalLink className="w-4 h-4 shrink-0" />
              <span className="hidden md:inline">開啟試算表</span>
            </a>
          ) : hasSheetUrl && isSheetLocked ? (
            <button
              type="button"
              onClick={onRequestLockedSheet || onOpenSettings}
              className="min-h-[48px] px-2.5 sm:px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs sm:text-sm font-bold flex items-center gap-1.5 transition whitespace-nowrap"
              title="開啟試算表需先輸入「結算與後台」密碼解鎖"
            >
              <Lock className="w-4 h-4 shrink-0 text-amber-400" />
              <span className="hidden md:inline">開啟試算表</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[48px] px-2.5 sm:px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs sm:text-sm font-bold flex items-center gap-1.5 transition whitespace-nowrap"
              title="設定 Google 試算表與 GAS 連線"
            >
              <ExternalLink className="w-4 h-4 shrink-0" />
              <span className="hidden md:inline">設定試算表</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleAutoSync}
            title={
              autoSync
                ? `已開啟自動同步（每 ${role === 'kitchen' || role === 'display' ? 4 : autoSyncIntervalSec} 秒），點擊可暫停。上次同步：${lastSyncedAt || '--:--:--'}`
                : `自動同步已暫停，點擊可開啟。上次同步：${lastSyncedAt || '--:--:--'}`
            }
            className={`min-h-[48px] px-2.5 sm:px-3 rounded-xl border text-xs sm:text-sm font-bold flex items-center gap-1.5 transition whitespace-nowrap ${
              autoSync
                ? 'bg-sky-500/15 border-sky-400/40 text-sky-200 hover:bg-sky-500/25'
                : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                autoSync ? 'bg-sky-400 animate-pulse' : 'bg-slate-500'
              }`}
            />
            <span className="hidden lg:inline">
              {autoSync
                ? `自動同步 ${role === 'kitchen' || role === 'display' ? 4 : autoSyncIntervalSec}s`
                : '自動同步：關'}
            </span>
            <span className="lg:hidden">
              {autoSync ? `${role === 'kitchen' || role === 'display' ? 4 : autoSyncIntervalSec}s` : '停'}
            </span>
          </button>

          <button
            type="button"
            onClick={onManualSync}
            disabled={isSyncing}
            title={`手動立即重新同步最新資料（上次同步：${lastSyncedAt || '--:--:--'}）`}
            className="min-h-[48px] min-w-[48px] px-2.5 sm:px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold transition disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`w-5 h-5 shrink-0 ${isSyncing ? 'animate-spin text-amber-400' : ''}`} />
            <span className="hidden 2xl:inline">手動同步</span>
          </button>

          {unlockedRoles && unlockedRoles.size > 0 && onLockAll && (
            <button
              type="button"
              onClick={onLockAll}
              title="立即鎖定所有受密碼保護的頁面並返回點餐收銀台"
              className="min-h-[48px] px-2.5 sm:px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold transition whitespace-nowrap"
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span className="hidden md:inline">鎖定頁面</span>
            </button>
          )}
        </div>

        {/* 角色切換（寬螢幕置中單行；縮放時自動退至第二行，讓連線與更新資訊穩居右上角） */}
        <nav className="flex items-center bg-slate-800/90 p-1 rounded-xl border border-slate-700/80 gap-1 order-3 w-full xl:order-2 xl:w-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = role === tab.id;
            const needsLockIcon =
              tab.id !== 'pos' &&
              Boolean(passwordPolicy?.[tab.id]?.enabled) &&
              !(unlockedRoles && unlockedRoles.has(tab.id));
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onRoleChange(tab.id)}
                className={`flex-1 xl:flex-none min-h-[48px] px-3 sm:px-4 rounded-lg font-bold text-sm sm:text-base flex items-center justify-center gap-1.5 sm:gap-2 transition-all whitespace-nowrap ${
                  active
                    ? 'bg-amber-400 text-slate-950 shadow-md'
                    : 'text-slate-300 hover:text-white hover:bg-slate-700/80'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden">{tab.shortLabel}</span>
                {needsLockIcon && (
                  <Lock className="w-3.5 h-3.5 opacity-75 shrink-0" aria-label="需要密碼" />
                )}
                {tab.badge > 0 && (
                  <span
                    className={`min-w-[24px] h-6 px-1.5 rounded-full text-xs font-black flex items-center justify-center ${
                      active
                        ? 'bg-slate-950 text-amber-400'
                        : 'bg-rose-500 text-white animate-pulse'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
