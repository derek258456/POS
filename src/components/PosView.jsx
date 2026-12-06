import React, { useState, useMemo, useRef } from 'react';
import {
  Search,
  UserPlus,
  Wallet,
  Banknote,
  AlertTriangle,
  XCircle,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  Loader2,
  CheckCircle2,
  UserCheck,
  X,
} from 'lucide-react';
import { formatHKD, roundCurrency } from '../utils/format.js';

export default function PosView({
  menu,
  members,
  selectedMemberId,
  onSelectMember,
  onOpenTopupModal,
  onSubmitOrder,
}) {
  const [paymentMode, setPaymentMode] = useState('儲值扣款'); // '儲值扣款' | '訪客現金'
  const [memberSearch, setMemberSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('全部');
  const [cart, setCart] = useState([]); // [{ id, qty }]
  const [cashReceived, setCashReceived] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const searchInputRef = useRef(null);

  const selectedMember = useMemo(
    () => members.find((m) => m.id === selectedMemberId) || null,
    [members, selectedMemberId]
  );

  // 模糊搜尋會員（支援編號、電話、姓名）
  const matchedMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return members.slice(0, 8);
    return members.filter(
      (m) =>
        m.id.toLowerCase().includes(q) ||
        String(m.phone || '').toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q)
    );
  }, [members, memberSearch]);

  // 動態整理分類標籤
  const categories = useMemo(() => {
    const base = ['全部', '小食', '飲品', '套餐'];
    const extras = [];
    menu.forEach((item) => {
      if (item.active && item.category && !base.includes(item.category) && !extras.includes(item.category)) {
        extras.push(item.category);
      }
    });
    return [...base, ...extras];
  }, [menu]);

  // 篩選上架中的餐單品項
  const visibleMenu = useMemo(() => {
    return menu.filter((item) => {
      if (!item.active) return false;
      if (activeCategory === '全部') return true;
      return item.category === activeCategory;
    });
  }, [menu, activeCategory]);

  // 購物車詳細資料（與最新餐單同步）
  const cartDetails = useMemo(() => {
    return cart
      .map((entry) => {
        const menuItem = menu.find((m) => m.id === entry.id);
        if (!menuItem) return null;
        return {
          ...menuItem,
          qty: entry.qty,
          subtotal: roundCurrency(menuItem.price * entry.qty),
        };
      })
      .filter(Boolean);
  }, [cart, menu]);

  const cartQtyMap = useMemo(() => {
    const map = {};
    cart.forEach((c) => {
      map[c.id] = c.qty;
    });
    return map;
  }, [cart]);

  const cartTotal = useMemo(
    () => roundCurrency(cartDetails.reduce((sum, item) => sum + item.subtotal, 0)),
    [cartDetails]
  );

  const totalItemsCount = useMemo(
    () => cartDetails.reduce((sum, item) => sum + item.qty, 0),
    [cartDetails]
  );

  const isMemberMode = paymentMode === '儲值扣款';
  const remainingAfterOrder = selectedMember
    ? roundCurrency(selectedMember.balance - cartTotal)
    : null;
  const isInsufficientBalance =
    isMemberMode && selectedMember && cartTotal > 0 && selectedMember.balance < cartTotal;
  const isLowBalance = isMemberMode && selectedMember && selectedMember.balance < 20;

  const canCheckout =
    !submitting &&
    cartDetails.length > 0 &&
    (!isMemberMode || (Boolean(selectedMember) && !isInsufficientBalance));

  const addToCart = (item) => {
    if (!item.active || item.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((c) => c.id === item.id);
      if (existing) {
        if (existing.qty >= item.stock) return prev;
        return prev.map((c) => (c.id === item.id ? { ...c, qty: c.qty + 1 } : c));
      }
      return [...prev, { id: item.id, qty: 1 }];
    });
  };

  const updateCartQty = (id, delta) => {
    const menuItem = menu.find((m) => m.id === id);
    const maxStock = menuItem ? menuItem.stock : 0;
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.id !== id) return c;
          const nextQty = Math.min(maxStock, c.qty + delta);
          return nextQty > 0 ? { ...c, qty: nextQty } : null;
        })
        .filter(Boolean)
    );
  };

  const removeFromCart = (id) => {
    setCart((prev) => prev.filter((c) => c.id !== id));
  };

  const clearCart = () => {
    setCart([]);
    setCashReceived('');
  };

  const handleMemberSearchKeyDown = (e) => {
    if (e.key === 'Enter' && matchedMembers.length > 0) {
      e.preventDefault();
      onSelectMember(matchedMembers[0].id);
      setMemberSearch('');
    }
  };

  const handleCheckout = async () => {
    if (!canCheckout) return;
    setSubmitting(true);
    try {
      await onSubmitOrder({
        paymentMethod: paymentMode,
        memberId: isMemberMode ? selectedMember.id : 'GUEST',
        items: cartDetails.map((it) => ({ id: it.id, qty: it.qty })),
      });
      setCart([]);
      setCashReceived('');
    } catch (err) {
      // 錯誤訊息已由 App.jsx Toast 提示，保留購物車供收銀員調整
    } finally {
      setSubmitting(false);
    }
  };

  const cashChange =
    !isMemberMode && cashReceived !== '' && Number(cashReceived) >= cartTotal
      ? roundCurrency(Number(cashReceived) - cartTotal)
      : null;

  return (
    <div className="max-w-[1600px] mx-auto p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* ==================== 左側：會員查詢與快捷儲值面板 ==================== */}
      <section className="lg:col-span-3 bg-white rounded-3xl shadow-sm border border-slate-200 p-4 space-y-4">
        {/* 付款模式切換：會員儲值 vs 訪客現金 */}
        <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-slate-100 rounded-2xl">
          <button
            type="button"
            onClick={() => setPaymentMode('儲值扣款')}
            className={`min-h-[48px] rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 transition ${
              isMemberMode
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wallet className="w-4 h-4" />
            <span>會員儲值</span>
          </button>
          <button
            type="button"
            onClick={() => setPaymentMode('訪客現金')}
            className={`min-h-[48px] rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 transition ${
              !isMemberMode
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Banknote className="w-4 h-4" />
            <span>訪客現金</span>
          </button>
        </div>

        {isMemberMode ? (
          <>
            {/* 搜尋輸入框 */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500">
                會員編號 / 電話 / 姓名（按 Enter 快速選取）
              </label>
              <div className="relative">
                <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  onKeyDown={handleMemberSearchKeyDown}
                  placeholder="輸入 M001 或 9123..."
                  className="w-full min-h-[48px] pl-11 pr-10 rounded-xl border-2 border-slate-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-100 outline-none text-base font-medium"
                />
                {memberSearch && (
                  <button
                    type="button"
                    onClick={() => setMemberSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* 目前已選會員資訊卡片 */}
            {selectedMember ? (
              <div
                className={`rounded-2xl p-4 border-2 space-y-3 transition ${
                  isInsufficientBalance
                    ? 'bg-rose-50 border-rose-400'
                    : isLowBalance
                      ? 'bg-amber-50 border-amber-400'
                      : 'bg-slate-900 text-white border-slate-900'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div
                      className={`text-xs font-bold flex items-center gap-1 ${
                        isInsufficientBalance
                          ? 'text-rose-600'
                          : isLowBalance
                            ? 'text-amber-700'
                            : 'text-amber-400'
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>已選取付款會員</span>
                    </div>
                    <div
                      className={`text-xl font-black mt-0.5 ${
                        isInsufficientBalance || isLowBalance ? 'text-slate-900' : 'text-white'
                      }`}
                    >
                      {selectedMember.name}
                    </div>
                    <div
                      className={`text-xs font-mono ${
                        isInsufficientBalance || isLowBalance ? 'text-slate-600' : 'text-slate-300'
                      }`}
                    >
                      {selectedMember.id}・{selectedMember.phone || '無電話'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectMember('')}
                    className={`p-1.5 rounded-lg text-xs font-bold ${
                      isInsufficientBalance || isLowBalance
                        ? 'text-slate-500 hover:bg-black/5'
                        : 'text-slate-400 hover:bg-white/10 hover:text-white'
                    }`}
                    title="取消選取會員"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div
                  className={`pt-2 border-t flex items-end justify-between ${
                    isInsufficientBalance
                      ? 'border-rose-200'
                      : isLowBalance
                        ? 'border-amber-200'
                        : 'border-slate-700'
                  }`}
                >
                  <span
                    className={`text-xs font-bold ${
                      isInsufficientBalance || isLowBalance ? 'text-slate-600' : 'text-slate-400'
                    }`}
                  >
                    可用儲值餘額
                  </span>
                  <span
                    className={`text-3xl font-black tracking-tight ${
                      isInsufficientBalance
                        ? 'text-rose-600'
                        : isLowBalance
                          ? 'text-amber-700'
                          : 'text-emerald-400'
                    }`}
                  >
                    {formatHKD(selectedMember.balance)}
                  </span>
                </div>

                {/* 紅色餘額不足警示 */}
                {isInsufficientBalance && (
                  <div className="p-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-start gap-2">
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      餘額不足以支付目前購物車！尚欠{' '}
                      {formatHKD(roundCurrency(cartTotal - selectedMember.balance))}，請先現場儲值。
                    </span>
                  </div>
                )}

                {/* 黃色低餘額提醒 (< $20) */}
                {!isInsufficientBalance && isLowBalance && (
                  <div className="p-2.5 rounded-xl bg-amber-400/40 text-amber-950 text-xs font-bold flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                    <span>會員餘額低於 HK$20，建議提醒顧客順便增值！</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onOpenTopupModal(selectedMember, 'topup')}
                  className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm flex items-center justify-center gap-2 transition shadow-sm"
                >
                  <Wallet className="w-4 h-4" />
                  <span>為 {selectedMember.name} 立即現場儲值</span>
                </button>
              </div>
            ) : (
              <div className="rounded-2xl p-4 bg-slate-50 border border-dashed border-slate-300 text-center text-sm text-slate-500 font-medium">
                請於上方搜尋或點擊下方名單選取付款會員
              </div>
            )}

            {/* 會員快速選取列表 */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>{memberSearch ? `符合結果 (${matchedMembers.length})` : '會員快速選取'}</span>
                <span>共 {members.length} 位</span>
              </div>
              <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
                {matchedMembers.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-50 text-center text-sm text-slate-500">
                    找不到符合「{memberSearch}」的會員
                  </div>
                ) : (
                  matchedMembers.map((m) => {
                    const isSelected = m.id === selectedMemberId;
                    const low = m.balance < 20;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          onSelectMember(m.id);
                          setMemberSearch('');
                        }}
                        className={`w-full min-h-[52px] px-3 py-2 rounded-xl border text-left transition flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-200'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate flex items-center gap-1.5">
                            <span>{m.name}</span>
                            <span className="text-xs font-mono font-normal text-slate-400">
                              {m.id}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500">{m.phone || '未登記電話'}</div>
                        </div>
                        <div
                          className={`text-sm font-black shrink-0 px-2 py-1 rounded-lg ${
                            low
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {formatHKD(m.balance)}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-2xl p-5 bg-emerald-50 border-2 border-emerald-300 space-y-3">
            <div className="flex items-center gap-2 text-emerald-800 font-black text-lg">
              <Banknote className="w-6 h-6" />
              <span>訪客現金付款模式</span>
            </div>
            <p className="text-sm text-emerald-900/80 leading-relaxed">
              適用於未開戶的現場顧客。訂單將直接記為「訪客現金」，並計入今日現場應收現金總額。
            </p>
          </div>
        )}

        {/* 快捷開戶 / 現場儲值常駐按鈕 */}
        <button
          type="button"
          onClick={() => onOpenTopupModal(null, 'new')}
          className="w-full min-h-[52px] rounded-2xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-base flex items-center justify-center gap-2 shadow-sm transition"
        >
          <UserPlus className="w-5 h-5" />
          <span>快捷開戶 / 現場儲值</span>
        </button>
      </section>

      {/* ==================== 中間：大按鈕觸控餐單區 ==================== */}
      <section className="lg:col-span-5 bg-white rounded-3xl shadow-sm border border-slate-200 p-4 space-y-4">
        {/* 分類篩選標籤 */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {categories.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`min-h-[48px] px-5 rounded-2xl font-black text-base whitespace-nowrap transition ${
                  active
                    ? 'bg-slate-900 text-amber-400 shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* 餐單網格卡片 */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-3">
          {visibleMenu.length === 0 ? (
            <div className="col-span-full py-12 text-center text-slate-400 font-bold">
              此分類目前沒有上架品項
            </div>
          ) : (
            visibleMenu.map((item) => {
              const soldOut = item.stock <= 0;
              const qtyInCart = cartQtyMap[item.id] || 0;
              const reachedMax = !soldOut && qtyInCart >= item.stock;
              const lowStock = !soldOut && item.stock <= 5;

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={soldOut || reachedMax}
                  onClick={() => addToCart(item)}
                  className={`relative min-h-[126px] p-3.5 rounded-2xl border-2 text-left flex flex-col justify-between transition active:scale-[0.98] ${
                    soldOut
                      ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed opacity-70'
                      : qtyInCart > 0
                        ? 'bg-amber-50/70 border-amber-500 shadow-sm hover:bg-amber-50'
                        : 'bg-white border-slate-200 hover:border-slate-400 hover:shadow-md'
                  }`}
                >
                  {/* 已選數量角標 */}
                  {qtyInCart > 0 && (
                    <span className="absolute -top-2.5 -right-2.5 min-w-[30px] h-[30px] px-2 rounded-full bg-amber-500 text-slate-950 font-black text-sm flex items-center justify-center shadow-md border-2 border-white">
                      {qtyInCart}
                    </span>
                  )}

                  {/* 售罄印章 */}
                  {soldOut && (
                    <div className="absolute inset-0 rounded-2xl bg-slate-200/55 flex items-center justify-center pointer-events-none">
                      <span className="px-3.5 py-1 rounded-xl bg-slate-800 text-white font-black text-sm tracking-widest shadow">
                        售罄
                      </span>
                    </div>
                  )}

                  <div>
                    <div className="text-[11px] font-bold text-slate-400 mb-1">
                      {item.category}・{item.id}
                    </div>
                    <div
                      className={`font-black text-base leading-snug line-clamp-2 ${
                        soldOut ? 'text-slate-400 line-through' : 'text-slate-900'
                      }`}
                    >
                      {item.name}
                    </div>
                  </div>

                  <div className="pt-3 flex items-end justify-between gap-1">
                    <span
                      className={`text-xl font-black ${
                        soldOut ? 'text-slate-400' : 'text-amber-600'
                      }`}
                    >
                      {formatHKD(item.price)}
                    </span>
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-lg ${
                        soldOut
                          ? 'bg-slate-200 text-slate-500'
                          : lowStock
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      餘 {item.stock}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* ==================== 右側：購物車與結帳區 ==================== */}
      <section className="lg:col-span-4 bg-white rounded-3xl shadow-sm border border-slate-200 p-4 flex flex-col lg:sticky lg:top-[84px]">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-slate-900" />
            <h2 className="text-lg font-black text-slate-900">
              目前點餐清單
              {totalItemsCount > 0 && (
                <span className="ml-2 text-sm font-black px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  {totalItemsCount} 件
                </span>
              )}
            </h2>
          </div>
          {cartDetails.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              disabled={submitting}
              className="min-h-[40px] px-3 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-1 transition"
            >
              <Trash2 className="w-4 h-4" />
              <span>清空</span>
            </button>
          )}
        </div>

        {/* 購物車品項清單 */}
        <div className="py-3 space-y-2.5 min-h-[200px] max-h-[380px] overflow-y-auto">
          {cartDetails.length === 0 ? (
            <div className="h-[190px] flex flex-col items-center justify-center text-slate-400 gap-2">
              <ShoppingCart className="w-10 h-10 opacity-30" />
              <p className="text-sm font-bold">點擊中間餐單品項加入購物車</p>
            </div>
          ) : (
            cartDetails.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-slate-900 text-sm sm:text-base truncate">
                    {item.name}
                  </div>
                  <div className="text-xs text-slate-500 font-medium">
                    {formatHKD(item.price)} × {item.qty} ={' '}
                    <span className="font-black text-slate-800">{formatHKD(item.subtotal)}</span>
                  </div>
                </div>

                {/* 大觸控加減按鈕 */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.id, -1)}
                    disabled={submitting}
                    className="w-11 h-11 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 flex items-center justify-center text-slate-800 active:scale-95 transition"
                    aria-label="減少數量"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <span className="w-8 text-center font-black text-base text-slate-900">
                    {item.qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.id, 1)}
                    disabled={submitting || item.qty >= item.stock}
                    className="w-11 h-11 rounded-xl bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center active:scale-95 transition disabled:opacity-40"
                    aria-label="增加數量"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.id)}
                    disabled={submitting}
                    className="w-10 h-11 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition"
                    aria-label="移除品項"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* 訪客現金找續小幫手（選填） */}
        {!isMemberMode && cartTotal > 0 && (
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>收現找續計算（選填）</span>
              {cashChange !== null && (
                <span className="text-sm font-black text-emerald-700">
                  應找續：{formatHKD(cashChange)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {[20, 50, 100, 500].map((noteVal) => (
                <button
                  key={noteVal}
                  type="button"
                  onClick={() => setCashReceived(String(noteVal))}
                  className="flex-1 min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition"
                >
                  ${noteVal}
                </button>
              ))}
              <input
                type="number"
                min="0"
                value={cashReceived}
                onChange={(e) => setCashReceived(e.target.value)}
                placeholder="實收"
                className="w-20 min-h-[40px] px-2 rounded-xl border border-slate-300 text-sm font-bold text-center outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        )}

        {/* 結帳金額與餘額摘要 */}
        <div className="mt-3 pt-4 border-t-2 border-slate-100 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-base font-bold text-slate-600">訂單總金額</span>
            <span className="text-3xl font-black text-slate-900">{formatHKD(cartTotal)}</span>
          </div>

          {isMemberMode && (
            <div className="rounded-2xl p-3 bg-slate-50 border border-slate-200 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">付款會員</span>
                <span className="font-bold text-slate-900">
                  {selectedMember ? `${selectedMember.name} (${selectedMember.id})` : '尚未選擇'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">扣款後預計剩餘餘額</span>
                <span
                  className={`font-black text-base ${
                    remainingAfterOrder === null
                      ? 'text-slate-400'
                      : remainingAfterOrder < 0
                        ? 'text-rose-600'
                        : remainingAfterOrder < 20
                          ? 'text-amber-600'
                          : 'text-emerald-700'
                  }`}
                >
                  {remainingAfterOrder === null ? '--' : formatHKD(remainingAfterOrder)}
                </span>
              </div>
            </div>
          )}

          {/* 確認結帳按鈕（含 Loading 鎖定防止連點重複下單） */}
          <button
            type="button"
            onClick={handleCheckout}
            disabled={!canCheckout}
            className={`w-full min-h-[60px] rounded-2xl font-black text-xl flex items-center justify-center gap-2.5 shadow-lg transition active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed ${
              isMemberMode
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-slate-900 hover:bg-slate-800 text-amber-400'
            }`}
          >
            {submitting ? (
              <>
                <Loader2 className="w-6 h-6 animate-spin" />
                <span>鎖定交易中，請稍候...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-6 h-6" />
                <span>
                  {isMemberMode ? '確認扣款下單' : '確認訪客現金下單'}
                  {cartTotal > 0 ? `（${formatHKD(cartTotal)}）` : ''}
                </span>
              </>
            )}
          </button>

          {isMemberMode && !selectedMember && cartTotal > 0 && (
            <p className="text-center text-xs font-bold text-amber-700">
              請先於左側選擇會員，或切換至「訪客現金」結帳
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
