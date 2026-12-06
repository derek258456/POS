import React, { useState, useEffect, useCallback, useRef } from 'react';
import Navbar from './components/Navbar.jsx';
import PosView from './components/PosView.jsx';
import KitchenView from './components/KitchenView.jsx';
import AdminView from './components/AdminView.jsx';
import TopupModal from './components/TopupModal.jsx';
import OrderSuccessModal from './components/OrderSuccessModal.jsx';
import Toast from './components/Toast.jsx';
import { api, loadSettings, saveSettings, isUsingDemoMode, validateGasUrl } from './services/api.js';
import { formatTimeOnly, formatDateTime } from './utils/format.js';
import { playNewOrderChime } from './utils/sound.js';

const VALID_ROLES = ['pos', 'kitchen', 'admin'];

function getRoleFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const r = String(params.get('role') || 'pos').toLowerCase();
    return VALID_ROLES.includes(r) ? r : 'pos';
  } catch (err) {
    return 'pos';
  }
}

function makeOrderKey(order) {
  return `${order.pickupNo}|${order.orderTime}`;
}

export default function App() {
  const [role, setRole] = useState(() => getRoleFromUrl());
  const [adminTabRequest, setAdminTabRequest] = useState({ tab: 'dashboard', seq: 0 });
  const [settings, setSettings] = useState(() => loadSettings());

  // 核心資料狀態
  const [menu, setMenu] = useState([]);
  const [members, setMembers] = useState([]);
  const [pendingOrders, setPendingOrders] = useState([]);
  const [todayOrders, setTodayOrders] = useState([]);
  const [todayLogs, setTodayLogs] = useState([]);
  const [resolvedSheetUrl, setResolvedSheetUrl] = useState(() => loadSettings().sheetUrl || '');

  // POS & UI 狀態
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [topupModalState, setTopupModalState] = useState({
    open: false,
    member: null,
    mode: 'topup',
  });
  const [orderSuccessResult, setOrderSuccessResult] = useState(null);

  // 同步與連線狀態
  const [connectionStatus, setConnectionStatus] = useState(() =>
    isUsingDemoMode(loadSettings()) ? 'demo' : 'connected'
  );
  const [lastSyncError, setLastSyncError] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [isKitchenPolling, setIsKitchenPolling] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [toasts, setToasts] = useState([]);

  // Refs：防止重複輪詢與 Optimistic UI 競態回彈
  const seenPendingKeysRef = useRef(new Set());
  const initializedPendingRef = useRef(false);
  const optimisticCompletedRef = useRef(new Set());
  const initSyncInFlightRef = useRef(false);
  const pollingInFlightRef = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const pushToast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // 切換角色並同步網址 ?role=
  const handleRoleChange = useCallback((nextRole, { targetAdminTab } = {}) => {
    if (!VALID_ROLES.includes(nextRole)) return;
    setRole(nextRole);
    if (nextRole === 'admin') {
      setAdminTabRequest((prev) => ({
        tab: targetAdminTab || 'dashboard',
        seq: prev.seq + 1,
      }));
    }
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('role', nextRole);
      window.history.replaceState(null, '', url.toString());
    } catch (err) {
      // 忽略 history API 限制
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRole(getRoleFromUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // 載入全部初始化資料（getInitData）
  const fetchInitData = useCallback(
    async (activeSettings, { silent = false, manual = false } = {}) => {
      if (initSyncInFlightRef.current) return;
      initSyncInFlightRef.current = true;
      setIsSyncing(true);
      const demo = isUsingDemoMode(activeSettings);
      try {
        const data = await api.getInitData(activeSettings);
        const filteredPending = (data.pendingOrders || []).filter(
          (o) => !optimisticCompletedRef.current.has(makeOrderKey(o))
        );

        const syncedTime = formatTimeOnly(data.serverTime || formatDateTime(new Date()));
        setMenu(data.menu || []);
        setMembers(data.members || []);
        setPendingOrders(filteredPending);
        setTodayOrders(data.todayOrders || []);
        setTodayLogs(data.todayLogs || []);
        setLastSyncedAt(syncedTime);

        // 更新已知待出餐訂單清單（初次載入不觸發提示音）
        seenPendingKeysRef.current = new Set(filteredPending.map(makeOrderKey));
        initializedPendingRef.current = true;

        if (data.sheetUrl) {
          setResolvedSheetUrl(data.sheetUrl);
        } else if (activeSettings.sheetUrl) {
          setResolvedSheetUrl(activeSettings.sheetUrl);
        } else {
          setResolvedSheetUrl('');
        }

        setConnectionStatus(demo ? 'demo' : 'connected');
        setLastSyncError('');
        if (manual) {
          pushToast(`已手動同步最新資料（${syncedTime}）`, 'info');
        }
      } catch (err) {
        const msg = err?.message || '無法連線至後端';
        setConnectionStatus(demo ? 'demo' : 'error');
        setLastSyncError(demo ? '' : msg);
        if (!silent) {
          pushToast(`同步資料失敗：${msg}`, 'error');
        }
      } finally {
        initSyncInFlightRef.current = false;
        setIsSyncing(false);
      }
    },
    [pushToast]
  );

  // 初始載入與連線模式變更時重新同步
  const settingsDataKey = `${settings.demoMode}|${settings.gasUrl}|${settings.sheetUrl}`;
  useEffect(() => {
    fetchInitData(settings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsDataKey, fetchInitData]);

  // 切換至 Admin 或 POS 時背景更新一次，確保帳目與庫存為最新
  useEffect(() => {
    if (role === 'admin' || role === 'pos') {
      fetchInitData(settings, { silent: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, fetchInitData]);

  // POS 與 Admin 自動定時重新同步資料（可開關與自訂秒數，分頁隱藏時自動暫停省配額）
  useEffect(() => {
    if (role === 'kitchen' || !settings.autoSync) return;
    const intervalMs = Math.max(5, Number(settings.autoSyncIntervalSec || 10)) * 1000;
    const timerId = setInterval(() => {
      if (document.hidden) return;
      fetchInitData(settings, { silent: true });
    }, intervalMs);
    return () => clearInterval(timerId);
  }, [role, settings, fetchInitData]);

  // 視窗切回前景時自動補同步一次，避免平板休眠喚醒後看到舊資料
  useEffect(() => {
    if (!settings.autoSync) return;
    const handleVisibilityChange = () => {
      if (document.hidden) return;
      if (role === 'kitchen') {
        pollPendingOrders();
      } else {
        fetchInitData(settings, { silent: true });
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, settings, fetchInitData]);

  // 廚房 KDS 輕量輪詢（getPendingOrders）
  const pollPendingOrders = useCallback(
    async ({ manual = false } = {}) => {
      if (pollingInFlightRef.current) return;
      pollingInFlightRef.current = true;
      if (manual) setIsKitchenPolling(true);
      const demo = isUsingDemoMode(settings);
      try {
        const data = await api.getPendingOrders(settings);
        const incoming = (data.pendingOrders || []).filter(
          (o) => !optimisticCompletedRef.current.has(makeOrderKey(o))
        );

        // 檢查是否有新進訂單並播放提示音
        if (initializedPendingRef.current) {
          const hasNewOrder = incoming.some((o) => !seenPendingKeysRef.current.has(makeOrderKey(o)));
          if (hasNewOrder && soundEnabledRef.current) {
            playNewOrderChime();
          }
        }
        seenPendingKeysRef.current = new Set(incoming.map(makeOrderKey));
        initializedPendingRef.current = true;

        setPendingOrders(incoming);
        setLastSyncedAt(formatTimeOnly(data.serverTime || formatDateTime(new Date())));
        setConnectionStatus(demo ? 'demo' : 'connected');
        if (manual) {
          pushToast('已同步最新待出餐訂單', 'info');
        }
      } catch (err) {
        setConnectionStatus(demo ? 'demo' : 'error');
        if (manual) {
          pushToast(`重新整理失敗：${err?.message || '連線異常'}`, 'error');
        }
      } finally {
        pollingInFlightRef.current = false;
        if (manual) setIsKitchenPolling(false);
      }
    },
    [settings, pushToast]
  );

  // KDS 每 4 秒自動輪詢（跟隨自動同步開關，關閉時仍可手動整理）
  useEffect(() => {
    if (role !== 'kitchen') return;
    pollPendingOrders();
    if (!settings.autoSync) return;
    const intervalId = setInterval(() => {
      if (document.hidden) return;
      pollPendingOrders();
    }, 4000);
    return () => clearInterval(intervalId);
  }, [role, settings.autoSync, pollPendingOrders]);

  /* ==================== 業務操作處理 ==================== */

  // 1. 建立訂單（POS）
  const handleSubmitOrder = async (payload) => {
    try {
      const res = await api.createOrder(settings, payload);
      if (res.menu) setMenu(res.menu);
      if (res.updatedMember) {
        setMembers((prev) =>
          prev.map((m) => (m.id === res.updatedMember.id ? res.updatedMember : m))
        );
      }
      if (res.order) {
        const key = makeOrderKey(res.order);
        seenPendingKeysRef.current.add(key);
        setPendingOrders((prev) => [...prev, res.order]);
        setTodayOrders((prev) => [...prev, res.order]);
      }
      if (res.newLog) {
        setTodayLogs((prev) => [...prev, res.newLog]);
      }
      setOrderSuccessResult(res);
    } catch (err) {
      pushToast(err?.message || '下單失敗，請檢查庫存或會員餘額', 'error');
      // 失敗時自動重抓最新庫存與餘額，避免畫面停留在舊狀態
      fetchInitData(settings, { silent: true });
      throw err;
    }
  };

  // 2. 新增會員 / 現場儲值
  const handleTopupSubmit = async (payload) => {
    const res = await api.topupMember(settings, payload);
    if (res.member) {
      setMembers((prev) => {
        const exists = prev.some((m) => m.id === res.member.id);
        return exists
          ? prev.map((m) => (m.id === res.member.id ? res.member : m))
          : [...prev, res.member];
      });
      setSelectedMemberId(res.member.id);
    }
    if (res.newLog) {
      setTodayLogs((prev) => [...prev, res.newLog]);
    }
    pushToast(
      res.isNew
        ? `已開戶：${res.member.name} (${res.member.id})，可用餘額 HK$${res.member.balance}`
        : `儲值成功！${res.member.name} 最新餘額 HK$${res.member.balance}`,
      'success'
    );
    return res;
  };

  // 3. 廚房完成出餐（Optimistic UI）
  const handleCompleteOrder = async (order) => {
    const key = makeOrderKey(order);
    optimisticCompletedRef.current.add(key);

    // 樂觀更新：立即從看板移除並更新今日訂單狀態
    setPendingOrders((prev) => prev.filter((o) => makeOrderKey(o) !== key));
    setTodayOrders((prev) =>
      prev.map((o) =>
        makeOrderKey(o) === key
          ? { ...o, status: '已出餐', completedTime: formatDateTime(new Date()) }
          : o
      )
    );

    try {
      const res = await api.completeOrder(settings, {
        pickupNo: order.pickupNo,
        orderTime: order.orderTime,
      });
      if (res.order) {
        setTodayOrders((prev) =>
          prev.map((o) => (makeOrderKey(o) === key ? res.order : o))
        );
      }
      pushToast(`取餐編號 ${order.pickupNo} 已完成出餐`, 'success');
    } catch (err) {
      // 同步失敗時回滾卡片
      setPendingOrders((prev) => {
        const exists = prev.some((o) => makeOrderKey(o) === key);
        return exists ? prev : [...prev, order];
      });
      setTodayOrders((prev) =>
        prev.map((o) => (makeOrderKey(o) === key ? order : o))
      );
      pushToast(`標記出餐失敗，已還原卡片：${err?.message || '連線異常'}`, 'error');
    } finally {
      optimisticCompletedRef.current.delete(key);
    }
  };

  // 4. 作廢訂單並自動退款（Admin）
  const handleVoidOrder = async (order) => {
    try {
      const res = await api.voidOrder(settings, {
        pickupNo: order.pickupNo,
        orderTime: order.orderTime,
      });
      const key = makeOrderKey(order);
      setPendingOrders((prev) => prev.filter((o) => makeOrderKey(o) !== key));
      if (res.order) {
        setTodayOrders((prev) =>
          prev.map((o) => (makeOrderKey(o) === key ? res.order : o))
        );
      }
      if (res.menu) setMenu(res.menu);
      if (res.updatedMember) {
        setMembers((prev) =>
          prev.map((m) => (m.id === res.updatedMember.id ? res.updatedMember : m))
        );
      }
      if (res.newLog) {
        setTodayLogs((prev) => [...prev, res.newLog]);
      }
      pushToast(`訂單 ${order.pickupNo} 已作廢，庫存與會員餘額已自動退回`, 'success');
    } catch (err) {
      pushToast(`作廢退款失敗：${err?.message || '請重試'}`, 'error');
      throw err;
    }
  };

  // 5. 修改 / 新增餐單品項（Admin）
  const handleUpdateMenuItem = async (payload) => {
    try {
      const res = await api.updateMenuItem(settings, payload);
      if (res.item) {
        setMenu((prev) => prev.map((m) => (m.id === res.item.id ? res.item : m)));
      }
      pushToast(`已更新「${payload.name}」價格與庫存`, 'success');
    } catch (err) {
      pushToast(`更新餐單失敗：${err?.message || '請重試'}`, 'error');
    }
  };

  const handleAddMenuItem = async (payload) => {
    try {
      const res = await api.addMenuItem(settings, payload);
      if (res.item) {
        setMenu((prev) => [...prev, res.item]);
      }
      pushToast(`已新增品項「${res.item?.name || payload.name}」`, 'success');
    } catch (err) {
      pushToast(`新增品項失敗：${err?.message || '請重試'}`, 'error');
    }
  };

  // 6. 儲存連線設定與演示模式切換
  const handleSaveSettings = (next) => {
    if (!next.demoMode) {
      const urlErr = validateGasUrl(next.gasUrl);
      if (urlErr) {
        pushToast(urlErr, 'error');
        return false;
      }
    }
    const saved = saveSettings(next);
    setSettings(saved);
    setResolvedSheetUrl(saved.sheetUrl || '');
    setLastSyncError('');
    pushToast(
      isUsingDemoMode(saved)
        ? '已切換至「本機演示模式」'
        : '已關閉演示模式，正在連線至 Google Sheets...',
      'success'
    );
    return true;
  };

  const handleTestConnection = async (gasUrl) => {
    const res = await api.testConnection(gasUrl);
    if (res.sheetUrl) {
      setResolvedSheetUrl(res.sheetUrl);
    }
    return res;
  };

  const handleToggleAutoSync = () => {
    const nextAutoSync = !settings.autoSync;
    const saved = saveSettings({ ...settings, autoSync: nextAutoSync });
    setSettings(saved);
    pushToast(
      nextAutoSync
        ? `已開啟自動重新同步（每 ${role === 'kitchen' ? 4 : saved.autoSyncIntervalSec} 秒）`
        : '已暫停自動同步（您仍可隨時點擊手動同步）',
      'info'
    );
  };

  const handleUpdateAutoSyncConfig = (patch) => {
    const saved = saveSettings({ ...settings, ...patch });
    setSettings(saved);
    pushToast(
      saved.autoSync
        ? `自動同步設定已更新（POS / 後台每 ${saved.autoSyncIntervalSec} 秒）`
        : '已暫停自動同步（可隨時手動同步）',
      'info'
    );
  };

  const handleManualSync = () => {
    if (role === 'kitchen') {
      pollPendingOrders({ manual: true });
    } else {
      fetchInitData(settings, { manual: true });
    }
  };

  const handleResetDemo = () => {
    api.resetDemoData();
    setSelectedMemberId('');
    fetchInitData(settings);
    pushToast('本機演示資料已重置為預設範例', 'info');
  };

  const handleOpenSettingsFromNavbar = () => {
    handleRoleChange('admin', { targetAdminTab: 'settings' });
  };

  const handleOpenTopupModal = (member = null, mode = 'topup') => {
    setTopupModalState({ open: true, member, mode });
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      <Navbar
        role={role}
        onRoleChange={handleRoleChange}
        pendingCount={pendingOrders.length}
        connectionStatus={connectionStatus}
        sheetUrl={resolvedSheetUrl}
        isSyncing={isSyncing || isKitchenPolling}
        autoSync={settings.autoSync}
        autoSyncIntervalSec={settings.autoSyncIntervalSec}
        lastSyncedAt={lastSyncedAt}
        onToggleAutoSync={handleToggleAutoSync}
        onManualSync={handleManualSync}
        onOpenSettings={handleOpenSettingsFromNavbar}
      />

      <main className="flex-1 pb-8">
        {role === 'pos' && (
          <PosView
            menu={menu}
            members={members}
            selectedMemberId={selectedMemberId}
            onSelectMember={setSelectedMemberId}
            onOpenTopupModal={handleOpenTopupModal}
            onSubmitOrder={handleSubmitOrder}
          />
        )}

        {role === 'kitchen' && (
          <KitchenView
            pendingOrders={pendingOrders}
            soundEnabled={soundEnabled}
            onToggleSound={setSoundEnabled}
            autoSync={settings.autoSync}
            lastSyncedAt={lastSyncedAt}
            isPolling={isKitchenPolling}
            onManualRefresh={() => pollPendingOrders({ manual: true })}
            onCompleteOrder={handleCompleteOrder}
          />
        )}

        {role === 'admin' && (
          <AdminView
            tabRequest={adminTabRequest}
            menu={menu}
            members={members}
            todayOrders={todayOrders}
            todayLogs={todayLogs}
            settings={settings}
            connectionStatus={connectionStatus}
            lastSyncError={lastSyncError}
            lastSyncedAt={lastSyncedAt}
            isSyncing={isSyncing}
            onManualSync={handleManualSync}
            onUpdateAutoSyncConfig={handleUpdateAutoSyncConfig}
            onSaveSettings={handleSaveSettings}
            onTestConnection={handleTestConnection}
            onResetDemo={handleResetDemo}
            onVoidOrder={handleVoidOrder}
            onUpdateMenuItem={handleUpdateMenuItem}
            onAddMenuItem={handleAddMenuItem}
            onOpenTopupModal={handleOpenTopupModal}
          />
        )}
      </main>

      {/* 快捷開戶 / 現場儲值彈窗 */}
      <TopupModal
        open={topupModalState.open}
        members={members}
        initialMember={topupModalState.member}
        initialMode={topupModalState.mode}
        onClose={() => setTopupModalState((s) => ({ ...s, open: false }))}
        onSubmit={handleTopupSubmit}
      />

      {/* 下單成功特大取餐編號彈窗 */}
      <OrderSuccessModal
        result={orderSuccessResult}
        onClose={() => setOrderSuccessResult(null)}
      />

      {/* 全域通知 Toast */}
      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
