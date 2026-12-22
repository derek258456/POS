import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  BarChart3,
  ClipboardList,
  UtensilsCrossed,
  Users,
  Settings,
  TrendingUp,
  Wallet,
  Banknote,
  Coins,
  PiggyBank,
  Trophy,
  RotateCcw,
  Search,
  Plus,
  Save,
  Loader2,
  Plug,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Trash2,
  UserPlus,
  RefreshCw,
  X,
  Printer,
  Download,
  Calculator,
  Sparkles,
  Lock,
  KeyRound,
  ShieldCheck,
} from 'lucide-react';
import { formatHKD, formatTimeOnly, roundCurrency } from '../utils/format.js';
import { getComboPriceSummary } from '../utils/combos.js';
import { validateGasUrl } from '../services/api.js';
import {
  exportDailySettlementCsv,
  exportDailySettlementExcel,
  printClosingReconciliationSlip,
} from '../utils/exportReport.js';
import ConfirmModal from './ConfirmModal.jsx';

export default function AdminView({
  tabRequest,
  menu,
  combos = [],
  members,
  memberStats = {},
  todayOrders,
  todayLogs,
  settings,
  connectionStatus,
  lastSyncError,
  lastSyncedAt,
  isSyncing,
  onManualSync,
  onUpdateAutoSyncConfig,
  onFetchMemberHistory,
  onSaveSettings,
  onTestConnection,
  onResetDemo,
  onVoidOrder,
  onUpdateMenuItem,
  onAddMenuItem,
  onSaveCombo,
  onDeleteCombo,
  onNavigateTopup,
  passwordPolicy = null,
  verifiedAdminPassword = '',
  onUpdatePagePasswords,
  onLockAll,
}) {
  const [activeTab, setActiveTab] = useState(tabRequest?.tab || 'dashboard');
  const gasInputRef = useRef(null);
  const dirtyMenuIdsRef = useRef(new Set());

  // 允許外部點擊 Navbar 設定按鈕時直接切換至對應頁籤而不重設表單輸入
  useEffect(() => {
    if (tabRequest?.tab) {
      setActiveTab(tabRequest.tab);
    }
  }, [tabRequest?.tab, tabRequest?.seq]);

  // 訂單管理篩選
  const [orderStatusFilter, setOrderStatusFilter] = useState('全部');
  const [orderQuery, setOrderQuery] = useState('');
  const [voidTarget, setVoidTarget] = useState(null);
  const [voidLoading, setVoidLoading] = useState(false);

  // 餐單編輯草稿與搜尋篩選
  const [menuDrafts, setMenuDrafts] = useState({});
  const [menuQuery, setMenuQuery] = useState('');
  const [menuFilter, setMenuFilter] = useState('全部'); // '全部' | '低庫存' | '已下架' | 分類名
  const [savingMenuId, setSavingMenuId] = useState('');
  const [newItemForm, setNewItemForm] = useState({
    category: '小食',
    name: '',
    price: '',
    costPrice: '',
    stock: '30',
  });
  const [addingItem, setAddingItem] = useState(false);

  // 套餐自動優惠規則表單
  const [newComboName, setNewComboName] = useState('');
  const [newComboDiscount, setNewComboDiscount] = useState('5');
  const [newComboItems, setNewComboItems] = useState([
    { id: '', qty: '1' },
    { id: '', qty: '1' },
  ]);
  const [comboFormError, setComboFormError] = useState('');
  const [savingCombo, setSavingCombo] = useState(false);
  const [togglingComboId, setTogglingComboId] = useState('');
  const [deleteComboTarget, setDeleteComboTarget] = useState(null);
  const [deletingCombo, setDeletingCombo] = useState(false);

  // 會員搜尋與歷史查詢
  const [memberQuery, setMemberQuery] = useState('');
  const [selectedHistoryMemberId, setSelectedHistoryMemberId] = useState('');
  const [memberHistory, setMemberHistory] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [historySubTab, setHistorySubTab] = useState('orders'); // 'orders' | 'logs'

  // 系統設定表單
  const [gasUrlInput, setGasUrlInput] = useState(settings.gasUrl || '');
  const [sheetUrlInput, setSheetUrlInput] = useState(settings.sheetUrl || '');
  const [demoModeInput, setDemoModeInput] = useState(Boolean(settings.demoMode));
  const [settingsError, setSettingsError] = useState('');
  const [testingConn, setTestingConn] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  // 頁面存取密碼管理表單（同步儲存於 Google Sheets「頁面密碼」工作表）
  const PROTECTED_ROLES_META = [
    { role: 'topup', label: '增值餘額' },
    { role: 'kitchen', label: '廚房出餐區' },
    { role: 'display', label: '叫號螢幕' },
    { role: 'admin', label: '結算與後台' },
  ];
  const [pwdDrafts, setPwdDrafts] = useState({
    topup: { enabled: true, password: '' },
    kitchen: { enabled: true, password: '' },
    display: { enabled: true, password: '' },
    admin: { enabled: true, password: '' },
  });
  const [bulkPwdInput, setBulkPwdInput] = useState('');
  const [currentAdminPwdInput, setCurrentAdminPwdInput] = useState(verifiedAdminPassword || '');
  const [savingPasswords, setSavingPasswords] = useState(false);
  const [pwdError, setPwdError] = useState('');

  useEffect(() => {
    if (!passwordPolicy) return;
    setPwdDrafts((prev) => ({
      topup: {
        enabled: Boolean(passwordPolicy.topup?.enabled),
        password: prev.topup?.password || '',
      },
      kitchen: {
        enabled: Boolean(passwordPolicy.kitchen?.enabled),
        password: prev.kitchen?.password || '',
      },
      display: {
        enabled: Boolean(passwordPolicy.display?.enabled),
        password: prev.display?.password || '',
      },
      admin: {
        enabled: Boolean(passwordPolicy.admin?.enabled),
        password: prev.admin?.password || '',
      },
    }));
  }, [passwordPolicy]);

  useEffect(() => {
    if (verifiedAdminPassword) {
      setCurrentAdminPwdInput(verifiedAdminPassword);
    }
  }, [verifiedAdminPassword]);

  useEffect(() => {
    setGasUrlInput(settings.gasUrl || '');
    setSheetUrlInput(settings.sheetUrl || '');
    setDemoModeInput(Boolean(settings.demoMode));
  }, [settings]);

  // 同步 menu 草稿（保留管理員正在編輯中、尚未儲存的項目，避免被背景自動同步覆蓋）
  useEffect(() => {
    setMenuDrafts((prev) => {
      const next = {};
      menu.forEach((m) => {
        if (dirtyMenuIdsRef.current.has(m.id) && prev[m.id]) {
          next[m.id] = prev[m.id];
        } else {
          next[m.id] = {
            category: m.category,
            name: m.name,
            price: String(m.price),
            costPrice: String(m.costPrice ?? 0),
            stock: String(m.stock),
            active: Boolean(m.active),
          };
        }
      });
      return next;
    });
  }, [menu]);

  /* ==================== 1. 儀表板即時對帳指標 ==================== */
  const stats = useMemo(() => {
    const validOrders = todayOrders.filter((o) => o.status !== '已作廢');
    const pendingCount = todayOrders.filter((o) => o.status === '待出餐').length;
    const completedCount = todayOrders.filter((o) => o.status === '已出餐').length;
    const voidedCount = todayOrders.filter((o) => o.status === '已作廢').length;

    const totalRevenue = roundCurrency(validOrders.reduce((s, o) => s + Number(o.total || 0), 0));
    const memberDeductionTotal = roundCurrency(
      validOrders
        .filter((o) => o.paymentMethod === '儲值扣款')
        .reduce((s, o) => s + Number(o.total || 0), 0)
    );
    const guestCashTotal = roundCurrency(
      validOrders
        .filter((o) => o.paymentMethod === '訪客現金')
        .reduce((s, o) => s + Number(o.total || 0), 0)
    );

    // 今日現場現金儲值總額（取自今日流水帳）
    const cashTopupTotal = roundCurrency(
      todayLogs
        .filter((l) => l.type === '現金儲值')
        .reduce((s, l) => s + Math.max(0, Number(l.amount || 0)), 0)
    );

    // 現場應收現金總額 = 今日現金儲值 + 今日訪客現金
    const cashOnHandTotal = roundCurrency(cashTopupTotal + guestCashTotal);

    // 所有會員尚餘未消費儲值總額
    const totalRemainingMemberBalance = roundCurrency(
      members.reduce((s, m) => s + Number(m.balance || 0), 0)
    );

    // 建立目前餐單成本價對照表（若舊訂單明細未記錄下單時成本價，回退使用目前後台成本價）
    const menuCostById = {};
    const menuCostByName = {};
    menu.forEach((m) => {
      const c = roundCurrency(m.costPrice || 0);
      if (m.id) menuCostById[m.id] = c;
      if (m.name) menuCostByName[m.name] = c;
    });

    // 各小食品項銷量排行榜 + 今日總成本與預估淨毛利
    const itemSalesMap = {};
    let totalCost = 0;

    validOrders.forEach((order) => {
      (order.items || []).forEach((it) => {
        const key = it.name || it.id;
        const qty = Number(it.qty || 0);
        const rev = roundCurrency(Number(it.subtotal || it.price * qty || 0));
        const unitCost =
          Number(it.costPrice || 0) > 0
            ? roundCurrency(it.costPrice)
            : menuCostById[it.id] ?? menuCostByName[it.name] ?? 0;
        const itemCost = roundCurrency(unitCost * qty);
        totalCost = roundCurrency(totalCost + itemCost);

        if (!itemSalesMap[key]) {
          itemSalesMap[key] = { name: it.name || it.id, qty: 0, revenue: 0, cost: 0, profit: 0 };
        }
        itemSalesMap[key].qty += qty;
        itemSalesMap[key].revenue = roundCurrency(itemSalesMap[key].revenue + rev);
        itemSalesMap[key].cost = roundCurrency(itemSalesMap[key].cost + itemCost);
        itemSalesMap[key].profit = roundCurrency(
          itemSalesMap[key].revenue - itemSalesMap[key].cost
        );
      });
    });

    const grossProfit = roundCurrency(totalRevenue - totalCost);
    const grossMarginPct =
      totalRevenue > 0 ? Math.round((grossProfit / totalRevenue) * 100) : 0;

    const leaderboard = Object.values(itemSalesMap).sort((a, b) => {
      if (b.qty !== a.qty) return b.qty - a.qty;
      return b.revenue - a.revenue;
    });

    return {
      totalOrdersCount: todayOrders.length,
      validOrdersCount: validOrders.length,
      pendingCount,
      completedCount,
      voidedCount,
      totalRevenue,
      totalCost,
      grossProfit,
      grossMarginPct,
      memberDeductionTotal,
      guestCashTotal,
      cashTopupTotal,
      cashOnHandTotal,
      totalRemainingMemberBalance,
      leaderboard,
    };
  }, [todayOrders, todayLogs, members, menu]);

  /* ==================== 2. 訂單管理篩選 ==================== */
  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase();
    return [...todayOrders]
      .reverse()
      .filter((o) => {
        if (orderStatusFilter !== '全部' && o.status !== orderStatusFilter) return false;
        if (!q) return true;
        return (
          String(o.pickupNo || '').toLowerCase().includes(q) ||
          String(o.memberName || '').toLowerCase().includes(q) ||
          String(o.memberId || '').toLowerCase().includes(q) ||
          String(o.itemsText || '').toLowerCase().includes(q)
        );
      });
  }, [todayOrders, orderStatusFilter, orderQuery]);

  /* ==================== 2b. 餐單與庫存搜尋篩選（補貨用） ==================== */
  const singleMenuItems = useMemo(
    () => menu.filter((m) => m.category !== '套餐'),
    [menu]
  );

  const newComboPreview = useMemo(() => {
    const validRows = newComboItems
      .filter((r) => r.id && Number(r.qty || 0) > 0)
      .map((r) => ({ id: r.id, qty: Math.max(1, Math.floor(Number(r.qty || 1))) }));
    return getComboPriceSummary(
      { items: validRows, discount: Math.max(0, Number(newComboDiscount || 0)) },
      menu
    );
  }, [newComboItems, newComboDiscount, menu]);

  const menuCategories = useMemo(() => {
    const base = ['小食', '飲品'];
    const extras = [];
    menu.forEach((m) => {
      if (m.category && !base.includes(m.category) && !extras.includes(m.category)) {
        extras.push(m.category);
      }
    });
    return [...base, ...extras];
  }, [menu]);

  const lowStockCount = useMemo(
    () => menu.filter((m) => m.active && Number(m.stock || 0) <= 5).length,
    [menu]
  );

  const filteredMenu = useMemo(() => {
    const q = menuQuery.trim().toLowerCase();
    return menu.filter((item) => {
      if (menuFilter === '低庫存') {
        if (!item.active || Number(item.stock || 0) > 5) return false;
      } else if (menuFilter === '已下架') {
        if (item.active) return false;
      } else if (menuFilter !== '全部') {
        if (item.category !== menuFilter) return false;
      }

      if (!q) return true;
      return (
        String(item.id || '').toLowerCase().includes(q) ||
        String(item.name || '').toLowerCase().includes(q) ||
        String(item.category || '').toLowerCase().includes(q)
      );
    });
  }, [menu, menuQuery, menuFilter]);

  /* ==================== 3. 會員搜尋 ==================== */
  const filteredMembers = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.id.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        String(m.phone || '').toLowerCase().includes(q)
    );
  }, [members, memberQuery]);

  const loadMemberHistory = async (memberId) => {
    if (!memberId || !onFetchMemberHistory) return;
    setSelectedHistoryMemberId(memberId);
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const data = await onFetchMemberHistory(memberId);
      setMemberHistory(data);
    } catch (err) {
      setHistoryError(err?.message || '讀取會員歷史紀錄失敗');
      setMemberHistory(null);
    } finally {
      setHistoryLoading(false);
    }
  };

  // 當訂單或會員資料更新時，若正在查看某位會員的歷史檔案，自動重新抓取最新資料
  useEffect(() => {
    if (activeTab === 'members' && selectedHistoryMemberId) {
      loadMemberHistory(selectedHistoryMemberId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayOrders.length, todayLogs.length]);

  const handleConfirmVoid = async () => {
    if (!voidTarget) return;
    setVoidLoading(true);
    try {
      await onVoidOrder(voidTarget);
      setVoidTarget(null);
      if (selectedHistoryMemberId) {
        loadMemberHistory(selectedHistoryMemberId);
      }
    } catch (err) {
      // 錯誤訊息已由 App.jsx Toast 提示
    } finally {
      setVoidLoading(false);
    }
  };

  const updateDraft = (id, patch) => {
    dirtyMenuIdsRef.current.add(id);
    setMenuDrafts((prev) => ({
      ...prev,
      [id]: { ...(prev[id] || {}), ...patch },
    }));
  };

  const adjustDraftStock = (id, delta) => {
    dirtyMenuIdsRef.current.add(id);
    setMenuDrafts((prev) => {
      const curr = prev[id];
      if (!curr) return prev;
      const nextStock = Math.max(0, Math.floor(Number(curr.stock || 0)) + delta);
      return { ...prev, [id]: { ...curr, stock: String(nextStock) } };
    });
  };

  const handleSaveMenuItem = async (id) => {
    const draft = menuDrafts[id];
    if (!draft) return;
    setSavingMenuId(id);
    try {
      await onUpdateMenuItem({
        id,
        category: draft.category,
        name: draft.name,
        price: Number(draft.price),
        costPrice: Number(draft.costPrice || 0),
        stock: Number(draft.stock),
        active: Boolean(draft.active),
      });
      dirtyMenuIdsRef.current.delete(id);
    } finally {
      setSavingMenuId('');
    }
  };

  const handleCreateMenuItem = async (e) => {
    e.preventDefault();
    if (!newItemForm.name.trim()) return;
    setAddingItem(true);
    try {
      await onAddMenuItem({
        category: newItemForm.category,
        name: newItemForm.name.trim(),
        price: Number(newItemForm.price || 0),
        costPrice: Number(newItemForm.costPrice || 0),
        stock: Number(newItemForm.stock || 0),
        active: true,
      });
      setNewItemForm({
        category: newItemForm.category,
        name: '',
        price: '',
        costPrice: '',
        stock: '30',
      });
    } finally {
      setAddingItem(false);
    }
  };

  const handleCreateCombo = async (e) => {
    e.preventDefault();
    setComboFormError('');
    const name = newComboName.trim();
    const discount = roundCurrency(Number(newComboDiscount || 0));
    const mergedMap = {};
    newComboItems.forEach((row) => {
      const id = String(row.id || '').trim();
      const qty = Math.floor(Number(row.qty || 0));
      if (id && qty > 0) {
        mergedMap[id] = (mergedMap[id] || 0) + qty;
      }
    });
    const normalizedItems = Object.entries(mergedMap).map(([id, qty]) => ({ id, qty }));

    if (!name) {
      setComboFormError('請輸入套餐優惠名稱');
      return;
    }
    if (normalizedItems.length === 0) {
      setComboFormError('請至少選擇一項包含的餐點品項');
      return;
    }
    if (Number.isNaN(discount) || discount <= 0) {
      setComboFormError('優惠減免金額必須大於 HK$0');
      return;
    }

    setSavingCombo(true);
    try {
      await onSaveCombo({
        name,
        items: normalizedItems,
        discount,
        active: true,
      });
      setNewComboName('');
      setNewComboDiscount('5');
      setNewComboItems([
        { id: '', qty: '1' },
        { id: '', qty: '1' },
      ]);
    } catch (err) {
      setComboFormError(err?.message || '新增套餐優惠失敗');
    } finally {
      setSavingCombo(false);
    }
  };

  const handleToggleComboActive = async (combo) => {
    setTogglingComboId(combo.id);
    try {
      await onSaveCombo({
        id: combo.id,
        name: combo.name,
        items: combo.items,
        discount: combo.discount,
        active: !combo.active,
      });
    } finally {
      setTogglingComboId('');
    }
  };

  const handleConfirmDeleteCombo = async () => {
    if (!deleteComboTarget) return;
    setDeletingCombo(true);
    try {
      await onDeleteCombo(deleteComboTarget.id);
      setDeleteComboTarget(null);
    } finally {
      setDeletingCombo(false);
    }
  };

  const handleTestConnection = async () => {
    setTestingConn(true);
    setTestResult(null);
    setSettingsError('');
    try {
      const res = await onTestConnection(gasUrlInput);
      const nextSheetUrl = res.sheetUrl || sheetUrlInput.trim();
      setTestResult({ ok: true, ...res });
      if (res.sheetUrl) {
        setSheetUrlInput(res.sheetUrl);
      }
      // 測試連線成功後預設將演示模式切為關閉，方便一鍵套用
      setDemoModeInput(false);
      return { ...res, sheetUrl: nextSheetUrl };
    } catch (err) {
      setTestResult({ ok: false, error: err?.message || '連線失敗' });
      return null;
    } finally {
      setTestingConn(false);
    }
  };

  const handleToggleDemoMode = () => {
    setSettingsError('');
    const nextDemo = !demoModeInput;

    // 使用者想關閉演示模式時，立即檢查是否已填入有效 GAS 網址並直接套用
    if (!nextDemo) {
      const urlErr = validateGasUrl(gasUrlInput);
      if (urlErr) {
        setSettingsError(urlErr);
        gasInputRef.current?.focus();
        return;
      }
      setDemoModeInput(false);
      onSaveSettings({
        gasUrl: gasUrlInput.trim(),
        sheetUrl: sheetUrlInput.trim(),
        demoMode: false,
      });
      return;
    }

    // 切回本機演示模式時立即生效
    setDemoModeInput(true);
    onSaveSettings({
      gasUrl: gasUrlInput.trim(),
      sheetUrl: sheetUrlInput.trim(),
      demoMode: true,
    });
  };

  const handleSaveSettingsSubmit = (e) => {
    e.preventDefault();
    setSettingsError('');
    const trimmedGas = gasUrlInput.trim();
    const trimmedSheet = sheetUrlInput.trim();

    if (!demoModeInput) {
      const urlErr = validateGasUrl(trimmedGas);
      if (urlErr) {
        setSettingsError(urlErr);
        gasInputRef.current?.focus();
        return;
      }
    }

    onSaveSettings({
      gasUrl: trimmedGas,
      sheetUrl: trimmedSheet,
      demoMode: demoModeInput,
    });
  };

  const handleConnectLiveNow = () => {
    setSettingsError('');
    const trimmedGas = gasUrlInput.trim();
    const urlErr = validateGasUrl(trimmedGas);
    if (urlErr) {
      setSettingsError(urlErr);
      gasInputRef.current?.focus();
      return;
    }
    setDemoModeInput(false);
    onSaveSettings({
      gasUrl: trimmedGas,
      sheetUrl: (testResult?.sheetUrl || sheetUrlInput || '').trim(),
      demoMode: false,
    });
  };

  const handleApplyBulkPassword = () => {
    const val = bulkPwdInput.trim();
    if (!val) return;
    setPwdDrafts((prev) => ({
      topup: { ...prev.topup, password: val, enabled: true },
      kitchen: { ...prev.kitchen, password: val, enabled: true },
      display: { ...prev.display, password: val, enabled: true },
      admin: { ...prev.admin, password: val, enabled: true },
    }));
    setBulkPwdInput('');
    setPwdError('');
  };

  const handleSavePasswordsSubmit = async (e) => {
    e.preventDefault();
    if (!onUpdatePagePasswords) return;
    setPwdError('');
    if (passwordPolicy?.admin?.enabled && !currentAdminPwdInput.trim()) {
      setPwdError('請輸入目前的「結算與後台」密碼以確認修改');
      return;
    }
    setSavingPasswords(true);
    try {
      const updates = PROTECTED_ROLES_META.map(({ role }) => ({
        role,
        enabled: Boolean(pwdDrafts[role]?.enabled),
        password: String(pwdDrafts[role]?.password || '').trim(),
      }));
      await onUpdatePagePasswords({
        currentAdminPassword: currentAdminPwdInput.trim(),
        updates,
      });
      setPwdDrafts((prev) => ({
        topup: { ...prev.topup, password: '' },
        kitchen: { ...prev.kitchen, password: '' },
        display: { ...prev.display, password: '' },
        admin: { ...prev.admin, password: '' },
      }));
    } catch (err) {
      setPwdError(err?.message || '儲存頁面密碼失敗');
    } finally {
      setSavingPasswords(false);
    }
  };

  const subTabs = [
    { id: 'dashboard', label: '營收對帳儀表板', icon: BarChart3 },
    { id: 'orders', label: `訂單與作廢退款 (${todayOrders.length})`, icon: ClipboardList },
    { id: 'menu', label: `餐單與庫存 (${menu.length})`, icon: UtensilsCrossed },
    { id: 'combos', label: `套餐自動優惠規則 (${combos.length})`, icon: Sparkles },
    { id: 'members', label: `會員與流水帳 (${members.length})`, icon: Users },
    { id: 'settings', label: '系統與 GAS 設定', icon: Settings },
  ];

  const maxSoldQty = stats.leaderboard[0]?.qty || 1;

  return (
    <div className="max-w-[1600px] mx-auto p-3 sm:p-4 space-y-4">
      {/* 後台子分頁列 */}
      <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-2 flex items-center gap-1.5 overflow-x-auto">
        {subTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[48px] px-4 rounded-2xl font-bold text-sm sm:text-base whitespace-nowrap flex items-center gap-2 transition ${
                active
                  ? 'bg-slate-900 text-amber-400 shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== 1. 即時營收對帳儀表板 ==================== */}
      {activeTab === 'dashboard' && (
        <div className="space-y-4">
          {/* 收市結算匯出與列印操作列 */}
          <div className="bg-white rounded-3xl shadow-sm border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">今日營收與成本毛利即時結算</h2>
              <p className="text-xs text-slate-500">
                可一鍵列印收市對帳單，或匯出多分頁 Excel（含獨立「食品銷售統計」與「營業流水帳」工作表）及 CSV 報表
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  printClosingReconciliationSlip({ stats, membersCount: members.length })
                }
                className="min-h-[48px] px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-black text-sm flex items-center gap-2 shadow-sm transition"
              >
                <Printer className="w-4 h-4" />
                <span>列印收市對帳單</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportDailySettlementExcel({
                    stats,
                    todayOrders,
                    todayLogs,
                    membersCount: members.length,
                  })
                }
                className="min-h-[48px] px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm flex items-center gap-2 shadow-sm transition"
              >
                <Download className="w-4 h-4" />
                <span>匯出 Excel（多分頁）</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportDailySettlementCsv({
                    stats,
                    todayOrders,
                    todayLogs,
                    membersCount: members.length,
                  })
                }
                className="min-h-[48px] px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-bold text-sm flex items-center gap-2 transition"
              >
                <Download className="w-4 h-4" />
                <span>匯出 CSV</span>
              </button>
            </div>
          </div>

          {/* 六大核心財務與毛利卡片 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
            <div className="bg-slate-900 text-white rounded-3xl p-5 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-300">
                <span className="text-sm font-bold">今日總營業額</span>
                <TrendingUp className="w-5 h-5 text-amber-400" />
              </div>
              <div className="mt-3">
                <div className="text-3xl font-black text-amber-400">
                  {formatHKD(stats.totalRevenue)}
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  有效訂單 {stats.validOrdersCount} 單（已作廢 {stats.voidedCount} 單）
                </div>
              </div>
            </div>

            <div className="bg-indigo-950 text-white rounded-3xl p-5 shadow-sm flex flex-col justify-between border border-indigo-800">
              <div className="flex items-center justify-between text-indigo-200">
                <span className="text-sm font-bold">預估淨毛利</span>
                <Calculator className="w-5 h-5 text-emerald-400" />
              </div>
              <div className="mt-3">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span
                    className={`text-3xl font-black ${
                      stats.grossProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {formatHKD(stats.grossProfit)}
                  </span>
                  <span className="text-xs font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                    毛利率 {stats.grossMarginPct}%
                  </span>
                </div>
                <div className="text-xs text-indigo-200/80 mt-1">
                  今日總成本 {formatHKD(stats.totalCost)}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-sm font-bold">會員儲值扣款總額</span>
                <Wallet className="w-5 h-5 text-indigo-500" />
              </div>
              <div className="mt-3">
                <div className="text-3xl font-black text-slate-900">
                  {formatHKD(stats.memberDeductionTotal)}
                </div>
                <div className="text-xs text-slate-500 mt-1">從會員預存帳戶扣除</div>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-sm font-bold">訪客現金總額</span>
                <Banknote className="w-5 h-5 text-emerald-500" />
              </div>
              <div className="mt-3">
                <div className="text-3xl font-black text-slate-900">
                  {formatHKD(stats.guestCashTotal)}
                </div>
                <div className="text-xs text-slate-500 mt-1">非會員現金點餐實收</div>
              </div>
            </div>

            <div className="bg-emerald-600 text-white rounded-3xl p-5 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-emerald-100">
                <span className="text-sm font-bold">現場應收現金總額</span>
                <Coins className="w-5 h-5 text-white" />
              </div>
              <div className="mt-3">
                <div className="text-3xl font-black">{formatHKD(stats.cashOnHandTotal)}</div>
                <div className="text-xs text-emerald-100 mt-1">
                  儲值 {formatHKD(stats.cashTopupTotal)} ＋ 訪客 {formatHKD(stats.guestCashTotal)}
                </div>
              </div>
            </div>

            <div className="bg-amber-50 rounded-3xl p-5 shadow-sm border-2 border-amber-300 flex flex-col justify-between">
              <div className="flex items-center justify-between text-amber-900">
                <span className="text-sm font-bold">會員尚餘未消費儲值</span>
                <PiggyBank className="w-5 h-5 text-amber-600" />
              </div>
              <div className="mt-3">
                <div className="text-3xl font-black text-amber-950">
                  {formatHKD(stats.totalRemainingMemberBalance)}
                </div>
                <div className="text-xs text-amber-800 mt-1">
                  全體 {members.length} 位會員總結餘
                </div>
              </div>
            </div>
          </div>

          {/* 銷量排行榜與今日出餐進度 */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 bg-white rounded-3xl shadow-sm border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="w-6 h-6 text-amber-500" />
                  <h3 className="text-lg font-black text-slate-900">各小食品項銷量排行榜</h3>
                </div>
                <span className="text-xs font-bold text-slate-400">不含已作廢訂單</span>
              </div>

              {stats.leaderboard.length === 0 ? (
                <div className="py-12 text-center text-slate-400 font-bold">
                  今日尚無成交品項紀錄
                </div>
              ) : (
                <div className="space-y-3">
                  {stats.leaderboard.map((row, idx) => {
                    const pct = Math.max(8, Math.round((row.qty / maxSoldQty) * 100));
                    return (
                      <div key={row.name} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm sm:text-base">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-7 h-7 rounded-lg font-black text-xs flex items-center justify-center shrink-0 ${
                                idx === 0
                                  ? 'bg-amber-400 text-slate-950'
                                  : idx === 1
                                    ? 'bg-slate-300 text-slate-900'
                                    : idx === 2
                                      ? 'bg-orange-200 text-orange-950'
                                      : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <span className="font-bold text-slate-900 truncate">{row.name}</span>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="font-black text-slate-900">{row.qty} 份</span>
                            <span className="text-sm font-bold text-slate-700 w-20 text-right">
                              {formatHKD(row.revenue)}
                            </span>
                            <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg w-24 text-right hidden sm:inline-block">
                              利 {formatHKD(row.profit)}
                            </span>
                          </div>
                        </div>
                        <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 今日營運狀態摘要 */}
            <div className="lg:col-span-4 bg-white rounded-3xl shadow-sm border border-slate-200 p-5 space-y-4">
              <h3 className="text-lg font-black text-slate-900">今日訂單狀態分佈</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <div className="text-xs font-bold text-slate-500">今日總單數</div>
                  <div className="text-3xl font-black text-slate-900 mt-1">
                    {stats.totalOrdersCount}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
                  <div className="text-xs font-bold text-amber-800">待出餐</div>
                  <div className="text-3xl font-black text-amber-700 mt-1">
                    {stats.pendingCount}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <div className="text-xs font-bold text-emerald-800">已出餐</div>
                  <div className="text-3xl font-black text-emerald-700 mt-1">
                    {stats.completedCount}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200">
                  <div className="text-xs font-bold text-rose-800">已作廢</div>
                  <div className="text-3xl font-black text-rose-700 mt-1">
                    {stats.voidedCount}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs text-slate-600 leading-relaxed">
                <div className="font-black text-slate-800 text-sm">💡 收市現金點算核對公式</div>
                <p>
                  收銀箱應有現金 ＝ <strong>今日現場現金儲值</strong>（{formatHKD(stats.cashTopupTotal)}）＋{' '}
                  <strong>今日訪客現金點餐</strong>（{formatHKD(stats.guestCashTotal)}）＝{' '}
                  <strong className="text-emerald-700 text-sm">
                    {formatHKD(stats.cashOnHandTotal)}
                  </strong>
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 2. 訂單管理與作廢退款 ==================== */}
      {activeTab === 'orders' && (
        <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {['全部', '待出餐', '已出餐', '已作廢'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setOrderStatusFilter(st)}
                  className={`min-h-[48px] px-4 rounded-2xl font-bold text-sm transition ${
                    orderStatusFilter === st
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={orderQuery}
                onChange={(e) => setOrderQuery(e.target.value)}
                placeholder="搜尋取餐編號、會員或餐點..."
                className="w-full min-h-[48px] pl-11 pr-4 rounded-2xl border border-slate-300 focus:border-amber-500 outline-none text-sm"
              />
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="py-16 text-center text-slate-400 font-bold">
              沒有符合條件的今日訂單
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead>
                  <tr className="border-b-2 border-slate-200 text-xs font-black text-slate-500 uppercase">
                    <th className="py-3 px-3">取餐編號（今日 / 累計）</th>
                    <th className="py-3 px-3">下單 / 出餐時間</th>
                    <th className="py-3 px-3">顧客</th>
                    <th className="py-3 px-3">訂單明細</th>
                    <th className="py-3 px-3">金額與方式</th>
                    <th className="py-3 px-3">狀態</th>
                    <th className="py-3 px-3 text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredOrders.map((order) => {
                    const isVoided = order.status === '已作廢';
                    const isPending = order.status === '待出餐';
                    return (
                      <tr
                        key={`${order.pickupNo}-${order.orderTime}`}
                        className={isVoided ? 'bg-slate-50/80 text-slate-400' : 'hover:bg-slate-50'}
                      >
                        <td className="py-3.5 px-3">
                          <div className="font-black text-lg text-slate-900 leading-tight">
                            <span className={isVoided ? 'line-through text-slate-400' : ''}>
                              {order.pickupNo}
                            </span>
                          </div>
                          {order.globalOrderNo > 0 && (
                            <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                              累計第 {order.globalOrderNo} 單
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3 font-mono text-xs">
                          <div className="font-bold text-slate-700">
                            {formatTimeOnly(order.orderTime)}
                          </div>
                          {order.completedTime && (
                            <div className="text-emerald-600">
                              出餐 {formatTimeOnly(order.completedTime)}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-bold text-slate-900">{order.memberName}</div>
                          <div className="text-xs font-mono text-slate-400">{order.memberId}</div>
                        </td>
                        <td className="py-3.5 px-3 max-w-xs font-medium text-slate-700">
                          <div>{order.itemsText}</div>
                          {order.note && (
                            <div className="mt-1 inline-block px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-xs font-black">
                              📝 備註：{order.note}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-black text-base text-slate-900">
                            {formatHKD(order.total)}
                          </div>
                          {Number(order.discountTotal || 0) > 0 && (
                            <div className="text-[11px] font-black text-emerald-700">
                              套餐已減 -{formatHKD(order.discountTotal)}
                            </div>
                          )}
                          <div className="text-xs font-bold text-slate-500">
                            {order.paymentMethod}
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          <span
                            className={`inline-flex px-2.5 py-1 rounded-full text-xs font-black ${
                              isVoided
                                ? 'bg-rose-100 text-rose-700'
                                : isPending
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {order.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right">
                          {!isVoided ? (
                            <button
                              type="button"
                              onClick={() => setVoidTarget(order)}
                              className="min-h-[44px] px-3.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 font-bold text-xs inline-flex items-center gap-1.5 transition"
                            >
                              <RotateCcw className="w-4 h-4" />
                              <span>取消訂單並退款</span>
                            </button>
                          ) : (
                            <span className="text-xs font-bold text-slate-400">已取消退款</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ==================== 3b. 套餐自動優惠規則管理（與餐單與庫存平級） ==================== */}
      {activeTab === 'combos' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl shadow-sm border-2 border-emerald-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    套餐自動優惠規則 ({combos.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    點餐時只要購物車包含下列餐點組合，系統即自動減免優惠金額並各自扣除單品庫存
                  </p>
                </div>
              </div>
            </div>

            {/* 現有套餐規則清單 */}
            {combos.length === 0 ? (
              <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center text-sm font-bold text-slate-400">
                目前尚未設定任何套餐自動優惠規則
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {combos.map((combo) => {
                  const summary = getComboPriceSummary(combo, menu);
                  const isToggling = togglingComboId === combo.id;
                  return (
                    <div
                      key={combo.id}
                      className={`p-4 rounded-2xl border-2 flex flex-col justify-between gap-3 transition ${
                        combo.active
                          ? 'bg-emerald-50/40 border-emerald-200'
                          : 'bg-slate-50 border-slate-200 opacity-70'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                            {combo.id}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isToggling}
                              onClick={() => handleToggleComboActive(combo)}
                              className={`min-h-[34px] px-3 rounded-xl text-xs font-black transition ${
                                combo.active
                                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                  : 'bg-slate-300 text-slate-700 hover:bg-slate-400'
                              }`}
                            >
                              {isToggling ? '更新中...' : combo.active ? '● 啟用中' : '○ 已停用'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteComboTarget(combo)}
                              className="min-h-[34px] px-2.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 transition"
                              aria-label={`刪除套餐 ${combo.name}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="font-black text-base text-slate-900">{combo.name}</div>

                        <div className="flex flex-wrap gap-1">
                          {summary.resolvedItems.map((it) => (
                            <span
                              key={`${combo.id}-${it.id}`}
                              className="text-xs font-bold px-2 py-0.5 rounded-lg bg-white border border-emerald-200 text-slate-700"
                            >
                              {it.name} ×{it.qty}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-emerald-200/70 flex items-baseline justify-between gap-2">
                        <span className="text-xs font-black px-2.5 py-1 rounded-xl bg-emerald-600 text-white">
                          自動減 {formatHKD(summary.discount)}
                        </span>
                        <div className="text-right">
                          <span className="text-xs text-slate-400 line-through mr-1.5">
                            {formatHKD(summary.originalPrice)}
                          </span>
                          <span className="text-lg font-black text-emerald-700">
                            {formatHKD(summary.comboPrice)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 新增套餐規則表單 */}
            <form
              onSubmit={handleCreateCombo}
              className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
            >
              <div className="text-sm font-black text-slate-800 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-emerald-600" />
                <span>新增套餐自動優惠規則</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={newComboName}
                  onChange={(e) => setNewComboName(e.target.value)}
                  placeholder="套餐名稱（例如：腸粉魚蛋飲品餐）"
                  className="sm:col-span-2 min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-bold"
                />
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-black text-emerald-700">
                    減免 HK$
                  </span>
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={newComboDiscount}
                    onChange={(e) => setNewComboDiscount(e.target.value)}
                    className="w-full min-h-[46px] pl-20 pr-3 rounded-xl border border-slate-300 bg-white text-sm font-black text-emerald-700"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-600">包含餐點品項（可多選）</span>
                  <button
                    type="button"
                    onClick={() => setNewComboItems((prev) => [...prev, { id: '', qty: '1' }])}
                    className="text-xs font-black text-emerald-700 hover:text-emerald-900 px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 transition"
                  >
                    + 加入品項
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {newComboItems.map((row, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <select
                        value={row.id}
                        onChange={(e) =>
                          setNewComboItems((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, id: e.target.value } : r))
                          )
                        }
                        className="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-bold"
                      >
                        <option value="">-- 選擇單品 --</option>
                        {singleMenuItems.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}（{formatHKD(m.price)}）
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="1"
                        max="20"
                        value={row.qty}
                        onChange={(e) =>
                          setNewComboItems((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, qty: e.target.value } : r))
                          )
                        }
                        aria-label="品項數量"
                        className="w-16 min-h-[44px] px-2 text-center rounded-xl border border-slate-300 bg-white text-sm font-black"
                      />
                      {newComboItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setNewComboItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="min-h-[44px] px-2.5 rounded-xl bg-white border border-slate-200 text-slate-400 hover:text-rose-600 transition"
                          aria-label="移除品項"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {comboFormError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {comboFormError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="text-xs font-bold text-slate-600">
                  {newComboPreview.resolvedItems.length > 0 ? (
                    <>
                      原價合計 <span className="line-through">{formatHKD(newComboPreview.originalPrice)}</span>{' '}
                      → 優惠後{' '}
                      <span className="text-emerald-700 font-black text-sm">
                        {formatHKD(newComboPreview.comboPrice)}
                      </span>
                    </>
                  ) : (
                    <span>選擇品項後即可預覽套餐優惠價</span>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={savingCombo}
                  className="min-h-[46px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm flex items-center gap-1.5 shadow-sm transition disabled:opacity-50"
                >
                  {savingCombo ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>儲存套餐優惠規則</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== 3. 餐單與庫存管理 ==================== */}
      {activeTab === 'menu' && (
        <div className="space-y-4">
          {/* 新增單品表單 */}
          <form
            onSubmit={handleCreateMenuItem}
            className="bg-white rounded-3xl shadow-sm border border-slate-200 p-5"
          >
            <h3 className="text-base font-black text-slate-900 mb-3 flex items-center gap-2">
              <Plus className="w-5 h-5 text-amber-500" />
              <span>新增單品餐單</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <select
                value={newItemForm.category}
                onChange={(e) => setNewItemForm((f) => ({ ...f, category: e.target.value }))}
                className="min-h-[48px] px-3.5 rounded-xl border border-slate-300 font-bold text-sm bg-white"
              >
                <option value="小食">小食</option>
                <option value="飲品">飲品</option>
              </select>
              <input
                type="text"
                required
                value={newItemForm.name}
                onChange={(e) => setNewItemForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="品項名稱（例如：章魚小丸子）"
                className="min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm font-medium"
              />
              <input
                type="number"
                required
                min="0"
                step="0.5"
                value={newItemForm.price}
                onChange={(e) => setNewItemForm((f) => ({ ...f, price: e.target.value }))}
                placeholder="售價（HK$）"
                className="min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm font-bold"
              />
              <input
                type="number"
                min="0"
                step="0.5"
                value={newItemForm.costPrice}
                onChange={(e) => setNewItemForm((f) => ({ ...f, costPrice: e.target.value }))}
                placeholder="成本價（HK$，僅後台顯示）"
                className="min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm font-bold"
              />
              <input
                type="number"
                required
                min="0"
                value={newItemForm.stock}
                onChange={(e) => setNewItemForm((f) => ({ ...f, stock: e.target.value }))}
                placeholder="初始庫存"
                className="min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm font-bold"
              />
              <button
                type="submit"
                disabled={addingItem}
                className="min-h-[48px] rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-black text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
              >
                {addingItem ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-5 h-5" />}
                <span>新增上架</span>
              </button>
            </div>
          </form>

          {/* 補貨搜尋與快速篩選列 */}
          <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={menuQuery}
                onChange={(e) => setMenuQuery(e.target.value)}
                placeholder="搜尋品項名稱、編號（如 F001）或分類以快速補貨..."
                className="w-full min-h-[48px] pl-11 pr-10 rounded-2xl border border-slate-300 focus:border-amber-500 focus:ring-2 focus:ring-amber-100 outline-none text-sm font-medium"
              />
              {menuQuery && (
                <button
                  type="button"
                  onClick={() => setMenuQuery('')}
                  aria-label="清除搜尋"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMenuFilter('全部')}
                className={`min-h-[44px] px-4 rounded-2xl font-bold text-xs sm:text-sm transition ${
                  menuFilter === '全部'
                    ? 'bg-slate-900 text-amber-400'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                全部 ({menu.length})
              </button>
              <button
                type="button"
                onClick={() => setMenuFilter('低庫存')}
                className={`min-h-[44px] px-4 rounded-2xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition ${
                  menuFilter === '低庫存'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : lowStockCount > 0
                      ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                }`}
              >
                <span>低庫存 / 售罄</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] font-black ${
                    menuFilter === '低庫存'
                      ? 'bg-white/20 text-white'
                      : lowStockCount > 0
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {lowStockCount}
                </span>
              </button>
              {menuCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setMenuFilter(cat)}
                  className={`min-h-[44px] px-3.5 rounded-2xl font-bold text-xs sm:text-sm transition ${
                    menuFilter === cat
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setMenuFilter('已下架')}
                className={`min-h-[44px] px-3.5 rounded-2xl font-bold text-xs sm:text-sm transition ${
                  menuFilter === '已下架'
                    ? 'bg-slate-700 text-white'
                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                }`}
              >
                已下架
              </button>
              <span className="text-xs font-bold text-slate-400 pl-1">
                顯示 {filteredMenu.length} / {menu.length}
              </span>
            </div>
          </div>

          {/* 現有品項批次編輯卡片 */}
          {filteredMenu.length === 0 ? (
            <div className="bg-white rounded-3xl border-2 border-dashed border-slate-200 py-14 px-6 text-center space-y-3">
              <div className="text-slate-500 font-bold">
                找不到符合條件的餐單品項
              </div>
              <button
                type="button"
                onClick={() => {
                  setMenuQuery('');
                  setMenuFilter('全部');
                }}
                className="min-h-[44px] px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition"
              >
                清除搜尋與篩選
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredMenu.map((item) => {
              const draft = menuDrafts[item.id] || {
                category: item.category,
                name: item.name,
                price: String(item.price),
                costPrice: String(item.costPrice ?? 0),
                stock: String(item.stock),
                active: item.active,
              };
              const isDirty =
                draft.name !== item.name ||
                draft.category !== item.category ||
                Number(draft.price) !== Number(item.price) ||
                Number(draft.costPrice || 0) !== Number(item.costPrice || 0) ||
                Number(draft.stock) !== Number(item.stock) ||
                Boolean(draft.active) !== Boolean(item.active);
              const isSaving = savingMenuId === item.id;
              const draftPriceNum = Number(draft.price || 0);
              const draftCostNum = Number(draft.costPrice || 0);
              const unitProfit = roundCurrency(draftPriceNum - draftCostNum);
              const marginPct =
                draftPriceNum > 0 ? Math.round((unitProfit / draftPriceNum) * 100) : 0;

              return (
                <div
                  key={item.id}
                  className={`bg-white rounded-3xl p-4 shadow-sm border-2 space-y-3 transition ${
                    !draft.active
                      ? 'border-slate-200 opacity-75'
                      : isDirty
                        ? 'border-amber-400'
                        : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">
                      {item.id}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateDraft(item.id, { active: !draft.active })}
                      className={`min-h-[38px] px-3.5 rounded-xl text-xs font-black transition ${
                        draft.active
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {draft.active ? '● 上架中' : '○ 已下架'}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={draft.category}
                      onChange={(e) => updateDraft(item.id, { category: e.target.value })}
                      className="min-h-[44px] px-2.5 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                    >
                      <option value="小食">小食</option>
                      <option value="飲品">飲品</option>
                      <option value="套餐">套餐</option>
                    </select>
                    <input
                      type="text"
                      value={draft.name}
                      onChange={(e) => updateDraft(item.id, { name: e.target.value })}
                      className="col-span-2 min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm font-bold text-slate-900"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[11px] font-bold text-slate-500">售價（HK$）</label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={draft.price}
                        onChange={(e) => updateDraft(item.id, { price: e.target.value })}
                        className="w-full min-h-[44px] mt-1 px-2.5 rounded-xl border border-slate-300 font-black text-base text-amber-700"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500">成本價（HK$）</label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={draft.costPrice}
                        onChange={(e) => updateDraft(item.id, { costPrice: e.target.value })}
                        className="w-full min-h-[44px] mt-1 px-2.5 rounded-xl border border-slate-300 font-black text-base text-indigo-700"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500">剩餘庫存</label>
                      <input
                        type="number"
                        min="0"
                        value={draft.stock}
                        onChange={(e) => updateDraft(item.id, { stock: e.target.value })}
                        className="w-full min-h-[44px] mt-1 px-2.5 rounded-xl border border-slate-300 font-black text-base text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-500">預估單份毛利（僅後台顯示）</span>
                    <span className={unitProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}>
                      {formatHKD(unitProfit)}（{marginPct}%）
                    </span>
                  </div>

                  {/* 快速調整庫存觸控按鈕 */}
                  <div className="grid grid-cols-4 gap-1.5">
                    {[-10, -1, +1, +10].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => adjustDraftStock(item.id, d)}
                        className="min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-xs text-slate-700 transition"
                      >
                        {d > 0 ? `+${d}` : d}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={!isDirty || isSaving}
                    onClick={() => handleSaveMenuItem(item.id)}
                    className={`w-full min-h-[48px] rounded-xl font-black text-sm flex items-center justify-center gap-2 transition ${
                      isDirty
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {isSaving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>{isDirty ? '儲存變更至試算表' : '已同步'}</span>
                  </button>
                </div>
              );
            })}
            </div>
          )}
        </div>
      )}

      {/* ==================== 4. 會員與流水帳 ==================== */}
      {activeTab === 'members' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* 左側：會員清單（點擊選擇會員查看歷史訂單與歷史總消費額） */}
          <div className="xl:col-span-5 bg-white rounded-3xl shadow-sm border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-black text-slate-900">會員儲值名單 ({members.length})</h3>
                <p className="text-xs text-slate-500">點擊會員可查看歷史訂單與歷史總消費額</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTopup && onNavigateTopup('', 'new')}
                className="min-h-[48px] px-4 rounded-2xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-sm flex items-center gap-1.5 transition"
              >
                <UserPlus className="w-4 h-4" />
                <span>前往增值餘額 / 開戶</span>
              </button>
            </div>

            <div className="relative">
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={memberQuery}
                onChange={(e) => setMemberQuery(e.target.value)}
                placeholder="搜尋會員編號、姓名或電話..."
                className="w-full min-h-[48px] pl-11 pr-4 rounded-2xl border border-slate-300 text-sm outline-none focus:border-amber-500"
              />
            </div>

            <div className="space-y-2 max-h-[580px] overflow-y-auto pr-1">
              {filteredMembers.map((m) => {
                const isSelected = selectedHistoryMemberId === m.id;
                const mStat = memberStats[m.id] || { lifetimeSpend: 0, orderCount: 0 };
                return (
                  <div
                    key={m.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => loadMemberHistory(m.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        loadMemberHistory(m.id);
                      }
                    }}
                    className={`p-3.5 rounded-2xl border-2 cursor-pointer transition flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-200'
                        : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-black text-slate-900 flex items-center gap-2 flex-wrap">
                        <span>{m.name}</span>
                        <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                          {m.id}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        電話：{m.phone || '未填'}
                      </div>
                      <div className="text-xs font-bold text-indigo-700 mt-1">
                        累計消費：{formatHKD(mStat.lifetimeSpend)}（{mStat.orderCount} 單）
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div className="text-[10px] font-bold text-slate-400">餘額</div>
                        <span
                          className={`text-base font-black ${
                            m.balance < 20 ? 'text-amber-600' : 'text-emerald-700'
                          }`}
                        >
                          {formatHKD(m.balance)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onNavigateTopup) onNavigateTopup(m.id, 'topup');
                        }}
                        className="min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition"
                      >
                        增值
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 右側：選定會員的歷史訂單與歷史總消費額 OR 今日全部流水帳 */}
          <div className="xl:col-span-7 bg-white rounded-3xl shadow-sm border border-slate-200 p-5 space-y-4">
            {selectedHistoryMemberId ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-xl font-black text-slate-900">
                        {memberHistory?.member?.name ||
                          members.find((m) => m.id === selectedHistoryMemberId)?.name ||
                          selectedHistoryMemberId}
                      </h3>
                      <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-600">
                        {selectedHistoryMemberId}
                      </span>
                      {(memberHistory?.member?.phone ||
                        members.find((m) => m.id === selectedHistoryMemberId)?.phone) && (
                        <span className="text-xs text-slate-500">
                          {memberHistory?.member?.phone ||
                            members.find((m) => m.id === selectedHistoryMemberId)?.phone}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      完整跨日會員訂單紀錄與歷史累計消費統計
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => loadMemberHistory(selectedHistoryMemberId)}
                      disabled={historyLoading}
                      className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition"
                    >
                      <RefreshCw className={`w-4 h-4 ${historyLoading ? 'animate-spin' : ''}`} />
                      <span>更新</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedHistoryMemberId('');
                        setMemberHistory(null);
                        setHistoryError('');
                      }}
                      className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition"
                    >
                      返回今日全部流水帳
                    </button>
                  </div>
                </div>

                {historyLoading && !memberHistory ? (
                  <div className="py-20 flex flex-col items-center justify-center gap-2 text-slate-500 font-bold">
                    <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
                    <span>正在載入會員所有歷史訂單...</span>
                  </div>
                ) : historyError ? (
                  <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold">
                    {historyError}
                  </div>
                ) : memberHistory ? (
                  <>
                    {/* 會員四大歷史統計卡 */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <div className="p-3.5 rounded-2xl bg-slate-900 text-white">
                        <div className="text-[11px] font-bold text-slate-300">歷史總消費額</div>
                        <div className="text-2xl font-black text-amber-400 mt-1">
                          {formatHKD(memberHistory.lifetimeSpend)}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200">
                        <div className="text-[11px] font-bold text-indigo-700">歷史有效訂單</div>
                        <div className="text-2xl font-black text-indigo-950 mt-1">
                          {memberHistory.validOrderCount} 單
                        </div>
                        {memberHistory.voidedOrderCount > 0 && (
                          <div className="text-[10px] font-bold text-rose-600">
                            另有 {memberHistory.voidedOrderCount} 單已作廢
                          </div>
                        )}
                      </div>
                      <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                        <div className="text-[11px] font-bold text-emerald-700">歷史累計儲值</div>
                        <div className="text-2xl font-black text-emerald-900 mt-1">
                          {formatHKD(memberHistory.lifetimeTopup)}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
                        <div className="text-[11px] font-bold text-amber-800">目前可用餘額</div>
                        <div className="text-2xl font-black text-amber-950 mt-1">
                          {formatHKD(
                            members.find((m) => m.id === selectedHistoryMemberId)?.balance ??
                              memberHistory.member.balance
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 歷史訂單 vs 個人流水切換 */}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setHistorySubTab('orders')}
                        className={`min-h-[44px] px-4 rounded-xl font-bold text-sm transition ${
                          historySubTab === 'orders'
                            ? 'bg-slate-900 text-amber-400'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        歷史訂單 ({memberHistory.orders.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setHistorySubTab('logs')}
                        className={`min-h-[44px] px-4 rounded-xl font-bold text-sm transition ${
                          historySubTab === 'logs'
                            ? 'bg-slate-900 text-amber-400'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        個人儲值扣款流水 ({memberHistory.logs.length})
                      </button>
                    </div>

                    {historySubTab === 'orders' ? (
                      memberHistory.orders.length === 0 ? (
                        <div className="py-14 text-center text-slate-400 font-bold">
                          此會員目前尚無任何點餐紀錄
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                          {memberHistory.orders.map((order) => {
                            const isVoided = order.status === '已作廢';
                            const isPending = order.status === '待出餐';
                            return (
                              <div
                                key={`${order.pickupNo}-${order.orderTime}`}
                                className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                                  isVoided
                                    ? 'bg-slate-50 border-slate-200 opacity-65'
                                    : 'bg-white border-slate-200'
                                }`}
                              >
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span
                                      className={`text-lg font-black ${
                                        isVoided ? 'line-through text-slate-400' : 'text-slate-900'
                                      }`}
                                    >
                                      {order.pickupNo}
                                    </span>
                                    {order.globalOrderNo > 0 && (
                                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-500">
                                        累計第 {order.globalOrderNo} 單
                                      </span>
                                    )}
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-xs font-black ${
                                        isVoided
                                          ? 'bg-rose-100 text-rose-700'
                                          : isPending
                                            ? 'bg-amber-100 text-amber-800'
                                            : 'bg-emerald-100 text-emerald-800'
                                      }`}
                                    >
                                      {order.status}
                                    </span>
                                    <span className="text-xs font-mono text-slate-400">
                                      {order.orderTime}
                                    </span>
                                  </div>
                                  <div className="text-sm font-bold text-slate-700">
                                    {order.itemsText}
                                  </div>
                                  {order.note && (
                                    <div className="inline-block px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-xs font-black">
                                      📝 備註：{order.note}
                                    </div>
                                  )}
                                </div>

                                <div className="flex items-center gap-2.5 shrink-0">
                                  <div className="text-right">
                                    <div
                                      className={`font-black text-base ${
                                        isVoided ? 'line-through text-slate-400' : 'text-slate-900'
                                      }`}
                                    >
                                      {formatHKD(order.total)}
                                    </div>
                                    {Number(order.discountTotal || 0) > 0 && (
                                      <div className="text-[11px] font-black text-emerald-700">
                                        套餐減 -{formatHKD(order.discountTotal)}
                                      </div>
                                    )}
                                    <div className="text-[11px] text-slate-500">
                                      {order.paymentMethod}
                                    </div>
                                  </div>
                                  {!isVoided && (
                                    <button
                                      type="button"
                                      onClick={() => setVoidTarget(order)}
                                      className="min-h-[40px] px-3 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 font-bold text-xs transition"
                                    >
                                      取消退款
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )
                    ) : memberHistory.logs.length === 0 ? (
                      <div className="py-14 text-center text-slate-400 font-bold">
                        此會員目前尚無儲值或扣款流水
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                        {memberHistory.logs.map((log) => {
                          const isPositive = Number(log.amount) >= 0;
                          const badgeClass =
                            log.type === '現金儲值'
                              ? 'bg-emerald-100 text-emerald-800'
                              : log.type === '作廢退款'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-200 text-slate-700';
                          return (
                            <div
                              key={log.id}
                              className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className={`px-2 py-0.5 rounded-lg text-xs font-black ${badgeClass}`}>
                                    {log.type}
                                  </span>
                                  <span className="text-xs font-mono text-slate-500">
                                    {log.time}
                                  </span>
                                </div>
                                <div className="text-xs text-slate-600 mt-1 truncate">
                                  {log.note || '無備註'}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div
                                  className={`font-black text-base ${
                                    isPositive ? 'text-emerald-700' : 'text-rose-600'
                                  }`}
                                >
                                  {isPositive ? '+' : '-'}
                                  {formatHKD(Math.abs(Number(log.amount || 0)))}
                                </div>
                                <div className="text-xs text-slate-500">
                                  餘 {formatHKD(log.balanceAfter)}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                ) : null}
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-black text-slate-900">
                    今日儲值與扣款流水帳 ({todayLogs.length})
                  </h3>
                  <span className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-xl">
                    👈 點擊左側任一會員可查看完整訂單歷史與總消費額
                  </span>
                </div>
                {todayLogs.length === 0 ? (
                  <div className="py-16 text-center text-slate-400 font-bold">今日尚無帳務流水</div>
                ) : (
                  <div className="space-y-2 max-h-[570px] overflow-y-auto pr-1">
                    {[...todayLogs].reverse().map((log) => {
                      const isPositive = Number(log.amount) >= 0;
                      const badgeClass =
                        log.type === '現金儲值'
                          ? 'bg-emerald-100 text-emerald-800'
                          : log.type === '作廢退款'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-700';
                      return (
                        <div
                          key={log.id}
                          className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`px-2 py-0.5 rounded-lg text-xs font-black ${badgeClass}`}>
                                {log.type}
                              </span>
                              <button
                                type="button"
                                onClick={() => loadMemberHistory(log.memberId)}
                                className="font-bold text-slate-900 hover:text-amber-700 hover:underline text-sm"
                              >
                                {log.memberName} ({log.memberId})
                              </button>
                              <span className="text-xs font-mono text-slate-400">
                                {formatTimeOnly(log.time)}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 mt-1 truncate">
                              {log.note || '無備註'}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div
                              className={`font-black text-base ${
                                isPositive ? 'text-emerald-700' : 'text-rose-600'
                              }`}
                            >
                              {isPositive ? '+' : '-'}
                              {formatHKD(Math.abs(Number(log.amount || 0)))}
                            </div>
                            <div className="text-xs text-slate-500">
                              餘 {formatHKD(log.balanceAfter)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================== 5. 系統與 GAS 連線設定 ==================== */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={handleSaveSettingsSubmit}
            className="lg:col-span-7 bg-white rounded-3xl shadow-sm border border-slate-200 p-6 space-y-5"
          >
            <div>
              <h3 className="text-xl font-black text-slate-900">Google Apps Script 連線與演示模式</h3>
              <p className="text-sm text-slate-500 mt-1">
                在尚未部署 GAS 後端前，可保持開啟「本機演示模式」完整測試所有 POS 與 KDS 功能。
              </p>
            </div>

            {/* 本機演示模式開關 */}
            <div
              className={`p-4 rounded-2xl border-2 flex items-center justify-between gap-4 transition ${
                demoModeInput
                  ? 'bg-amber-50 border-amber-300'
                  : 'bg-emerald-50 border-emerald-300'
              }`}
            >
              <div>
                <div className="font-black text-slate-900 flex items-center gap-2 flex-wrap">
                  <span>本機演示模式（Demo Mode）</span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-black ${
                      demoModeInput
                        ? 'bg-amber-200 text-amber-900'
                        : 'bg-emerald-200 text-emerald-900'
                    }`}
                  >
                    {demoModeInput ? '目前：開啟中' : '目前：已關閉（Google Sheets 即時模式）'}
                  </span>
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  開啟時使用瀏覽器 localStorage 模擬資料庫；填入下方 GAS 網址後關閉開關，即可即時讀寫 Google Sheets。
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={demoModeInput}
                onClick={handleToggleDemoMode}
                className={`relative w-16 h-9 rounded-full transition shrink-0 ${
                  demoModeInput ? 'bg-amber-500' : 'bg-emerald-600'
                }`}
              >
                <span
                  className={`absolute top-1 left-1 w-7 h-7 rounded-full bg-white shadow transition-transform ${
                    demoModeInput ? 'translate-x-7' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* 即時錯誤提示（例如未填 GAS 網址或試算表未初始化） */}
            {(settingsError || (connectionStatus === 'error' && lastSyncError)) && (
              <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-800 text-sm font-bold flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  {settingsError && <div>{settingsError}</div>}
                  {!settingsError && lastSyncError && (
                    <div>Google Sheets 同步失敗：{lastSyncError}</div>
                  )}
                </div>
              </div>
            )}

            {/* GAS Web App URL */}
            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-slate-700">
                Google Apps Script Web App 網址（GAS API URL）
              </label>
              <input
                ref={gasInputRef}
                type="text"
                value={gasUrlInput}
                onChange={(e) => {
                  setGasUrlInput(e.target.value);
                  if (settingsError) setSettingsError('');
                }}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 focus:border-amber-500 focus:ring-2 focus:ring-amber-100 outline-none text-sm font-mono"
              />
            </div>

            {/* Google 試算表網址 */}
            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-slate-700">
                Google 試算表快捷網址（測試連線成功後會自動填入）
              </label>
              <input
                type="text"
                value={sheetUrlInput}
                onChange={(e) => setSheetUrlInput(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 focus:border-amber-500 outline-none text-sm font-mono"
              />
            </div>

            {/* 測試連線結果提示 */}
            {testResult && (
              <div
                className={`p-4 rounded-2xl border flex items-start gap-3 text-sm font-bold ${
                  testResult.ok
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-rose-50 border-rose-300 text-rose-800'
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-2 flex-1">
                  {testResult.ok ? (
                    <>
                      <div>
                        連線成功！已連接試算表「{testResult.spreadsheetName}」（延遲{' '}
                        {testResult.latencyMs} ms）
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={handleConnectLiveNow}
                          className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-sm transition"
                        >
                          立即關閉演示模式並即時讀寫 Google Sheets
                        </button>
                        {testResult.sheetUrl && (
                          <a
                            href={testResult.sheetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-700 underline text-xs"
                          >
                            開啟試算表 <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </>
                  ) : (
                    <div>連線失敗：{testResult.error}</div>
                  )}
                </div>
              </div>
            )}

            {/* 按鈕列 */}
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testingConn || !gasUrlInput.trim()}
                className="min-h-[52px] px-5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-sm flex items-center gap-2 transition disabled:opacity-50"
              >
                {testingConn ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Plug className="w-5 h-5" />
                )}
                <span>測試連線</span>
              </button>

              <button
                type="button"
                onClick={handleConnectLiveNow}
                disabled={!gasUrlInput.trim()}
                className="flex-1 min-h-[52px] px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-base flex items-center justify-center gap-2 shadow-md transition disabled:opacity-50"
              >
                <Save className="w-5 h-5" />
                <span>儲存並切換至 Google Sheets 即時模式</span>
              </button>
            </div>

            {/* 自動重新同步資料設定 */}
            <div className="p-4 rounded-2xl bg-sky-50 border-2 border-sky-200 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="font-black text-slate-900 flex items-center gap-2 flex-wrap">
                    <span>自動重新同步資料（多裝置即時更新）</span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-black ${
                        settings.autoSync
                          ? 'bg-sky-200 text-sky-900'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {settings.autoSync ? '已開啟' : '已暫停'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    開啟後 POS 與管理後台將定時同步最新庫存、會員餘額與訂單（廚房 KDS 固定每 4 秒同步）；隨時仍可點擊手動同步。
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(settings.autoSync)}
                  onClick={() => onUpdateAutoSyncConfig({ autoSync: !settings.autoSync })}
                  className={`relative w-16 h-9 rounded-full transition shrink-0 ${
                    settings.autoSync ? 'bg-sky-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-7 h-7 rounded-full bg-white shadow transition-transform ${
                      settings.autoSync ? 'translate-x-7' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-sky-200/70">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-bold text-slate-600 mr-1">POS / 後台同步頻率：</span>
                  {[5, 10, 15, 30].map((sec) => {
                    const selected = Number(settings.autoSyncIntervalSec || 10) === sec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        disabled={!settings.autoSync}
                        onClick={() => onUpdateAutoSyncConfig({ autoSyncIntervalSec: sec })}
                        className={`min-h-[40px] px-3.5 rounded-xl text-xs font-black transition disabled:opacity-45 ${
                          selected
                            ? 'bg-sky-600 text-white shadow-sm'
                            : 'bg-white text-slate-700 border border-sky-200 hover:bg-sky-100'
                        }`}
                      >
                        每 {sec} 秒
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-slate-500">
                    上次同步：{lastSyncedAt || '--:--:--'}
                  </span>
                  <button
                    type="button"
                    onClick={onManualSync}
                    disabled={isSyncing}
                    className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 transition disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-amber-400' : ''}`} />
                    <span>立即手動同步</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs text-slate-500">想重新測試演示流程？可還原初始範例資料</span>
              <button
                type="button"
                onClick={() => setResetConfirmOpen(true)}
                className="min-h-[44px] px-4 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center gap-1.5 transition"
              >
                <Trash2 className="w-4 h-4" />
                <span>重置本機演示資料</span>
              </button>
            </div>
          </form>

          {/* 右側：快速部署說明卡片 */}
          <div className="lg:col-span-5 bg-slate-900 text-white rounded-3xl p-6 space-y-4">
            <h3 className="text-lg font-black text-amber-400">🚀 5 分鐘串接 Google Sheets 教學</h3>
            <ol className="space-y-3 text-sm text-slate-200 list-decimal list-inside leading-relaxed">
              <li>
                建立一個全新 <strong>Google 試算表</strong>，點擊上方選單「
                <span className="text-amber-300 font-bold">擴充功能 &gt; Apps Script</span>」。
              </li>
              <li>
                複製專案內 <code className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-300">gas/Code.gs</code>{' '}
                全部程式碼貼上並儲存。
              </li>
              <li>
                上方函式選單選擇 <code className="px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300">setupDatabase</code>{' '}
                點擊「執行」並完成授權，系統將自動建立八張繁體中文工作表（含食品銷售統計、營業流水帳、套餐優惠規則與頁面密碼）與範例資料。
              </li>
              <li>
                點擊右上角「<span className="text-amber-300 font-bold">部署 &gt; 新增部署作業</span>」，類型選「網頁應用程式」，
                執行身分選「我」，誰可以存取選「<strong>所有人 (Anyone)</strong>」。
              </li>
              <li>
                複製部署產生的 <code className="px-1.5 py-0.5 rounded bg-slate-800">/exec</code> 網址貼到左側欄位，
                點擊「測試連線」後關閉本機演示模式並儲存即可正式運作！
              </li>
            </ol>
            <div className="p-3.5 rounded-2xl bg-slate-800 border border-slate-700 text-xs text-slate-300 space-y-1">
              <div className="font-bold text-emerald-400">🔒 多機併發安全防護</div>
              <p>
                所有扣款、儲值、庫存扣減與作廢退款皆受 <code className="text-amber-300">LockService.getScriptLock()</code>{' '}
                排他鎖定保護，並以 <code className="text-amber-300">text/plain</code> 傳輸避免 CORS Preflight 錯誤。
              </p>
            </div>
          </div>

          {/* 下方全寬：頁面存取密碼管理（同步儲存於 Google Sheets「頁面密碼」工作表） */}
          <form
            onSubmit={handleSavePasswordsSubmit}
            className="lg:col-span-12 bg-white rounded-3xl shadow-sm border-2 border-slate-200 p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-slate-900 text-amber-400 flex items-center justify-center shrink-0">
                  <KeyRound className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-slate-900">
                    頁面存取密碼設定（儲存於 Google Sheets）
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500">
                    「點餐收銀台」免密碼開放收銀；其餘頁面密碼皆保存於 Google 試算表「頁面密碼」工作表，亦可直接在試算表中修改。
                  </p>
                </div>
              </div>
              {onLockAll && (
                <button
                  type="button"
                  onClick={onLockAll}
                  className="min-h-[44px] px-4 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 font-black text-xs sm:text-sm flex items-center gap-1.5 transition"
                >
                  <Lock className="w-4 h-4" />
                  <span>立即鎖定所有受保護頁面</span>
                </button>
              )}
            </div>

            {!passwordPolicy ? (
              <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-900 text-sm font-bold flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  目前連線的 Google Apps Script 尚未包含「頁面密碼」工作表功能。請將最新{' '}
                  <code className="px-1.5 py-0.5 rounded bg-amber-200/70">gas/Code.gs</code>{' '}
                  更新並執行一次 <code className="px-1.5 py-0.5 rounded bg-amber-200/70">setupDatabase()</code>{' '}
                  後重新部署，即可啟用 Google Sheets 頁面密碼保護。
                </div>
              </div>
            ) : (
              <>
                {/* 一鍵套用相同密碼快捷列 */}
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span className="text-xs sm:text-sm font-bold text-slate-700">
                    想將四個頁面設為同一組密碼？
                  </span>
                  <input
                    type="text"
                    value={bulkPwdInput}
                    onChange={(e) => setBulkPwdInput(e.target.value)}
                    placeholder="輸入統一新密碼（如 2468）"
                    className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-bold w-48"
                  />
                  <button
                    type="button"
                    onClick={handleApplyBulkPassword}
                    disabled={!bulkPwdInput.trim()}
                    className="min-h-[42px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-black text-xs transition disabled:opacity-40"
                  >
                    一鍵填入下方四頁
                  </button>
                </div>

                {/* 四個受保護頁面設定卡片 */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
                  {PROTECTED_ROLES_META.map(({ role: rKey, label }) => {
                    const draft = pwdDrafts[rKey] || { enabled: true, password: '' };
                    const serverRow = passwordPolicy[rKey];
                    return (
                      <div
                        key={rKey}
                        className={`p-4 rounded-2xl border-2 space-y-3 transition ${
                          draft.enabled
                            ? 'bg-white border-slate-300'
                            : 'bg-slate-50 border-slate-200 opacity-75'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-black text-slate-900">{label}</div>
                            <div className="text-[11px] font-mono text-slate-400">
                              ?role={rKey}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setPwdDrafts((prev) => ({
                                ...prev,
                                [rKey]: { ...prev[rKey], enabled: !prev[rKey]?.enabled },
                              }))
                            }
                            className={`min-h-[34px] px-3 rounded-xl text-xs font-black transition ${
                              draft.enabled
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {draft.enabled ? '🔒 已啟用' : '🔓 免密碼'}
                          </button>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-500 mb-1">
                            設定新密碼（留空維持原密碼）
                          </label>
                          <input
                            type="text"
                            value={draft.password}
                            onChange={(e) =>
                              setPwdDrafts((prev) => ({
                                ...prev,
                                [rKey]: { ...prev[rKey], password: e.target.value },
                              }))
                            }
                            placeholder={serverRow?.hasPassword ? '••••••••（留空不變更）' : '請輸入密碼'}
                            className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 focus:border-amber-500 outline-none text-sm font-black tracking-wider"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {pwdError && (
                  <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{pwdError}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-end justify-between gap-3 pt-2 border-t border-slate-100">
                  {passwordPolicy.admin?.enabled ? (
                    <div className="flex-1 min-w-[220px] max-w-sm">
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        確認目前「結算與後台」密碼（防止未授權變更）
                      </label>
                      <input
                        type="password"
                        value={currentAdminPwdInput}
                        onChange={(e) => {
                          setCurrentAdminPwdInput(e.target.value);
                          if (pwdError) setPwdError('');
                        }}
                        placeholder="輸入目前後台密碼..."
                        className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 focus:border-amber-500 outline-none text-sm font-black"
                      />
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500 font-medium">
                      點選儲存後將立即寫入試算表「頁面密碼」分頁。
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={savingPasswords}
                    className="min-h-[50px] px-6 rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-black text-sm sm:text-base flex items-center gap-2 shadow-md transition disabled:opacity-50"
                  >
                    {savingPasswords ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Save className="w-5 h-5" />
                    )}
                    <span>
                      {settings.demoMode
                        ? '儲存頁面密碼（本機演示）'
                        : '儲存頁面密碼至 Google Sheets'}
                    </span>
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      )}

      {/* 取消訂單並退款確認對話框 */}
      <ConfirmModal
        open={Boolean(voidTarget)}
        danger
        loading={voidLoading}
        title={`確認取消訂單 ${voidTarget?.pickupNo || ''} 並返還款項？`}
        description={
          voidTarget
            ? `訂單編號：${voidTarget.pickupNo}${
                voidTarget.globalOrderNo ? `（累計第 ${voidTarget.globalOrderNo} 單）` : ''
              }\n餐點內容：${voidTarget.itemsText}\n訂單金額：${formatHKD(voidTarget.total)}（${
                voidTarget.paymentMethod
              }）\n\n執行後系統將自動：\n1. 將訂單狀態標記為「已作廢」\n2. 加回所有餐點剩餘庫存${
                voidTarget.paymentMethod === '儲值扣款'
                  ? `\n3. 自動退回 ${formatHKD(voidTarget.total)} 至會員「${
                      voidTarget.memberName
                    }」儲值餘額並寫入退款流水帳`
                  : `\n3. 此為訪客現金付款，請現場退還現金 ${formatHKD(voidTarget.total)} 給顧客`
              }`
            : ''
        }
        confirmText="確認取消並退款"
        onConfirm={handleConfirmVoid}
        onCancel={() => !voidLoading && setVoidTarget(null)}
      />

      {/* 刪除套餐優惠規則確認對話框 */}
      <ConfirmModal
        open={Boolean(deleteComboTarget)}
        danger
        loading={deletingCombo}
        title={`刪除套餐優惠「${deleteComboTarget?.name || ''}」？`}
        description="刪除後，點餐收銀台將不再自動套用此套餐優惠減免（不影響已成立的歷史訂單）。"
        confirmText="確認刪除"
        onConfirm={handleConfirmDeleteCombo}
        onCancel={() => !deletingCombo && setDeleteComboTarget(null)}
      />

      {/* 重置演示資料確認對話框 */}
      <ConfirmModal
        open={resetConfirmOpen}
        danger
        title="重置本機演示資料？"
        description="將會清除您在本機演示模式建立的測試訂單與儲值紀錄，並還原為預設範例餐單與測試會員（不影響 Google Sheets 真實資料）。"
        confirmText="確認重置"
        onConfirm={() => {
          onResetDemo();
          setResetConfirmOpen(false);
        }}
        onCancel={() => setResetConfirmOpen(false)}
      />
    </div>
  );
}
