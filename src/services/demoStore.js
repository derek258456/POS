import { formatDateTime, getTodayDateStr, roundCurrency } from '../utils/format.js';

const DEMO_DB_KEY = 'snack_pos_demo_db_v1';

function pad(num, size = 3) {
  return String(num).padStart(size, '0');
}

function createSeedDatabase() {
  const now = Date.now();
  const tOpen = formatDateTime(new Date(now - 45 * 60 * 1000));
  const tOrder1 = formatDateTime(new Date(now - 18 * 60 * 1000));
  const tOrder1Done = formatDateTime(new Date(now - 14 * 60 * 1000));
  const tOrder2 = formatDateTime(new Date(now - 6 * 60 * 1000 - 20 * 1000)); // 超過 5 分鐘（橘色示例）
  const tOrder3 = formatDateTime(new Date(now - 2 * 60 * 1000 - 15 * 1000)); // 正常等待中

  const menu = [
    { id: 'F001', category: '小食', name: '咖哩魚蛋（8粒）', price: 15, stock: 58, active: true },
    { id: 'F002', category: '小食', name: '魚肉燒賣（8粒）', price: 15, stock: 53, active: true },
    { id: 'F003', category: '小食', name: '碗仔翅', price: 20, stock: 34, active: true },
    { id: 'F004', category: '小食', name: '原味雞蛋仔', price: 22, stock: 29, active: true },
    { id: 'F005', category: '小食', name: '花生煉奶格仔餅', price: 24, stock: 25, active: true },
    { id: 'F006', category: '小食', name: '煎釀三寶（4件）', price: 18, stock: 40, active: true },
    { id: 'F007', category: '小食', name: '蒜蓉生菜魚肉', price: 22, stock: 4, active: true },
    { id: 'F008', category: '小食', name: '蜜糖烤雞翼（限量）', price: 25, stock: 0, active: true },
    { id: 'D001', category: '飲品', name: '招牌凍檸茶', price: 14, stock: 48, active: true },
    { id: 'D002', category: '飲品', name: '港式凍奶茶', price: 16, stock: 44, active: true },
    { id: 'D003', category: '飲品', name: '罐裝可樂', price: 10, stock: 60, active: true },
    { id: 'D004', category: '飲品', name: '支裝礦泉水', price: 8, stock: 80, active: true },
    { id: 'S001', category: '套餐', name: '魚蛋燒賣雙拼餐（配凍檸茶）', price: 36, stock: 25, active: true },
    { id: 'S002', category: '套餐', name: '雞蛋仔下午茶餐（配凍奶茶）', price: 34, stock: 20, active: true },
  ];

  const members = [
    { id: 'M001', name: '陳大文', phone: '91234567', balance: 156, updatedAt: tOrder1 },
    { id: 'M002', name: '林小美', phone: '98765432', balance: 62, updatedAt: tOrder2 },
    { id: 'M003', name: '張志明', phone: '62345678', balance: 15, updatedAt: tOpen },
    { id: 'M004', name: '黃嘉欣', phone: '51234567', balance: 220, updatedAt: tOpen },
    { id: 'M005', name: '李俊傑', phone: '93456789', balance: 50, updatedAt: tOpen },
  ];

  const order1Items = [
    { id: 'F001', name: '咖哩魚蛋（8粒）', price: 15, qty: 2, subtotal: 30 },
    { id: 'D001', name: '招牌凍檸茶', price: 14, qty: 1, subtotal: 14 },
  ];
  const order2Items = [
    { id: 'F004', name: '原味雞蛋仔', price: 22, qty: 1, subtotal: 22 },
    { id: 'D002', name: '港式凍奶茶', price: 16, qty: 1, subtotal: 16 },
  ];
  const order3Items = [
    { id: 'F002', name: '魚肉燒賣（8粒）', price: 15, qty: 2, subtotal: 30 },
    { id: 'F003', name: '碗仔翅', price: 20, qty: 1, subtotal: 20 },
    { id: 'D001', name: '招牌凍檸茶', price: 14, qty: 1, subtotal: 14 },
  ];

  const orders = [
    {
      pickupNo: '#001',
      orderTime: tOrder1,
      memberId: 'M001',
      memberName: '陳大文',
      items: order1Items,
      itemsJson: JSON.stringify(order1Items),
      itemsText: '咖哩魚蛋（8粒）x2, 招牌凍檸茶x1',
      total: 44,
      paymentMethod: '儲值扣款',
      status: '已出餐',
      completedTime: tOrder1Done,
    },
    {
      pickupNo: '#002',
      orderTime: tOrder2,
      memberId: 'M002',
      memberName: '林小美',
      items: order2Items,
      itemsJson: JSON.stringify(order2Items),
      itemsText: '原味雞蛋仔x1, 港式凍奶茶x1',
      total: 38,
      paymentMethod: '儲值扣款',
      status: '待出餐',
      completedTime: '',
    },
    {
      pickupNo: '#003',
      orderTime: tOrder3,
      memberId: 'GUEST',
      memberName: '訪客',
      items: order3Items,
      itemsJson: JSON.stringify(order3Items),
      itemsText: '魚肉燒賣（8粒）x2, 碗仔翅x1, 招牌凍檸茶x1',
      total: 64,
      paymentMethod: '訪客現金',
      status: '待出餐',
      completedTime: '',
    },
  ];

  const logs = [
    { id: 'L0001', time: tOpen, memberId: 'M001', memberName: '陳大文', type: '現金儲值', amount: 200, balanceAfter: 200, note: '開戶現場儲值' },
    { id: 'L0002', time: tOpen, memberId: 'M002', memberName: '林小美', type: '現金儲值', amount: 100, balanceAfter: 100, note: '開戶現場儲值' },
    { id: 'L0003', time: tOpen, memberId: 'M003', memberName: '張志明', type: '現金儲值', amount: 15, balanceAfter: 15, note: '開戶現場儲值' },
    { id: 'L0004', time: tOpen, memberId: 'M004', memberName: '黃嘉欣', type: '現金儲值', amount: 220, balanceAfter: 220, note: '開戶現場儲值' },
    { id: 'L0005', time: tOpen, memberId: 'M005', memberName: '李俊傑', type: '現金儲值', amount: 50, balanceAfter: 50, note: '開戶現場儲值' },
    { id: 'L0006', time: tOrder1, memberId: 'M001', memberName: '陳大文', type: '點餐扣款', amount: -44, balanceAfter: 156, note: '訂單 #001' },
    { id: 'L0007', time: tOrder2, memberId: 'M002', memberName: '林小美', type: '點餐扣款', amount: -38, balanceAfter: 62, note: '訂單 #002' },
  ];

  return { menu, members, orders, logs };
}

