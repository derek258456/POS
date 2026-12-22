import React, { useState, useMemo, useEffect } from 'react';
import {
  Wallet,
  UserPlus,
  Search,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  History,
  X,
  UserCheck,
} from 'lucide-react';
import { formatHKD, formatTimeOnly, roundCurrency } from '../utils/format.js';

const QUICK_AMOUNTS = [50, 100, 200, 300, 500];

export default function TopupView({
  members = [],
  todayLogs = [],
  initialMemberId = '',
  initialMode = 'topup', // 'topup' | 'new'
  onSubmitTopup,
}) {
  const [mode, setMode] = useState(initialMode);
  const [memberQuery, setMemberQuery] = useState('');
  const [selectedId, setSelectedId] = useState(initialMemberId || '');
  const [amount, setAmount] = useState('100');
  const [note, setNote] = useState('');

  // 新會員開戶欄位
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newMemberId, setNewMemberId] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (initialMemberId) {
      setSelectedId(initialMemberId);
      setMode('topup');
    } else if (initialMode) {
      setMode(initialMode);
    }
  }, [initialMemberId, initialMode]);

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

  const activeMember = useMemo(
    () => members.find((m) => m.id === selectedId) || null,
    [members, selectedId]
  );

  const todayTopupLogs = useMemo(
    () => [...todayLogs].filter((l) => l.type === '現金儲值').reverse(),
    [todayLogs]
  );

  const todayTopupSum = useMemo(
    () => roundCurrency(todayTopupLogs.reduce((s, l) => s + Math.max(0, Number(l.amount || 0)), 0)),
    [todayTopupLogs]
  );

  const numericAmount = roundCurrency(Number(amount || 0));

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter' && filteredMembers.length > 0) {
      e.preventDefault();
      setSelectedId(filteredMembers[0].id);
      setMode('topup');
      setMemberQuery('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (mode === 'new') {
      if (!newName.trim()) {
        setErrorMsg('請輸入新會員姓名');
        return;
      }
      if (Number.isNaN(numericAmount) || numericAmount < 0) {
        setErrorMsg('初始儲值金額無效');
        return;
      }
    } else {
      if (!activeMember) {
        setErrorMsg('請先於左側選擇要增值的會員');
        return;
      }
      if (Number.isNaN(numericAmount) || numericAmount <= 0) {
        setErrorMsg('請輸入大於 HK$0 的增值金額');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await onSubmitTopup(
        mode === 'new'
          ? {
              isNew: true,
              name: newName.trim(),
              phone: newPhone.trim(),
              memberId: newMemberId.trim().toUpperCase(),
              amount: numericAmount,
              note: note.trim(),
            }
          : {
              isNew: false,
              memberId: activeMember.id,
              amount: numericAmount,
              note: note.trim(),
            }
      );
      if (res?.member?.id) {
        setSelectedId(res.member.id);
      }
      setMode('topup');
      setNewName('');
      setNewPhone('');
      setNewMemberId('');
      setNote('');
      setAmount('100');
    } catch (err) {
      setErrorMsg(err?.message || '增值失敗，請重試');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1600px] mx-auto p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* ==================== 左側：會員查詢與名單 ==================== */}
      <section className="lg:col-span-5 bg-white rounded-3xl shadow-sm border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900">會員餘額查詢與選擇</h2>
              <p className="text-xs text-slate-500">共 {members.length} 位會員・點選即可增值</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setMode('new');
              setErrorMsg('');
            }}
            className={`min-h-[44px] px-3.5 rounded-2xl font-black text-xs sm:text-sm flex items-center gap-1.5 transition ${
              mode === 'new'
                ? 'bg-slate-900 text-amber-400 shadow-sm'
                : 'bg-amber-400 hover:bg-amber-500 text-slate-950'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>新增開戶</span>
          </button>
        </div>

        {/* 搜尋框 */}
        <div className="relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={memberQuery}
            onChange={(e) => setMemberQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="輸入會員編號、電話或姓名（按 Enter 快速選取）..."
            className="w-full min-h-[48px] pl-11 pr-10 rounded-2xl border-2 border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none text-base font-medium"
          />
          {memberQuery && (
            <button
              type="button"
              onClick={() => setMemberQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* 會員清單（顯示完整可用餘額） */}
        <div className="space-y-2 max-h-[580px] overflow-y-auto pr-1">
          {filteredMembers.length === 0 ? (
            <div className="py-12 text-center text-slate-400 font-bold text-sm">
              找不到符合「{memberQuery}」的會員
            </div>
          ) : (
            filteredMembers.map((m) => {
              const isSelected = mode === 'topup' && m.id === selectedId;
              const low = m.balance < 20;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(m.id);
                    setMode('topup');
                    setErrorMsg('');
                  }}
                  className={`w-full min-h-[60px] px-4 py-3 rounded-2xl border-2 text-left transition flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-200'
                      : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-black text-slate-900 flex items-center gap-2 flex-wrap">
                      <span className="text-base">{m.name}</span>
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                        {m.id}
                      </span>
                      {low && (
                        <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          低餘額
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      電話：{m.phone || '未登記'}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] font-bold text-slate-400">可用餘額</div>
                    <div
                      className={`text-xl font-black ${
                        low ? 'text-amber-600' : 'text-emerald-700'
                      }`}
                    >
                      {formatHKD(m.balance)}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* ==================== 右側：增值／開戶操作面板 ＋ 今日增值紀錄 ==================== */}
      <section className="lg:col-span-7 space-y-4">
        <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
          {/* 模式切換標籤 */}
          <div className="p-4 bg-slate-50 border-b border-slate-200">
            <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-200/70 rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  setMode('topup');
                  setErrorMsg('');
                }}
                className={`min-h-[48px] rounded-xl font-black text-base flex items-center justify-center gap-2 transition ${
                  mode === 'topup'
                    ? 'bg-slate-900 text-amber-400 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Wallet className="w-5 h-5" />
                <span>現有會員增值</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('new');
                  setErrorMsg('');
                }}
                className={`min-h-[48px] rounded-xl font-black text-base flex items-center justify-center gap-2 transition ${
                  mode === 'new'
                    ? 'bg-slate-900 text-amber-400 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserPlus className="w-5 h-5" />
                <span>新會員開戶並增值</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
            {mode === 'topup' ? (
              activeMember ? (
                <div
                  className={`p-5 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-3 ${
                    activeMember.balance < 20
                      ? 'bg-amber-50 border-amber-400'
                      : 'bg-slate-900 text-white border-slate-900'
                  }`}
                >
                  <div>
                    <div
                      className={`text-xs font-bold flex items-center gap-1 ${
                        activeMember.balance < 20 ? 'text-amber-700' : 'text-amber-400'
                      }`}
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>已選取增值會員</span>
                    </div>
                    <div
                      className={`text-2xl font-black mt-0.5 ${
                        activeMember.balance < 20 ? 'text-slate-900' : 'text-white'
                      }`}
                    >
                      {activeMember.name}{' '}
                      <span
                        className={`text-base font-mono font-normal ${
                          activeMember.balance < 20 ? 'text-slate-500' : 'text-slate-300'
                        }`}
                      >
                        ({activeMember.id})
                      </span>
                    </div>
                    <div
                      className={`text-xs mt-0.5 ${
                        activeMember.balance < 20 ? 'text-slate-600' : 'text-slate-300'
                      }`}
                    >
                      電話：{activeMember.phone || '未登記'}
                    </div>
                    {activeMember.balance < 20 && (
                      <div className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-amber-800 bg-amber-200/70 px-2.5 py-1 rounded-lg">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>餘額低於 HK$20</span>
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <div
                      className={`text-xs font-bold ${
                        activeMember.balance < 20 ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      目前可用餘額
                    </div>
                    <div
                      className={`text-4xl font-black tracking-tight mt-0.5 ${
                        activeMember.balance < 20 ? 'text-amber-700' : 'text-emerald-400'
                      }`}
                    >
                      {formatHKD(activeMember.balance)}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-6 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-300 text-center text-slate-500 font-bold">
                  👈 請先從左側名單點選要增值的會員，或切換至「新會員開戶並增值」
                </div>
              )
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">
                    新會員姓名 <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="例如：陳小明"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none text-base font-medium"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">
                      電話號碼（選填，方便搜尋）
                    </label>
                    <input
                      type="tel"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="例如：91234567"
                      className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 focus:border-emerald-500 outline-none text-base"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">
                      自訂會員編號（留空自動生成）
                    </label>
                    <input
                      type="text"
                      value={newMemberId}
                      onChange={(e) => setNewMemberId(e.target.value)}
                      placeholder="自動（如 M008）"
                      className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 focus:border-emerald-500 outline-none text-base uppercase"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 快捷儲值金額 */}
            <div className="space-y-2.5">
              <label className="block text-sm font-bold text-slate-700">
                {mode === 'new' ? '初始現場現金增值金額（HK$）' : '現場現金增值金額（HK$）'}
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {QUICK_AMOUNTS.map((val) => {
                  const selected = Number(amount) === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setAmount(String(val))}
                      className={`min-h-[54px] rounded-2xl font-black text-lg border-2 transition ${
                        selected
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-md'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      +${val}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-slate-500">
                    HK$
                  </span>
                  <input
                    type="number"
                    min={mode === 'new' ? 0 : 1}
                    step="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="自訂金額"
                    className="w-full min-h-[52px] pl-14 pr-4 rounded-xl border border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-xl font-black text-slate-900"
                  />
                </div>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="備註（選填，例如：收現金 $100）"
                  className="w-full min-h-[52px] px-4 rounded-xl border border-slate-200 focus:border-slate-400 outline-none text-sm"
                />
              </div>
            </div>

            {/* 增值後餘額預覽 */}
            <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200 flex items-center justify-between">
              <span className="text-sm sm:text-base font-bold text-emerald-900">
                {mode === 'new' ? '開戶後可用餘額' : '增值後最新餘額'}
              </span>
              <span className="text-3xl font-black text-emerald-700">
                {formatHKD(
                  mode === 'new'
                    ? Math.max(0, numericAmount)
                    : roundCurrency((activeMember?.balance || 0) + Math.max(0, numericAmount))
                )}
              </span>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || (mode === 'topup' && !activeMember)}
              className="w-full min-h-[60px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xl flex items-center justify-center gap-2.5 shadow-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span>正在寫入試算表...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-6 h-6" />
                  <span>
                    {mode === 'new' ? '確認開戶並增值' : '確認現場現金增值'}
                    {numericAmount > 0 ? `（+${formatHKD(numericAmount)}）` : ''}
                  </span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* 今日現場增值紀錄 */}
        <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-emerald-600" />
              <h3 className="text-base sm:text-lg font-black text-slate-900">
                今日現場現金增值紀錄 ({todayTopupLogs.length})
              </h3>
            </div>
            <span className="px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-black">
              今日累計收現：{formatHKD(todayTopupSum)}
            </span>
          </div>

          {todayTopupLogs.length === 0 ? (
            <div className="py-8 text-center text-slate-400 font-bold text-sm">
              今日尚無增值紀錄
            </div>
          ) : (
            <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
              {todayTopupLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 text-sm">
                        {log.memberName} ({log.memberId})
                      </span>
                      <span className="text-xs font-mono text-slate-400">
                        {formatTimeOnly(log.time)}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 truncate">{log.note || '現場現金儲值'}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-black text-base text-emerald-700">
                      +{formatHKD(log.amount)}
                    </div>
                    <div className="text-xs text-slate-500">餘 {formatHKD(log.balanceAfter)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
