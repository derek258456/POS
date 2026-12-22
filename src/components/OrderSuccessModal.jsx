import React, { useEffect } from 'react';
import { CheckCircle2, Wallet, Banknote, Tag } from 'lucide-react';
import { formatHKD } from '../utils/format.js';

export default function OrderSuccessModal({ result, onClose }) {
  useEffect(() => {
    if (!result) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Enter' || e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [result, onClose]);

  if (!result || !result.order) return null;

  const { order } = result;
  const isMember = order.paymentMethod === '儲值扣款';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border-2 border-emerald-500">
        {/* 上方成功區塊 */}
        <div className="bg-emerald-600 text-white px-6 py-6 text-center">
          <div className="inline-flex items-center gap-2 bg-emerald-700/80 px-4 py-1.5 rounded-full text-sm font-bold mb-3">
            <CheckCircle2 className="w-5 h-5" />
            <span>下單成功！已傳送至廚房</span>
          </div>
          <div className="text-emerald-100 text-sm font-bold tracking-wider">
            請告知顧客取餐編號
          </div>
          <div className="text-7xl sm:text-8xl font-black tracking-tight my-2 drop-shadow-sm">
            {order.pickupNo}
          </div>
          <div className="inline-flex items-center gap-1.5 text-sm font-bold bg-white/15 px-3.5 py-1 rounded-xl">
            {isMember ? <Wallet className="w-4 h-4" /> : <Banknote className="w-4 h-4" />}
            <span>
              {order.paymentMethod}・{order.memberName}
            </span>
          </div>
        </div>

        {/* 訂單摘要（點餐收銀台依設定不顯示會員餘額） */}
        <div className="p-6 space-y-4">
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2">
            <div className="text-xs font-bold text-slate-500 uppercase">餐點明細</div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {(order.items || []).map((item) => (
                <div key={item.id} className="flex justify-between text-base font-bold text-slate-800">
                  <span>
                    {item.name} <span className="text-amber-600">× {item.qty}</span>
                  </span>
                  <span>{formatHKD(item.subtotal)}</span>
                </div>
              ))}
            </div>

            {order.discountTotal > 0 && (
              <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-sm font-black text-emerald-700">
                <span className="inline-flex items-center gap-1">
                  <Tag className="w-4 h-4" />
                  <span>套餐優惠自動減免</span>
                </span>
                <span>-{formatHKD(order.discountTotal)}</span>
              </div>
            )}

            <div className="border-t border-slate-200 pt-2.5 flex justify-between items-center">
              <span className="font-bold text-slate-600">本次實付總額</span>
              <span className="text-2xl font-black text-slate-900">{formatHKD(order.total)}</span>
            </div>

            {order.note && (
              <div className="mt-2 p-2.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 text-sm font-black">
                📝 備註：{order.note}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[58px] rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xl shadow-lg transition"
          >
            下一位顧客（關閉）
          </button>
        </div>
      </div>
    </div>
  );
}