function loadDb() {
  try {
    const raw = localStorage.getItem(DEMO_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.menu) && Array.isArray(parsed.members)) {
        return parsed;
      }
    }
  } catch (err) {
    // 損毀時重新初始化
  }
  const seeded = createSeedDatabase();
  saveDb(seeded);
  return seeded;
}

function saveDb(db) {
  localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db));
}

export function resetDemoDb() {
  const seeded = createSeedDatabase();
  saveDb(seeded);
  return seeded;
}

function delay(ms = 180) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const demoStore = {
  async ping() {
    await delay(120);
    return {
      spreadsheetName: '本機演示模式（LocalStorage）',
      sheetUrl: '',
      serverTime: formatDateTime(new Date()),
    };
  },

  async getInitData() {
    await delay(150);
    const db = loadDb();
    const todayStr = getTodayDateStr();
    const todayOrders = db.orders.filter((o) => String(o.orderTime || '').startsWith(todayStr));
    const pendingOrders = todayOrders.filter((o) => o.status === '待出餐');
    const todayLogs = db.logs.filter((l) => String(l.time || '').startsWith(todayStr));
    return {
      menu: db.menu,
      members: db.members,
      pendingOrders,
      todayOrders,
      todayLogs,
      sheetUrl: '',
      serverTime: formatDateTime(new Date()),
    };
  },

  async getPendingOrders() {
    await delay(80);
    const db = loadDb();
    const todayStr = getTodayDateStr();
    const pendingOrders = db.orders.filter(
      (o) => o.status === '待出餐' && String(o.orderTime || '').startsWith(todayStr)
    );
    return {
      pendingOrders,
      serverTime: formatDateTime(new Date()),
    };
  },

  async createOrder(payload) {
    await delay(260);
    const db = loadDb();
    const paymentMethod = payload.paymentMethod === '訪客現金' ? '訪客現金' : '儲值扣款';
    const rawItems = Array.isArray(payload.items) ? payload.items : [];
    if (rawItems.length === 0) throw new Error('購物車為空，無法建立訂單');

    const qtyById = {};
    for (const it of rawItems) {
      const id = String(it.id || '').trim();
      const qty = Math.floor(Number(it.qty || 0));
      if (!id || qty <= 0) throw new Error('訂單明細包含無效品項');
      qtyById[id] = (qtyById[id] || 0) + qty;
    }

    const orderItems = [];
    let total = 0;
    for (const [id, reqQty] of Object.entries(qtyById)) {
      const menuItem = db.menu.find((m) => m.id === id);
      if (!menuItem) throw new Error(`找不到品項編號：${id}`);
      if (!menuItem.active) throw new Error(`品項「${menuItem.name}」目前已下架`);
      if (menuItem.stock < reqQty) {
        throw new Error(`「${menuItem.name}」庫存不足（剩餘 ${menuItem.stock} 份）`);
      }
      const subtotal = roundCurrency(menuItem.price * reqQty);
      total = roundCurrency(total + subtotal);
      orderItems.push({
        id: menuItem.id,
        name: menuItem.name,
        price: menuItem.price,
        qty: reqQty,
        subtotal,
      });
    }

    let member = null;
    if (paymentMethod === '儲值扣款') {
      member = db.members.find((m) => m.id === payload.memberId);
      if (!member) throw new Error('請先選擇付款會員');
      if (member.balance < total) {
        throw new Error(`會員「${member.name}」餘額不足（現有 HK$${member.balance}，需付 HK$${total}）`);
      }
    }

    const nowStr = formatDateTime(new Date());
    const todayStr = getTodayDateStr();
    let maxSeq = 0;
    for (const o of db.orders) {
      if (!String(o.orderTime || '').startsWith(todayStr)) continue;
      const m = String(o.pickupNo || '').match(/(\d+)$/);
      if (m) maxSeq = Math.max(maxSeq, parseInt(m[1], 10));
    }
    const pickupNo = `#${pad(maxSeq + 1, 3)}`;

    // 扣庫存
    for (const it of orderItems) {
      const target = db.menu.find((m) => m.id === it.id);
      if (target) target.stock -= it.qty;
    }

    // 扣會員餘額並記錄流水帳
    let newLog = null;
    if (paymentMethod === '儲值扣款' && member) {
      member.balance = roundCurrency(member.balance - total);
      member.updatedAt = nowStr;
      newLog = {
        id: `L${pad(db.logs.length + 1, 4)}`,
        time: nowStr,
        memberId: member.id,
        memberName: member.name,
        type: '點餐扣款',
        amount: -total,
        balanceAfter: member.balance,
        note: `訂單 ${pickupNo}`,
      };
      db.logs.push(newLog);
    }

    const itemsText = orderItems.map((it) => `${it.name}x${it.qty}`).join(', ');
    const order = {
      pickupNo,
      orderTime: nowStr,
      memberId: member ? member.id : 'GUEST',
      memberName: member ? member.name : '訪客',
      items: orderItems,
      itemsJson: JSON.stringify(orderItems),
      itemsText,
      total,
      paymentMethod,
      status: '待出餐',
      completedTime: '',
    };
    db.orders.push(order);
    saveDb(db);

    return {
      order,
      updatedMember: member ? { ...member } : null,
      newLog,
      menu: db.menu,
    };
  },

  async topupMember(payload) {
    await delay(200);
    const db = loadDb();
    const isNew = Boolean(payload.isNew);
    const amount = roundCurrency(payload.amount || 0);
    const note = String(payload.note || '').trim();
    const nowStr = formatDateTime(new Date());

    if (isNew) {
      const name = String(payload.name || '').trim();
      const phone = String(payload.phone || '').trim();
      let memberId = String(payload.memberId || '').trim().toUpperCase();
      if (!name) throw new Error('請輸入會員姓名');
      if (amount < 0) throw new Error('初始儲值金額不能為負數');

      let maxNum = 0;
      for (const m of db.members) {
        if (memberId && m.id.toUpperCase() === memberId) {
          throw new Error(`會員編號「${memberId}」已存在`);
        }
        if (phone && m.phone && m.phone === phone) {
          throw new Error(`電話號碼「${phone}」已註冊於會員 ${m.id}（${m.name}）`);
        }
        const match = m.id.match(/^M(\d+)$/i);
        if (match) maxNum = Math.max(maxNum, parseInt(match[1], 10));
      }
      if (!memberId) memberId = `M${pad(maxNum + 1, 3)}`;

      const member = { id: memberId, name, phone, balance: amount, updatedAt: nowStr };
      db.members.push(member);

      let newLog = null;
      if (amount > 0) {
        newLog = {
          id: `L${pad(db.logs.length + 1, 4)}`,
          time: nowStr,
          memberId,
          memberName: name,
          type: '現金儲值',
          amount,
          balanceAfter: amount,
          note: note || '新會員開戶現金儲值',
        };
        db.logs.push(newLog);
      }
      saveDb(db);
      return { isNew: true, member, newLog };
    }

    const member = db.members.find((m) => m.id === String(payload.memberId || '').trim());
    if (!member) throw new Error('找不到指定會員');
    if (amount <= 0) throw new Error('儲值金額必須大於 HK$0');

    member.balance = roundCurrency(member.balance + amount);
    member.updatedAt = nowStr;
    const newLog = {
      id: `L${pad(db.logs.length + 1, 4)}`,
      time: nowStr,
      memberId: member.id,
      memberName: member.name,
      type: '現金儲值',
      amount,
      balanceAfter: member.balance,
      note: note || '現場現金儲值',
    };
    db.logs.push(newLog);
    saveDb(db);
    return { isNew: false, member: { ...member }, newLog };
  },

  async completeOrder({ pickupNo, orderTime }) {
    await delay(150);
    const db = loadDb();
    const order = [...db.orders]
      .reverse()
      .find((o) => o.pickupNo === pickupNo && (!orderTime || o.orderTime === orderTime));
    if (!order) throw new Error(`找不到訂單：${pickupNo}`);
    if (order.status === '已作廢') throw new Error(`訂單 ${pickupNo} 已作廢`);
    if (order.status !== '已出餐') {
      order.status = '已出餐';
      order.completedTime = formatDateTime(new Date());
      saveDb(db);
    }
    return { order: { ...order } };
  },

  async voidOrder({ pickupNo, orderTime, reason }) {
    await delay(220);
    const db = loadDb();
    const order = [...db.orders]
      .reverse()
      .find((o) => o.pickupNo === pickupNo && (!orderTime || o.orderTime === orderTime));
    if (!order) throw new Error(`找不到訂單：${pickupNo}`);
    if (order.status === '已作廢') throw new Error(`訂單 ${pickupNo} 已作廢，請勿重複退款`);

    const nowStr = formatDateTime(new Date());
    order.status = '已作廢';

    // 加回庫存
    for (const it of order.items || []) {
      const m = db.menu.find((item) => item.id === it.id);
      if (m) m.stock += Math.floor(Number(it.qty || 0));
    }

    // 會員退款
    let updatedMember = null;
    let newLog = null;
    if (order.paymentMethod === '儲值扣款' && order.memberId && order.memberId !== 'GUEST') {
      const member = db.members.find((m) => m.id === order.memberId);
      if (member) {
        member.balance = roundCurrency(member.balance + order.total);
        member.updatedAt = nowStr;
        updatedMember = { ...member };
        newLog = {
          id: `L${pad(db.logs.length + 1, 4)}`,
          time: nowStr,
          memberId: member.id,
          memberName: member.name,
          type: '作廢退款',
          amount: order.total,
          balanceAfter: member.balance,
          note: `訂單 ${order.pickupNo} 作廢退款${reason ? `（${reason}）` : ''}`,
        };
        db.logs.push(newLog);
      }
    }

    saveDb(db);
    return {
      order: { ...order },
      updatedMember,
      newLog,
      menu: db.menu,
    };
  },

  async updateMenuItem(payload) {
    await delay(150);
    const db = loadDb();
    const item = db.menu.find((m) => m.id === payload.id);
    if (!item) throw new Error(`找不到品項：${payload.id}`);
    if (payload.category !== undefined) item.category = String(payload.category).trim();
    if (payload.name !== undefined) {
      const name = String(payload.name).trim();
      if (!name) throw new Error('品項名稱不可為空');
      item.name = name;
    }
    if (payload.price !== undefined) {
      const price = roundCurrency(payload.price);
      if (price < 0) throw new Error('單價不可為負數');
      item.price = price;
    }
    if (payload.stock !== undefined) {
      item.stock = Math.max(0, Math.floor(Number(payload.stock)));
    }
    if (payload.active !== undefined) {
      item.active = Boolean(payload.active);
    }
    saveDb(db);
    return { item: { ...item } };
  },

  async addMenuItem(payload) {
    await delay(150);
    const db = loadDb();
    const category = String(payload.category || '小食').trim();
    const name = String(payload.name || '').trim();
    const price = roundCurrency(payload.price || 0);
    const stock = Math.max(0, Math.floor(Number(payload.stock || 0)));
    const active = payload.active !== undefined ? Boolean(payload.active) : true;
    if (!name) throw new Error('請輸入品項名稱');
    if (price < 0) throw new Error('單價不可為負數');

    let id = String(payload.id || '').trim().toUpperCase();
    let maxNum = 0;
    for (const m of db.menu) {
      if (id && m.id.toUpperCase() === id) throw new Error(`品項編號「${id}」已存在`);
      const match = m.id.match(/^[A-Z]+(\d+)$/i);
      if (match) maxNum = Math.max(maxNum, parseInt(match[1], 10));
    }
    if (!id) {
      const prefix = category === '飲品' ? 'D' : category === '套餐' ? 'S' : 'F';
      id = `${prefix}${pad(maxNum + 1, 3)}`;
    }
    const item = { id, category, name, price, stock, active };
    db.menu.push(item);
    saveDb(db);
    return { item };
  },
};
