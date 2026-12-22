import { roundCurrency } from './format.js';

/**
 * 根據購物車品項與啟用中的套餐規則，自動計算最佳（優惠最大）套餐減免
 *
 * @param {Array<{ id: string, name?: string, price: number, qty: number }>} cartItems
 * @param {Array<{ id: string, name: string, items: Array<{ id: string, qty: number }>, discount: number, active: boolean }>} combos
 * @returns {{
 *   originalTotal: number,
 *   discountTotal: number,
 *   finalTotal: number,
 *   appliedCombos: Array<{ id: string, name: string, times: number, discountPerSet: number, totalDiscount: number }>
 * }}
 */
export function calculateComboDiscounts(cartItems = [], combos = []) {
  const originalTotal = roundCurrency(
    cartItems.reduce((sum, it) => sum + roundCurrency(Number(it.price || 0) * Number(it.qty || 0)), 0)
  );

  // 建立剩餘可配對的品項數量池
  const remaining = {};
  cartItems.forEach((it) => {
    const id = String(it.id || '').trim();
    const qty = Math.floor(Number(it.qty || 0));
    if (id && qty > 0) {
      remaining[id] = (remaining[id] || 0) + qty;
    }
  });

  // 僅保留啟用中、有效品項且折扣 > 0 的套餐，依單組減免金額由高到低貪婪配對
  const activeCombos = (Array.isArray(combos) ? combos : [])
    .filter(
      (c) =>
        c &&
        c.active &&
        Number(c.discount || 0) > 0 &&
        Array.isArray(c.items) &&
        c.items.length > 0
    )
    .sort((a, b) => Number(b.discount || 0) - Number(a.discount || 0));

  const appliedCombos = [];
  let discountTotal = 0;

  for (const combo of activeCombos) {
    // 合併同套餐內重複的品項需求
    const reqMap = {};
    let validRule = true;
    for (const req of combo.items) {
      const id = String(req.id || '').trim();
      const qty = Math.floor(Number(req.qty || 0));
      if (!id || qty <= 0) {
        validRule = false;
        break;
      }
      reqMap[id] = (reqMap[id] || 0) + qty;
    }
    if (!validRule) continue;

    // 計算目前剩餘數量最多可湊成幾組此套餐
    let possibleSets = Infinity;
    for (const [id, needQty] of Object.entries(reqMap)) {
      const avail = remaining[id] || 0;
      const sets = Math.floor(avail / needQty);
      if (sets < possibleSets) possibleSets = sets;
    }

    if (possibleSets > 0 && Number.isFinite(possibleSets)) {
      for (const [id, needQty] of Object.entries(reqMap)) {
        remaining[id] -= needQty * possibleSets;
      }
      const perSet = roundCurrency(combo.discount);
      const comboTotalDiscount = roundCurrency(perSet * possibleSets);
      discountTotal = roundCurrency(discountTotal + comboTotalDiscount);
      appliedCombos.push({
        id: combo.id,
        name: combo.name,
        times: possibleSets,
        discountPerSet: perSet,
        totalDiscount: comboTotalDiscount,
      });
    }
  }

  const clampedDiscount = Math.min(originalTotal, discountTotal);
  const finalTotal = roundCurrency(Math.max(0, originalTotal - clampedDiscount));

  return {
    originalTotal,
    discountTotal: clampedDiscount,
    finalTotal,
    appliedCombos,
  };
}

/**
 * 計算單一套餐規則的原價與優惠後價格（供 POS 套餐分頁與後台顯示）
 */
export function getComboPriceSummary(combo, menu = []) {
  const menuById = {};
  menu.forEach((m) => {
    menuById[m.id] = m;
  });

  let originalPrice = 0;
  let allAvailable = true;
  const resolvedItems = (combo.items || []).map((req) => {
    const m = menuById[req.id];
    const qty = Math.floor(Number(req.qty || 1));
    if (!m || !m.active || Number(m.stock || 0) < qty) {
      allAvailable = false;
    }
    const unitPrice = m ? roundCurrency(m.price) : 0;
    originalPrice = roundCurrency(originalPrice + unitPrice * qty);
    return {
      id: req.id,
      name: m ? m.name : req.name || req.id,
      qty,
      unitPrice,
      stock: m ? Number(m.stock || 0) : 0,
      active: Boolean(m && m.active),
    };
  });

  const discount = roundCurrency(combo.discount || 0);
  const comboPrice = roundCurrency(Math.max(0, originalPrice - discount));
  return {
    originalPrice,
    discount,
    comboPrice,
    allAvailable: resolvedItems.length > 0 && allAvailable,
    resolvedItems,
  };
}
