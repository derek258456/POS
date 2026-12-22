import React, { useState, useEffect, useRef } from 'react';
import {
  Lock,
  Unlock,
  Eye,
  EyeOff,
  ArrowLeft,
  Loader2,
  ShieldCheck,
  Delete,
  AlertCircle,
} from 'lucide-react';

const ROLE_META = {
  topup: { label: '增值餘額', desc: '管理會員儲值餘額與新會員開戶' },
  kitchen: { label: '廚房出餐區', desc: '檢視待出餐訂單與標記餐點完成' },
  display: { label: '叫號螢幕', desc: '操作顧客取餐叫號螢幕與廣東話報號' },
  admin: { label: '結算與後台', desc: '檢視營收毛利、餐單庫存、套餐與系統設定' },
};

export default function PageLockScreen({
  role,
  isDemoMode,
  onVerify,
  onBackToPos,
}) {
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const inputRef = useRef(null);

  const meta = ROLE_META[role] || { label: '受保護頁面', desc: '此頁面需輸入密碼方可進入' };

  // 切換受保護頁面時清空密碼與錯誤訊息並自動聚焦輸入框
  useEffect(() => {
    setPassword('');
    setErrorMsg('');
    setShowPwd(false);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
  }, [role]);

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    const trimmed = password.trim();
    if (!trimmed) {
      setErrorMsg('請輸入密碼');
      inputRef.current?.focus();
      return;
    }
    setVerifying(true);
    setErrorMsg('');
    try {
      await onVerify(role, trimmed);
      setPassword('');
    } catch (err) {
      setErrorMsg(err?.message || '密碼錯誤，請重新輸入');
      setPassword('');
      inputRef.current?.focus();
    } finally {
      setVerifying(false);
    }
  };

  const appendDigit = (digit) => {
    if (verifying) return;
    setErrorMsg('');
    setPassword((prev) => `${prev}${digit}`);
    inputRef.current?.focus();
  };

  const handleBackspace = () => {
    if (verifying) return;
    setErrorMsg('');
    setPassword((prev) => prev.slice(0, -1));
    inputRef.current?.focus();
  };

  return (
    <div className="min-h-[calc(100vh-88px)] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border-2 border-slate-200 overflow-hidden">
        {/* 頂部鎖定標題列 */}
        <div className="bg-slate-900 text-white px-6 py-6 text-center space-y-2">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shadow-lg">
            <Lock className="w-8 h-8" strokeWidth={2.5} />
          </div>
          <h2 className="text-2xl font-black tracking-tight">「{meta.label}」需要密碼</h2>
          <p className="text-xs sm:text-sm text-slate-300">{meta.desc}</p>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-300">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {isDemoMode
                ? '本機演示模式（預設密碼：1234，後台 8888）'
                : '密碼由 Google 試算表「頁面密碼」工作表驗證'}
            </span>
          </div>
        </div>

        {/* 密碼輸入表單與觸控數字鍵盤 */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-sm font-bold text-slate-700">請輸入存取密碼</label>
            <div className="relative">
              <input
                ref={inputRef}
                type={showPwd ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                disabled={verifying}
                placeholder="輸入密碼..."
                autoComplete="off"
                className="w-full min-h-[56px] pl-4 pr-12 rounded-2xl border-2 border-slate-300 focus:border-amber-500 focus:ring-2 focus:ring-amber-100 outline-none text-2xl font-black tracking-widest text-center text-slate-900"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                aria-label={showPwd ? '隱藏密碼' : '顯示密碼'}
              >
                {showPwd ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-black flex items-center justify-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 觸控快捷數字鍵盤（平板收銀方便單手輸入，亦可直接使用鍵盤輸入英數密碼） */}
          <div className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                disabled={verifying}
                onClick={() => appendDigit(digit)}
                className="min-h-[52px] rounded-2xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-900 font-black text-xl transition disabled:opacity-50"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              disabled={verifying}
              onClick={() => {
                setPassword('');
                setErrorMsg('');
                inputRef.current?.focus();
              }}
              className="min-h-[52px] rounded-2xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 font-bold text-sm transition disabled:opacity-50"
            >
              清除
            </button>
            <button
              type="button"
              disabled={verifying}
              onClick={() => appendDigit('0')}
              className="min-h-[52px] rounded-2xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-900 font-black text-xl transition disabled:opacity-50"
            >
              0
            </button>
            <button
              type="button"
              disabled={verifying}
              onClick={handleBackspace}
              className="min-h-[52px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center justify-center transition disabled:opacity-50"
              aria-label="退格"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>

          <button
            type="submit"
            disabled={verifying || !password.trim()}
            className="w-full min-h-[56px] rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-black text-lg flex items-center justify-center gap-2 shadow-lg transition disabled:opacity-50"
          >
            {verifying ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>驗證密碼中...</span>
              </>
            ) : (
              <>
                <Unlock className="w-5 h-5" />
                <span>解鎖進入「{meta.label}」</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onBackToPos}
            className="w-full min-h-[48px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm flex items-center justify-center gap-1.5 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>返回點餐收銀台（免密碼）</span>
          </button>
        </form>
      </div>
    </div>
  );
}
