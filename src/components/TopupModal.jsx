import React, { useState, useEffect, useMemo } from 'react';
import { X, UserPlus, Wallet, Search, Loader2, CheckCircle2 } from 'lucide-react';
import { formatHKD, roundCurrency } from '../utils/format.js';

const QUICK_AMOUNTS = [50, 100, 200];

export default function TopupModal({
  open,
  members,
  initialMember = null,
  initialMode = 'topup', // 'topup' | 'new'
  onClose,
  onSubmit,
}) {
  const [mode, setMode] = useState(initialMode);
  const [memberQuery, setMemberQuery] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [amount, setAmount] = useState('100');
  const [note, setNote] = useState('');

  // 新會員欄位
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newMemberId, setNewMemberId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setSubmitting(false);
    setNote('');
    setMemberQuery('');
    setNewName('');
    setNewPhone('');
    setNewMemberId('');
    if (initialMember) {
      setMode('topup');
      setSelectedId(initialMember.id);
      setAmount('100');
    } else {
      setMode(initialMode);
      setSelectedId('');
      setAmount('100');
    }
  }, [open, initialMember, initialMode]);

  const filteredMembers = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return members.slice(0, 6);
    return members
      .filter(
        (m) =>
          m.id.toLowerCase().includes(q) ||
          m.name.toLowerCase().includes(q) ||
          String(m.phone || '').toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [members, memberQuery]);

  const activeMember = useMemo(
    () => members.find((m) => m.id === selectedId) || null,
    [members, selectedId]
  );

  if (!open) return null;

  const numericAmount = roundCurrency(Number(amount || 0));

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
        setErrorMsg('請先選擇要儲值的會員');
        return;
      }
      if (Number.isNaN(numericAmount) || numericAmount <= 0) {
        setErrorMsg('請輸入大於 HK$0 的儲值金額');
        return;
      }
    }

    setSubmitting(true);
    try {
      await onSubmit(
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
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || '儲值失敗，請重試');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        {/* 頂部標題 */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Wallet className="w-6 h-6 text-amber-400" />
            <h2 className="text-xl font-black">快捷開戶 / 現場儲值</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* 模式切換 */}
        <div className="px-6 pt-4 pb-2 shrink-0">
          <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setMode('topup');
                setErrorMsg('');
              }}
              className={`min-h-[48px] rounded-xl font-bold text-base flex items-center justify-center gap-2 transition ${
                mode === 'topup'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Wallet className="w-5 h-5" />
              <span>現有會員儲值</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('new');
                setErrorMsg('');
              }}
              className={`min-h-[48px] rounded-xl font-bold text-base flex items-center justify-center gap-2 transition ${
                mode === 'new'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <UserPlus className="w-5 h-5" />
              <span>新增會員開戶</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="px-6 py-4 space-y-4 overflow-y-auto flex-1">
          {mode === 'topup' ? (
            <div className="space-y-3">
              <label className="block text-sm font-bold text-slate-700">選擇儲值會員</label>
              <div className="relative">
                <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={memberQuery}
                  onChange={(e) => setMemberQuery(e.target.value)}
                  placeholder="搜尋會員編號、姓名或電話..."
                  className="w-full min-h-[48px] pl-11 pr-4 rounded-xl border border-slate-300 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none text-base"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                {filteredMembers.map((m) => {
                  const isSelected = m.id === selectedId;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedId(m.id)}
                      className={`min-h-[52px] p-2.5 rounded-xl border text-left transition flex flex-col justify-center ${
                        isSelected
                          ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-200'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-slate-900 truncate">{m.name}</span>
                        <span className="text-xs font-mono text-slate-500">{m.id}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs mt-0.5">
                        <span className="text-slate-500">{m.phone || '無電話'}</span>
                        <span className="font-bold text-emerald-700">{formatHKD(m.balance)}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeMember && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-slate-500 font-medium">目前選擇會員</div>
                    <div className="font-black text-slate-900 text-base">
                      {activeMember.name}{' '}
                      <span className="text-sm font-mono font-normal text-slate-500">
                        ({activeMember.id})
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">現有餘額</div>
                    <div className="text-lg font-black text-emerald-700">
                      {formatHKD(activeMember.balance)}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">
                  會員姓名 <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="例如：陳小明"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none text-base"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">
                    電話號碼（方便快速查詢）
                  </label>
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="例如：91234567"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none text-base"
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
                    placeholder="自動（如 M006）"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 outline-none text-base uppercase"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 儲值金額選擇 */}
          <div className="space-y-2.5">
            <label className="block text-sm font-bold text-slate-700">
              {mode === 'new' ? '初始現金儲值金額（HK$）' : '現場現金儲值金額（HK$）'}
            </label>
            <div className="grid grid-cols-3 gap-2.5">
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
                placeholder="輸入其他金額"
                className="w-full min-h-[52px] pl-14 pr-4 rounded-xl border border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-xl font-black text-slate-900"
              />
            </div>

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="備註（選填，例如：收現金 $100）"
              className="w-full min-h-[48px] px-4 rounded-xl border border-slate-200 focus:border-slate-400 outline-none text-sm"
            />
          </div>

          {/* 預計餘額預覽 */}
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
            <span className="text-sm font-bold text-emerald-900">
              {mode === 'new' ? '開戶後可用餘額' : '儲值後最新餘額'}
            </span>
            <span className="text-2xl font-black text-emerald-700">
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

          </div>

          {/* 固定底部送出按鈕列 */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="w-1/3 min-h-[54px] rounded-2xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold text-base transition"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 min-h-[54px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-lg flex items-center justify-center gap-2 shadow-lg transition disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>正在寫入試算表...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-6 h-6" />
                  <span>{mode === 'new' ? '確認開戶並儲值' : '確認現場現金儲值'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
