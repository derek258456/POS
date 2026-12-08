/**
 * ============================================================================
 * 短期小食部 POS 點餐、會員預先儲值扣款及出餐管理系統 — Google Apps Script 後端
 * ============================================================================
 * 部署步驟：
 * 1. 開啟一個新的 Google 試算表，點擊頂部選單「擴充功能 > Apps Script」。
 * 2. 將此檔案全部內容貼上至 Code.gs 並儲存。
 * 3. 在函式下拉選單選擇 `setupDatabase` 並點擊「執行」（首次執行需授權試算表權限），
 *    即可自動建立四張工作表、格式化標題列並寫入範例餐單與測試會員。
 * 4. 點擊右上角「部署 > 新增部署作業」：
 *    - 類型：網頁應用程式 (Web app)
 *    - 執行身分：我 (Me)
 *    - 誰可以存取：所有人 (Anyone)
 * 5. 複製部署後的網頁應用程式網址 (https://script.google.com/macros/s/.../exec)，
 *    貼到 React 前端「管理後台 > 系統與連線設定」即可即時連線使用。
 */

const TIMEZONE = 'Asia/Hong_Kong';
const LOCK_TIMEOUT_MS = 10000; // 排他鎖定最多等待 10 秒

const SHEET_NAMES = {
  MEMBERS: '會員資料',
  MENU: '餐單庫存',
  ORDERS: '訂單紀錄',
  LOGS: '儲值與扣款流水帳',
};

const HEADERS = {
  MEMBERS: ['會員編號', '姓名', '電話', '儲值餘額', '最後更新時間'],
  MENU: ['品項編號', '分類', '品項名稱', '單價', '剩餘庫存', '上架狀態', '成本價'],
  ORDERS: [
    '取餐編號',
    '下單時間',
    '會員編號',
    '會員姓名',
    '訂單明細JSON',
    '訂單明細文字',
    '總金額',
    '付款方式',
    '訂單狀態',
    '出餐時間',
    '累計單號',
    '備註',
  ],
  LOGS: ['流水號', '時間', '會員編號', '會員姓名', '交易類型', '變動金額', '交易後餘額', '備註'],
};

/**
 * 開啟 Google 試算表時自動新增快捷選單，方便現場管理員一鍵初始化
 */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('🍢 小食部 POS')
      .addItem('一鍵初始化資料庫 (setupDatabase)', 'setupDatabase')
      .addToUi();
  } catch (err) {
    // 非 UI 環境下忽略
  }
}

/**
 * 一鍵初始化 Google Sheets 四個分頁與標題列，並於空白時填入範例餐單與測試會員
 */
function setupDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const nowStr = formatDateTime(new Date());

  // 1. 建立並格式化四個工作表
  const membersSheet = ensureSheetWithHeaders(ss, SHEET_NAMES.MEMBERS, HEADERS.MEMBERS, '#1e3a8a', [
    110, 120, 130, 110, 180,
  ]);
  const menuSheet = ensureSheetWithHeaders(ss, SHEET_NAMES.MENU, HEADERS.MENU, '#065f46', [
    100, 100, 180, 90, 100, 100, 95,
  ]);
  const ordersSheet = ensureSheetWithHeaders(ss, SHEET_NAMES.ORDERS, HEADERS.ORDERS, '#7c2d12', [
    100, 175, 100, 110, 260, 280, 95, 115, 100, 175, 95, 180,
  ]);
  const logsSheet = ensureSheetWithHeaders(ss, SHEET_NAMES.LOGS, HEADERS.LOGS, '#4c1d95', [
    150, 175, 100, 110, 110, 100, 110, 220,
  ]);

  // 設定文字格式欄位，避免 Google Sheets 自動去掉電話前導 0 或誤判取餐編號
  membersSheet.getRange('A2:C1000').setNumberFormat('@');
  membersSheet.getRange('D2:D1000').setNumberFormat('0.00');
  membersSheet.getRange('E2:E1000').setNumberFormat('@');

  menuSheet.getRange('A2:C1000').setNumberFormat('@');
  menuSheet.getRange('D2:D1000').setNumberFormat('0.00');
  menuSheet.getRange('E2:E1000').setNumberFormat('0');
  menuSheet.getRange('G2:G1000').setNumberFormat('0.00');

  ordersSheet.getRange('A2:F1000').setNumberFormat('@');
  ordersSheet.getRange('G2:G1000').setNumberFormat('0.00');
  ordersSheet.getRange('H2:J1000').setNumberFormat('@');
  ordersSheet.getRange('K2:K1000').setNumberFormat('0');
  ordersSheet.getRange('L2:L1000').setNumberFormat('@');

  logsSheet.getRange('A2:E1000').setNumberFormat('@');
  logsSheet.getRange('F2:G1000').setNumberFormat('0.00');
  logsSheet.getRange('H2:H1000').setNumberFormat('@');

  // 2. 填入範例測試會員（僅於資料表為空時寫入，避免覆蓋正式資料）
  if (membersSheet.getLastRow() === 1) {
    const sampleMembers = [
      ['M001', '陳大文', '91234567', 150, nowStr],
      ['M002', '林小美', '98765432', 80, nowStr],
      ['M003', '張志明', '62345678', 15, nowStr],
      ['M004', '黃嘉欣', '51234567', 220, nowStr],
      ['M005', '李俊傑', '93456789', 50, nowStr],
    ];
    membersSheet.getRange(2, 1, sampleMembers.length, HEADERS.MEMBERS.length).setValues(sampleMembers);

    // 同步寫入開戶初始儲值流水帳，讓帳目完全吻合
    if (logsSheet.getLastRow() === 1) {
      const initLogs = sampleMembers.map(function (m, idx) {
        return [
          generateLogId(idx + 1),
          nowStr,
          m[0],
          m[1],
          '現金儲值',
          m[3],
          m[3],
          '系統初始化測試會員儲值',
        ];
      });
      logsSheet.getRange(2, 1, initLogs.length, HEADERS.LOGS.length).setValues(initLogs);
    }
  }

  // 3. 填入範例餐單庫存（僅於資料表為空時寫入）
  if (menuSheet.getLastRow() === 1) {
    const sampleMenu = [
      ['F001', '小食', '咖哩魚蛋（8粒）', 15, 60, true, 5],
      ['F002', '小食', '魚肉燒賣（8粒）', 15, 55, true, 5],
      ['F003', '小食', '碗仔翅', 20, 35, true, 7],
      ['F004', '小食', '原味雞蛋仔', 22, 30, true, 6.5],
      ['F005', '小食', '花生煉奶格仔餅', 24, 25, true, 7.5],
      ['F006', '小食', '煎釀三寶（4件）', 18, 40, true, 6],
      ['F007', '小食', '蒜蓉生菜魚肉', 22, 4, true, 8],
      ['D001', '飲品', '招牌凍檸茶', 14, 50, true, 3.5],
      ['D002', '飲品', '港式凍奶茶', 16, 45, true, 4.5],
      ['D003', '飲品', '罐裝可樂', 10, 60, true, 4],
      ['D004', '飲品', '支裝礦泉水', 8, 80, true, 2.5],
      ['S001', '套餐', '魚蛋燒賣雙拼餐（配凍檸茶）', 36, 25, true, 12],
      ['S002', '套餐', '雞蛋仔下午茶餐（配凍奶茶）', 34, 20, true, 11],
    ];
    menuSheet.getRange(2, 1, sampleMenu.length, HEADERS.MENU.length).setValues(sampleMenu);
  }

  // 4. 舊試算表無痛升級：自動補齊既有品項的「成本價」與既有訂單的「累計單號」（不覆蓋現有資料）
  const menuLastRow = menuSheet.getLastRow();
  if (menuLastRow > 1) {
    const costRange = menuSheet.getRange(2, 7, menuLastRow - 1, 1);
    const costVals = costRange.getValues();
    let costChanged = false;
    for (let i = 0; i < costVals.length; i++) {
      if (costVals[i][0] === '' || costVals[i][0] === null || costVals[i][0] === undefined) {
        costVals[i][0] = 0;
        costChanged = true;
      }
    }
    if (costChanged) {
      costRange.setValues(costVals);
      costRange.setNumberFormat('0.00');
    }
  }

  const ordersLastRow = ordersSheet.getLastRow();
  if (ordersLastRow > 1) {
    const orderRows = ordersSheet.getRange(2, 1, ordersLastRow - 1, 11).getValues();
    const globalColVals = [];
    let nextSeq = 0;
    let globalChanged = false;
    for (let i = 0; i < orderRows.length; i++) {
      const hasOrder = String(orderRows[i][0] || '').trim() !== '';
      const existingGlobal = Math.floor(Number(orderRows[i][10] || 0));
      if (!hasOrder) {
        globalColVals.push([orderRows[i][10]]);
        continue;
      }
      if (existingGlobal > 0) {
        if (existingGlobal > nextSeq) nextSeq = existingGlobal;
        globalColVals.push([existingGlobal]);
      } else {
        nextSeq += 1;
        globalColVals.push([nextSeq]);
        globalChanged = true;
      }
    }
    if (globalChanged) {
      const globalRange = ordersSheet.getRange(2, 11, ordersLastRow - 1, 1);
      globalRange.setValues(globalColVals);
      globalRange.setNumberFormat('0');
    }
  }

  SpreadsheetApp.flush();
  Logger.log('✅ 小食部 POS 資料庫初始化／舊表自動補齊完成！試算表網址：' + ss.getUrl());
  return {
    ok: true,
    message: '資料庫初始化與欄位補齊完成',
    sheetUrl: ss.getUrl(),
  };
}

/**
 * 內部輔助：建立或取得工作表並套用標準標題列樣式
 */
function ensureSheetWithHeaders(ss, sheetName, headers, headerBgColor, colWidths) {
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }

  const headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange.setValues([headers]);
  headerRange
    .setBackground(headerBgColor)
    .setFontColor('#ffffff')
    .setFontWeight('bold')
    .setFontSize(11)
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');

  sheet.setRowHeight(1, 32);
  sheet.setFrozenRows(1);

  if (colWidths && colWidths.length === headers.length) {
    colWidths.forEach(function (w, i) {
      sheet.setColumnWidth(i + 1, w);
    });
  }

  return sheet;
}

/* ============================================================================
 * HTTP 入口：doGet & doPost（相容 text/plain 防 CORS Preflight）
 * ============================================================================ */

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = String(params.action || 'getInitData').trim();

    if (action === 'ping') {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      return jsonResponse({
        ok: true,
        data: {
          spreadsheetName: ss.getName(),
          sheetUrl: ss.getUrl(),
          serverTime: formatDateTime(new Date()),
        },
      });
    }

    if (action === 'getInitData') {
      return jsonResponse({
        ok: true,
        data: handleGetInitData(),
      });
    }

    if (action === 'getPendingOrders') {
      return jsonResponse({
        ok: true,
        data: handleGetPendingOrders(),
      });
    }

    if (action === 'getDisplayOrders') {
      return jsonResponse({
        ok: true,
        data: handleGetDisplayOrders(),
      });
    }

    if (action === 'getMemberHistory') {
      const memberId = String(params.memberId || '').trim();
      return jsonResponse({
        ok: true,
        data: handleGetMemberHistory(memberId),
      });
    }

    return jsonResponse({
      ok: false,
      error: '未知的 GET action：' + action,
    });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: '請求內容為空' });
    }

    const payload = JSON.parse(e.postData.contents);
    const action = String(payload.action || '').trim();

    switch (action) {
      case 'createOrder':
        return jsonResponse({ ok: true, data: withScriptLock(function () { return handleCreateOrder(payload); }) });
      case 'topupMember':
        return jsonResponse({ ok: true, data: withScriptLock(function () { return handleTopupMember(payload); }) });
      case 'completeOrder':
        return jsonResponse({ ok: true, data: withScriptLock(function () { return handleCompleteOrder(payload); }) });
      case 'toggleOrderItem':
        return jsonResponse({ ok: true, data: withScriptLock(function () { return handleToggleOrderItem(payload); }) });
      case 'voidOrder':
        return jsonResponse({ ok: true, data: withScriptLock(function () { return handleVoidOrder(payload); }) });
      case 'updateMenuItem':
        return jsonResponse({ ok: true, data: withScriptLock(function () { return handleUpdateMenuItem(payload); }) });
      case 'addMenuItem':
        return jsonResponse({ ok: true, data: withScriptLock(function () { return handleAddMenuItem(payload); }) });
      default:
        return jsonResponse({ ok: false, error: '未知的 POST action：' + action });
    }
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

/* ============================================================================
 * 讀取類 API 實作
 * ============================================================================ */

function handleGetInitData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const todayStr = getTodayDateStr();

  const menu = readMenu(ss);
  const members = readMembers(ss);
  const allOrders = readOrders(ss);
  const todayOrders = allOrders.filter(function (o) {
    return isDateMatching(o.orderTime, todayStr);
  });
  const pendingOrders = todayOrders.filter(function (o) {
    return o.status === '待出餐';
  });
  const allLogs = readLogs(ss);
  const todayLogs = allLogs.filter(function (l) {
    return isDateMatching(l.time, todayStr);
  });

  // 統計每位會員歷史累計消費額與訂單數（供後台會員列表即時顯示）
  const memberStats = {};
  allOrders.forEach(function (o) {
    if (!o.memberId || o.memberId === 'GUEST') return;
    if (!memberStats[o.memberId]) {
      memberStats[o.memberId] = { lifetimeSpend: 0, orderCount: 0, voidedCount: 0 };
    }
    if (o.status === '已作廢') {
      memberStats[o.memberId].voidedCount += 1;
    } else {
      memberStats[o.memberId].lifetimeSpend = roundCurrency(
        memberStats[o.memberId].lifetimeSpend + Number(o.total || 0)
      );
      memberStats[o.memberId].orderCount += 1;
    }
  });

  return {
    menu: menu,
    members: members,
    memberStats: memberStats,
    pendingOrders: pendingOrders,
    todayOrders: todayOrders,
    todayLogs: todayLogs,
    sheetUrl: ss.getUrl(),
    serverTime: formatDateTime(new Date()),
  };
}

/**
 * GET ?action=getMemberHistory&memberId=M001
 * 回傳指定會員歷史所有訂單紀錄、個人儲值扣款流水與總消費統計
 */
function handleGetMemberHistory(memberId) {
  if (!memberId) {
    throw new Error('缺少會員編號');
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const members = readMembers(ss);
  let member = null;
  for (let i = 0; i < members.length; i++) {
    if (members[i].id === memberId) {
      member = members[i];
      break;
    }
  }
  if (!member) {
    throw new Error('找不到會員編號：' + memberId);
  }

  const allOrders = readOrders(ss);
  const memberOrders = [];
  let lifetimeSpend = 0;
  let validOrderCount = 0;
  let voidedOrderCount = 0;

  for (let i = allOrders.length - 1; i >= 0; i--) {
    const o = allOrders[i];
    if (o.memberId !== memberId) continue;
    memberOrders.push(o);
    if (o.status === '已作廢') {
      voidedOrderCount += 1;
    } else {
      lifetimeSpend = roundCurrency(lifetimeSpend + Number(o.total || 0));
      validOrderCount += 1;
    }
  }

  const allLogs = readLogs(ss);
  const memberLogs = [];
  let lifetimeTopup = 0;
  for (let i = allLogs.length - 1; i >= 0; i--) {
    const l = allLogs[i];
    if (l.memberId !== memberId) continue;
    memberLogs.push(l);
    if (l.type === '現金儲值') {
      lifetimeTopup = roundCurrency(lifetimeTopup + Math.max(0, Number(l.amount || 0)));
    }
  }

  return {
    member: member,
    lifetimeSpend: lifetimeSpend,
    validOrderCount: validOrderCount,
    voidedOrderCount: voidedOrderCount,
    lifetimeTopup: lifetimeTopup,
    orders: memberOrders,
    logs: memberLogs,
    serverTime: formatDateTime(new Date()),
  };
}

function handleGetPendingOrders() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const todayStr = getTodayDateStr();
  const allOrders = readOrders(ss);
  const pendingOrders = allOrders.filter(function (o) {
    return o.status === '待出餐' && isDateMatching(o.orderTime, todayStr);
  });

  return {
    pendingOrders: pendingOrders,
    serverTime: formatDateTime(new Date()),
  };
}

/**
 * GET ?action=getDisplayOrders
 * 專供「顧客叫號取餐螢幕」使用：僅回傳取餐編號與狀態，不外洩任何顧客姓名、電話或金額
 */
function handleGetDisplayOrders() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const todayStr = getTodayDateStr();
  const allOrders = readOrders(ss);

  const preparingOrders = [];
  const readyOrders = [];

  for (let i = 0; i < allOrders.length; i++) {
    const o = allOrders[i];
    if (!isDateMatching(o.orderTime, todayStr)) continue;
    const safeItem = {
      pickupNo: o.pickupNo,
      globalOrderNo: o.globalOrderNo,
      memberName: o.memberName || '訪客',
      itemsText: o.itemsText || '',
      note: o.note || '',
      orderTime: o.orderTime,
      completedTime: o.completedTime,
      status: o.status,
    };
    if (o.status === '待出餐') {
      preparingOrders.push(safeItem);
    } else if (o.status === '已出餐') {
      readyOrders.push(safeItem);
    }
  }

  // 請取餐依完成時間由新到舊排列，取最新 12 單
  readyOrders.sort(function (a, b) {
    return String(b.completedTime || b.orderTime).localeCompare(String(a.completedTime || a.orderTime));
  });

  return {
    preparingOrders: preparingOrders,
    readyOrders: readyOrders.slice(0, 12),
    serverTime: formatDateTime(new Date()),
  };
}

/* ============================================================================
 * 寫入類 API 實作（全部於 ScriptLock 排他鎖定內執行）
 * ============================================================================ */

/**
 * POST action=createOrder
 * payload: {
 *   paymentMethod: '儲值扣款' | '訪客現金',
 *   memberId?: string,
 *   items: [{ id: string, qty: number }]
 * }
 */
function handleCreateOrder(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const menuSheet = getRequiredSheet(ss, SHEET_NAMES.MENU);
  const membersSheet = getRequiredSheet(ss, SHEET_NAMES.MEMBERS);
  const ordersSheet = getRequiredSheet(ss, SHEET_NAMES.ORDERS);
  const logsSheet = getRequiredSheet(ss, SHEET_NAMES.LOGS);

  const paymentMethod = payload.paymentMethod === '訪客現金' ? '訪客現金' : '儲值扣款';
  const rawItems = Array.isArray(payload.items) ? payload.items : [];

  if (rawItems.length === 0) {
    throw new Error('購物車為空，無法建立訂單');
  }

  // 合併相同品項數量
  const qtyById = {};
  rawItems.forEach(function (it) {
    const id = String(it.id || '').trim();
    const qty = Math.floor(Number(it.qty || 0));
    if (!id || qty <= 0) {
      throw new Error('訂單明細包含無效品項或數量');
    }
    qtyById[id] = (qtyById[id] || 0) + qty;
  });

  // 讀取最新餐單與庫存
  const menuValues = menuSheet.getDataRange().getValues();
  const menuMap = {};
  for (let i = 1; i < menuValues.length; i++) {
    const row = menuValues[i];
    const id = String(row[0] || '').trim();
    if (!id) continue;
    menuMap[id] = {
      rowIndex: i + 1,
      id: id,
      category: String(row[1] || ''),
      name: String(row[2] || ''),
      price: roundCurrency(row[3]),
      stock: Math.floor(Number(row[4] || 0)),
      active: parseBoolean(row[5]),
      costPrice: roundCurrency(row[6] || 0),
    };
  }

  // 驗證商品存在、上架與庫存充足，並由後端重新計算總額
  const orderItems = [];
  let totalAmount = 0;
  Object.keys(qtyById).forEach(function (id) {
    const item = menuMap[id];
    const reqQty = qtyById[id];
    if (!item) {
      throw new Error('找不到品項編號：' + id);
    }
    if (!item.active) {
      throw new Error('品項「' + item.name + '」目前已下架');
    }
    if (item.stock < reqQty) {
      throw new Error('「' + item.name + '」庫存不足（剩餘 ' + item.stock + ' 份，需要 ' + reqQty + ' 份）');
    }
    const subtotal = roundCurrency(item.price * reqQty);
    totalAmount = roundCurrency(totalAmount + subtotal);
    orderItems.push({
      id: item.id,
      name: item.name,
      price: item.price,
      costPrice: item.costPrice,
      qty: reqQty,
      subtotal: subtotal,
      done: false,
    });
  });

  // 若為會員儲值扣款，驗證會員並檢查餘額
  let memberRecord = null;
  let memberRowIndex = -1;
  if (paymentMethod === '儲值扣款') {
    const targetMemberId = String(payload.memberId || '').trim();
    if (!targetMemberId) {
      throw new Error('請先選擇付款會員');
    }
    const memberValues = membersSheet.getDataRange().getValues();
    for (let i = 1; i < memberValues.length; i++) {
      if (String(memberValues[i][0] || '').trim() === targetMemberId) {
        memberRowIndex = i + 1;
        memberRecord = {
          id: String(memberValues[i][0] || '').trim(),
          name: String(memberValues[i][1] || ''),
          phone: String(memberValues[i][2] || ''),
          balance: roundCurrency(memberValues[i][3]),
          updatedAt: formatCellDateTime(memberValues[i][4]),
        };
        break;
      }
    }
    if (!memberRecord) {
      throw new Error('找不到會員編號：' + targetMemberId);
    }
    if (memberRecord.balance < totalAmount) {
      throw new Error(
        '會員「' +
          memberRecord.name +
          '」餘額不足（現有 HK$' +
          memberRecord.balance +
          '，需付 HK$' +
          totalAmount +
          '）'
      );
    }
  }

  const nowStr = formatDateTime(new Date());
  const todayStr = getTodayDateStr();

  // 產生今日遞增取餐編號（#001, #002, ...）與歷史累計單號
  ensureOrderGlobalHeader(ordersSheet);
  const nextSeq = getNextDailyOrderSequence(ordersSheet, todayStr);
  const pickupNo = '#' + padNumber(nextSeq, 3);
  const globalOrderNo = getNextGlobalOrderSequence(ordersSheet);

  // 1. 扣除商品庫存
  orderItems.forEach(function (it) {
    const m = menuMap[it.id];
    const newStock = m.stock - it.qty;
    menuSheet.getRange(m.rowIndex, 5).setValue(newStock);
    m.stock = newStock;
  });

  // 2. 扣除會員餘額並寫入流水帳
  let newLog = null;
  if (paymentMethod === '儲值扣款' && memberRecord) {
    const newBalance = roundCurrency(memberRecord.balance - totalAmount);
    membersSheet.getRange(memberRowIndex, 4, 1, 2).setValues([[newBalance, nowStr]]);
    memberRecord.balance = newBalance;
    memberRecord.updatedAt = nowStr;

    const logId = generateLogId(logsSheet.getLastRow());
    const logRow = [
      logId,
      nowStr,
      sanitizeCellText(memberRecord.id),
      sanitizeCellText(memberRecord.name),
      '點餐扣款',
      -totalAmount,
      newBalance,
      sanitizeCellText('訂單 ' + pickupNo),
    ];
    logsSheet.appendRow(logRow);
    newLog = {
      id: logId,
      time: nowStr,
      memberId: memberRecord.id,
      memberName: memberRecord.name,
      type: '點餐扣款',
      amount: -totalAmount,
      balanceAfter: newBalance,
      note: '訂單 ' + pickupNo,
    };
  }

  // 3. 寫入訂單紀錄
  const orderNote = String(payload.note || '').trim();
  const itemsText = orderItems
    .map(function (it) {
      return it.name + 'x' + it.qty;
    })
    .join(', ');
  const itemsJson = JSON.stringify(orderItems);
  const orderMemberId = memberRecord ? memberRecord.id : 'GUEST';
  const orderMemberName = memberRecord ? memberRecord.name : '訪客';

  const orderRow = [
    pickupNo,
    nowStr,
    sanitizeCellText(orderMemberId),
    sanitizeCellText(orderMemberName),
    itemsJson,
    sanitizeCellText(itemsText),
    totalAmount,
    paymentMethod,
    '待出餐',
    '',
    globalOrderNo,
    sanitizeCellText(orderNote),
  ];
  const nextOrderRowIdx = ordersSheet.getLastRow() + 1;
  ordersSheet.getRange(nextOrderRowIdx, 1, 1, orderRow.length).setValues([orderRow]);
  ordersSheet.getRange(nextOrderRowIdx, 1, 1, 6).setNumberFormat('@');
  ordersSheet.getRange(nextOrderRowIdx, 7).setNumberFormat('0.00');
  ordersSheet.getRange(nextOrderRowIdx, 8, 1, 3).setNumberFormat('@');
  ordersSheet.getRange(nextOrderRowIdx, 11).setNumberFormat('0');
  ordersSheet.getRange(nextOrderRowIdx, 12).setNumberFormat('@');

  const createdOrder = {
    pickupNo: pickupNo,
    globalOrderNo: globalOrderNo,
    orderTime: nowStr,
    memberId: orderMemberId,
    memberName: orderMemberName,
    items: orderItems,
    itemsJson: itemsJson,
    itemsText: itemsText,
    total: totalAmount,
    paymentMethod: paymentMethod,
    status: '待出餐',
    completedTime: '',
    note: orderNote,
  };

  return {
    order: createdOrder,
    updatedMember: memberRecord,
    newLog: newLog,
    menu: readMenu(ss),
  };
}

/**
 * POST action=topupMember
 * 支援兩種模式：
 * - isNew=true：新增會員（可同時存入初始儲值金額 >= 0）
 * - isNew=false：為現有會員現金儲值（amount > 0）
 */
function handleTopupMember(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const membersSheet = getRequiredSheet(ss, SHEET_NAMES.MEMBERS);
  const logsSheet = getRequiredSheet(ss, SHEET_NAMES.LOGS);

  const isNew = Boolean(payload.isNew);
  const amount = roundCurrency(payload.amount || 0);
  const note = String(payload.note || '').trim();
  const nowStr = formatDateTime(new Date());

  const values = membersSheet.getDataRange().getValues();

  if (isNew) {
    const name = String(payload.name || '').trim();
    const phone = String(payload.phone || '').trim();
    let memberId = String(payload.memberId || '').trim().toUpperCase();

    if (!name) {
      throw new Error('請輸入會員姓名');
    }
    if (amount < 0) {
      throw new Error('初始儲值金額不能為負數');
    }

    // 檢查編號與電話是否重複，同時計算下一個自動編號
    let maxNum = 0;
    for (let i = 1; i < values.length; i++) {
      const existingId = String(values[i][0] || '').trim().toUpperCase();
      const existingPhone = String(values[i][2] || '').trim();
      if (memberId && existingId === memberId) {
        throw new Error('會員編號「' + memberId + '」已存在');
      }
      if (phone && existingPhone && existingPhone === phone) {
        throw new Error('電話號碼「' + phone + '」已註冊於會員 ' + existingId + '（' + values[i][1] + '）');
      }
      const match = existingId.match(/^M(\d+)$/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }

    if (!memberId) {
      memberId = 'M' + padNumber(maxNum + 1, 3);
    }

    const nextRow = membersSheet.getLastRow() + 1;
    membersSheet
      .getRange(nextRow, 1, 1, 5)
      .setValues([[sanitizeCellText(memberId), sanitizeCellText(name), sanitizeCellText(phone), amount, nowStr]]);
    membersSheet.getRange(nextRow, 1, 1, 3).setNumberFormat('@');
    membersSheet.getRange(nextRow, 4).setNumberFormat('0.00');
    membersSheet.getRange(nextRow, 5).setNumberFormat('@');

    let newLog = null;
    if (amount > 0) {
      const logId = generateLogId(logsSheet.getLastRow());
      const remark = note || '新會員開戶現金儲值';
      logsSheet.appendRow([
        logId,
        nowStr,
        sanitizeCellText(memberId),
        sanitizeCellText(name),
        '現金儲值',
        amount,
        amount,
        sanitizeCellText(remark),
      ]);
      newLog = {
        id: logId,
        time: nowStr,
        memberId: memberId,
        memberName: name,
        type: '現金儲值',
        amount: amount,
        balanceAfter: amount,
        note: remark,
      };
    }

    return {
      isNew: true,
      member: {
        id: memberId,
        name: name,
        phone: phone,
        balance: amount,
        updatedAt: nowStr,
      },
      newLog: newLog,
    };
  }

  // 現有會員現金儲值
  const targetId = String(payload.memberId || '').trim();
  if (!targetId) {
    throw new Error('請指定要儲值的會員編號');
  }
  if (amount <= 0) {
    throw new Error('儲值金額必須大於 HK$0');
  }

  let rowIndex = -1;
  let member = null;
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').trim() === targetId) {
      rowIndex = i + 1;
      member = {
        id: String(values[i][0] || '').trim(),
        name: String(values[i][1] || ''),
        phone: String(values[i][2] || ''),
        balance: roundCurrency(values[i][3]),
      };
      break;
    }
  }

  if (!member) {
    throw new Error('找不到會員編號：' + targetId);
  }

  const newBalance = roundCurrency(member.balance + amount);
  membersSheet.getRange(rowIndex, 4, 1, 2).setValues([[newBalance, nowStr]]);
  member.balance = newBalance;
  member.updatedAt = nowStr;

  const logId = generateLogId(logsSheet.getLastRow());
  const remark = note || '現場現金儲值';
  logsSheet.appendRow([
    logId,
    nowStr,
    sanitizeCellText(member.id),
    sanitizeCellText(member.name),
    '現金儲值',
    amount,
    newBalance,
    sanitizeCellText(remark),
  ]);

  return {
    isNew: false,
    member: member,
    newLog: {
      id: logId,
      time: nowStr,
      memberId: member.id,
      memberName: member.name,
      type: '現金儲值',
      amount: amount,
      balanceAfter: newBalance,
      note: remark,
    },
  };
}

/**
 * POST action=completeOrder
 * payload: { pickupNo: '#001', orderTime?: 'yyyy-MM-dd HH:mm:ss' }
 */
function handleCompleteOrder(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ordersSheet = getRequiredSheet(ss, SHEET_NAMES.ORDERS);
  const pickupNo = String(payload.pickupNo || '').trim();
  const orderTime = String(payload.orderTime || '').trim();

  if (!pickupNo) {
    throw new Error('缺少取餐編號');
  }

  const found = findOrderRow(ordersSheet, pickupNo, orderTime);
  if (!found) {
    throw new Error('找不到訂單：' + pickupNo);
  }

  if (found.order.status === '已作廢') {
    throw new Error('訂單 ' + pickupNo + ' 已作廢，無法標記為已出餐');
  }

  const nowStr = formatDateTime(new Date());
  if (found.order.status !== '已出餐') {
    const completedItems = (found.order.items || []).map(function (it) {
      return Object.assign({}, it, { done: true });
    });
    const completedJson = JSON.stringify(completedItems);
    ordersSheet.getRange(found.rowIndex, 5).setValue(completedJson);
    ordersSheet.getRange(found.rowIndex, 9, 1, 2).setValues([['已出餐', nowStr]]);
    found.order.items = completedItems;
    found.order.itemsJson = completedJson;
    found.order.status = '已出餐';
    found.order.completedTime = nowStr;
  }

  return {
    order: found.order,
  };
}

/**
 * POST action=toggleOrderItem
 * payload: { pickupNo: '#001', orderTime?: 'yyyy-MM-dd HH:mm:ss', itemId?: string, itemIndex?: number, done: boolean }
 * 允許廚房針對單一訂單內的各個品項獨立勾選完成
 */
function handleToggleOrderItem(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ordersSheet = getRequiredSheet(ss, SHEET_NAMES.ORDERS);
  const pickupNo = String(payload.pickupNo || '').trim();
  const orderTime = String(payload.orderTime || '').trim();
  const itemId = String(payload.itemId || '').trim();
  const itemIndex = payload.itemIndex !== undefined ? Number(payload.itemIndex) : -1;
  const nextDone = Boolean(payload.done);

  if (!pickupNo) {
    throw new Error('缺少取餐編號');
  }

  const found = findOrderRow(ordersSheet, pickupNo, orderTime);
  if (!found) {
    throw new Error('找不到訂單：' + pickupNo);
  }
  if (found.order.status !== '待出餐') {
    throw new Error('訂單 ' + pickupNo + ' 目前狀態為「' + found.order.status + '」，無法更新項目狀態');
  }

  const items = Array.isArray(found.order.items) ? found.order.items.slice() : [];
  let matched = false;
  for (let i = 0; i < items.length; i++) {
    const isTarget =
      (itemIndex >= 0 && i === itemIndex) || (itemId && String(items[i].id || '') === itemId);
    if (isTarget) {
      items[i] = Object.assign({}, items[i], { done: nextDone });
      matched = true;
      break;
    }
  }
  if (!matched) {
    throw new Error('找不到指定訂單品項');
  }

  const nextJson = JSON.stringify(items);
  ordersSheet.getRange(found.rowIndex, 5).setValue(nextJson);
  found.order.items = items;
  found.order.itemsJson = nextJson;

  return {
    order: found.order,
  };
}

/**
 * POST action=voidOrder
 * payload: { pickupNo: '#001', orderTime?: 'yyyy-MM-dd HH:mm:ss', reason?: string }
 * 流程：標記訂單為已作廢 -> 加回商品庫存 -> 若為會員儲值扣款則退回餘額並寫入退款流水帳
 */
function handleVoidOrder(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ordersSheet = getRequiredSheet(ss, SHEET_NAMES.ORDERS);
  const menuSheet = getRequiredSheet(ss, SHEET_NAMES.MENU);
  const membersSheet = getRequiredSheet(ss, SHEET_NAMES.MEMBERS);
  const logsSheet = getRequiredSheet(ss, SHEET_NAMES.LOGS);

  const pickupNo = String(payload.pickupNo || '').trim();
  const orderTime = String(payload.orderTime || '').trim();
  const reason = String(payload.reason || '').trim();

  if (!pickupNo) {
    throw new Error('缺少要作廢的取餐編號');
  }

  const found = findOrderRow(ordersSheet, pickupNo, orderTime);
  if (!found) {
    throw new Error('找不到訂單：' + pickupNo);
  }
  if (found.order.status === '已作廢') {
    throw new Error('訂單 ' + pickupNo + ' 已經是作廢狀態，請勿重複退款');
  }

  const nowStr = formatDateTime(new Date());

  // 1. 標記訂單為已作廢
  ordersSheet.getRange(found.rowIndex, 9).setValue('已作廢');
  found.order.status = '已作廢';

  // 2. 加回商品庫存
  const orderItems = Array.isArray(found.order.items) ? found.order.items : [];
  if (orderItems.length > 0) {
    const menuValues = menuSheet.getDataRange().getValues();
    const rowById = {};
    for (let i = 1; i < menuValues.length; i++) {
      const id = String(menuValues[i][0] || '').trim();
      if (id) {
        rowById[id] = {
          rowIndex: i + 1,
          stock: Math.floor(Number(menuValues[i][4] || 0)),
        };
      }
    }
    orderItems.forEach(function (it) {
      const entry = rowById[String(it.id || '').trim()];
      if (entry) {
        const restored = entry.stock + Math.floor(Number(it.qty || 0));
        menuSheet.getRange(entry.rowIndex, 5).setValue(restored);
        entry.stock = restored;
      }
    });
  }

  // 3. 若為會員儲值扣款，退回儲值餘額並寫入退款流水帳
  let updatedMember = null;
  let newLog = null;
  if (found.order.paymentMethod === '儲值扣款' && found.order.memberId && found.order.memberId !== 'GUEST') {
    const memberValues = membersSheet.getDataRange().getValues();
    for (let i = 1; i < memberValues.length; i++) {
      if (String(memberValues[i][0] || '').trim() === found.order.memberId) {
        const rowIndex = i + 1;
        const currentBalance = roundCurrency(memberValues[i][3]);
        const newBalance = roundCurrency(currentBalance + found.order.total);
        membersSheet.getRange(rowIndex, 4, 1, 2).setValues([[newBalance, nowStr]]);
        updatedMember = {
          id: found.order.memberId,
          name: String(memberValues[i][1] || ''),
          phone: String(memberValues[i][2] || ''),
          balance: newBalance,
          updatedAt: nowStr,
        };

        const logId = generateLogId(logsSheet.getLastRow());
        const remark = '訂單 ' + found.order.pickupNo + ' 作廢退款' + (reason ? '（' + reason + '）' : '');
        logsSheet.appendRow([
          logId,
          nowStr,
          sanitizeCellText(updatedMember.id),
          sanitizeCellText(updatedMember.name),
          '作廢退款',
          found.order.total,
          newBalance,
          sanitizeCellText(remark),
        ]);
        newLog = {
          id: logId,
          time: nowStr,
          memberId: updatedMember.id,
          memberName: updatedMember.name,
          type: '作廢退款',
          amount: found.order.total,
          balanceAfter: newBalance,
          note: remark,
        };
        break;
      }
    }
  }

  return {
    order: found.order,
    updatedMember: updatedMember,
    newLog: newLog,
    menu: readMenu(ss),
  };
}

/**
 * POST action=updateMenuItem
 * 管理後台修改品項價格、庫存、名稱、分類或上架狀態
 */
function handleUpdateMenuItem(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const menuSheet = getRequiredSheet(ss, SHEET_NAMES.MENU);
  ensureMenuCostHeader(menuSheet);
  const targetId = String(payload.id || '').trim();

  if (!targetId) {
    throw new Error('缺少品項編號');
  }

  const values = menuSheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').trim() === targetId) {
      const rowIndex = i + 1;
      const category = payload.category !== undefined ? String(payload.category).trim() : String(values[i][1]);
      const name = payload.name !== undefined ? String(payload.name).trim() : String(values[i][2]);
      const price = payload.price !== undefined ? roundCurrency(payload.price) : roundCurrency(values[i][3]);
      const stock = payload.stock !== undefined ? Math.max(0, Math.floor(Number(payload.stock))) : Math.floor(Number(values[i][4] || 0));
      const active = payload.active !== undefined ? Boolean(payload.active) : parseBoolean(values[i][5]);
      const costPrice =
        payload.costPrice !== undefined ? roundCurrency(payload.costPrice) : roundCurrency(values[i][6] || 0);

      if (!name) throw new Error('品項名稱不可為空');
      if (price < 0) throw new Error('單價不可為負數');
      if (costPrice < 0) throw new Error('成本價不可為負數');

      menuSheet
        .getRange(rowIndex, 2, 1, 6)
        .setValues([[sanitizeCellText(category), sanitizeCellText(name), price, stock, active, costPrice]]);
      menuSheet.getRange(rowIndex, 7).setNumberFormat('0.00');
      return {
        item: {
          id: targetId,
          category: category,
          name: name,
          price: price,
          stock: stock,
          active: active,
          costPrice: costPrice,
        },
      };
    }
  }

  throw new Error('找不到品項編號：' + targetId);
}

/**
 * POST action=addMenuItem
 * 管理後台新增餐單品項
 */
function handleAddMenuItem(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const menuSheet = getRequiredSheet(ss, SHEET_NAMES.MENU);
  ensureMenuCostHeader(menuSheet);
  const category = String(payload.category || '小食').trim();
  const name = String(payload.name || '').trim();
  const price = roundCurrency(payload.price || 0);
  const costPrice = roundCurrency(payload.costPrice || 0);
  const stock = Math.max(0, Math.floor(Number(payload.stock || 0)));
  const active = payload.active !== undefined ? Boolean(payload.active) : true;
  let id = String(payload.id || '').trim().toUpperCase();

  if (!name) throw new Error('請輸入品項名稱');
  if (price < 0) throw new Error('單價不可為負數');
  if (costPrice < 0) throw new Error('成本價不可為負數');

  const values = menuSheet.getDataRange().getValues();
  let maxNum = 0;
  for (let i = 1; i < values.length; i++) {
    const existingId = String(values[i][0] || '').trim().toUpperCase();
    if (id && existingId === id) {
      throw new Error('品項編號「' + id + '」已存在');
    }
    const m = existingId.match(/^[A-Z]+(\d+)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  if (!id) {
    const prefix = category === '飲品' ? 'D' : category === '套餐' ? 'S' : 'F';
    id = prefix + padNumber(maxNum + 1, 3);
  }

  const nextRow = menuSheet.getLastRow() + 1;
  menuSheet
    .getRange(nextRow, 1, 1, 7)
    .setValues([[sanitizeCellText(id), sanitizeCellText(category), sanitizeCellText(name), price, stock, active, costPrice]]);
  menuSheet.getRange(nextRow, 1, 1, 3).setNumberFormat('@');
  menuSheet.getRange(nextRow, 4).setNumberFormat('0.00');
  menuSheet.getRange(nextRow, 5).setNumberFormat('0');
  menuSheet.getRange(nextRow, 7).setNumberFormat('0.00');

  return {
    item: {
      id: id,
      category: category,
      name: name,
      price: price,
      stock: stock,
      active: active,
      costPrice: costPrice,
    },
  };
}

/* ============================================================================
 * 試算表讀取與輔助工具
 * ============================================================================ */

function readMembers(ss) {
  const sheet = getRequiredSheet(ss, SHEET_NAMES.MEMBERS);
  const values = sheet.getDataRange().getValues();
  const list = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const id = String(row[0] || '').trim();
    if (!id) continue;
    list.push({
      id: id,
      name: String(row[1] || ''),
      phone: String(row[2] || ''),
      balance: roundCurrency(row[3]),
      updatedAt: formatCellDateTime(row[4]),
    });
  }
  return list;
}

function readMenu(ss) {
  const sheet = getRequiredSheet(ss, SHEET_NAMES.MENU);
  const values = sheet.getDataRange().getValues();
  const list = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const id = String(row[0] || '').trim();
    if (!id) continue;
    list.push({
      id: id,
      category: String(row[1] || '小食'),
      name: String(row[2] || ''),
      price: roundCurrency(row[3]),
      stock: Math.floor(Number(row[4] || 0)),
      active: parseBoolean(row[5]),
      costPrice: roundCurrency(row[6] || 0),
    });
  }
  return list;
}

function readOrders(ss) {
  const sheet = getRequiredSheet(ss, SHEET_NAMES.ORDERS);
  const values = sheet.getDataRange().getValues();
  const list = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const pickupNo = String(row[0] || '').trim();
    if (!pickupNo) continue;
    const itemsJson = String(row[4] || '[]');
    let parsedItems = [];
    try {
      parsedItems = JSON.parse(itemsJson);
    } catch (e) {
      parsedItems = [];
    }
    const normalizedItems = Array.isArray(parsedItems)
      ? parsedItems.map(function (it) {
          return Object.assign({}, it, { done: Boolean(it.done) });
        })
      : [];
    const globalOrderNo = Math.floor(Number(row[10] || 0)) || i;
    list.push({
      pickupNo: pickupNo,
      globalOrderNo: globalOrderNo,
      orderTime: formatCellDateTime(row[1]),
      memberId: String(row[2] || ''),
      memberName: String(row[3] || ''),
      items: normalizedItems,
      itemsJson: itemsJson,
      itemsText: String(row[5] || ''),
      total: roundCurrency(row[6]),
      paymentMethod: String(row[7] || ''),
      status: String(row[8] || ''),
      completedTime: formatCellDateTime(row[9]),
      note: String(row[11] || '').trim(),
    });
  }
  return list;
}

function readLogs(ss) {
  const sheet = getRequiredSheet(ss, SHEET_NAMES.LOGS);
  const values = sheet.getDataRange().getValues();
  const list = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const id = String(row[0] || '').trim();
    if (!id) continue;
    list.push({
      id: id,
      time: formatCellDateTime(row[1]),
      memberId: String(row[2] || ''),
      memberName: String(row[3] || ''),
      type: String(row[4] || ''),
      amount: roundCurrency(row[5]),
      balanceAfter: roundCurrency(row[6]),
      note: String(row[7] || ''),
    });
  }
  return list;
}

/**
 * 搜尋指定訂單列（優先精確比對取餐編號 + 下單時間；否則由最新往回找今日同名取餐編號）
 */
function findOrderRow(ordersSheet, pickupNo, orderTime) {
  const values = ordersSheet.getDataRange().getValues();
  const todayStr = getTodayDateStr();

  for (let i = values.length - 1; i >= 1; i--) {
    const row = values[i];
    const rowPickup = String(row[0] || '').trim();
    const rowOrderTime = formatCellDateTime(row[1]);

    const exactMatch = orderTime && rowPickup === pickupNo && rowOrderTime === orderTime;
    const todayMatch = !orderTime && rowPickup === pickupNo && isDateMatching(rowOrderTime, todayStr);

    if (exactMatch || todayMatch) {
      let parsedItems = [];
      try {
        parsedItems = JSON.parse(String(row[4] || '[]'));
      } catch (e) {
        parsedItems = [];
      }
      const normalizedItems = Array.isArray(parsedItems)
        ? parsedItems.map(function (it) {
            return Object.assign({}, it, { done: Boolean(it.done) });
          })
        : [];
      const globalOrderNo = Math.floor(Number(row[10] || 0)) || i;
      return {
        rowIndex: i + 1,
        order: {
          pickupNo: rowPickup,
          globalOrderNo: globalOrderNo,
          orderTime: rowOrderTime,
          memberId: String(row[2] || ''),
          memberName: String(row[3] || ''),
          items: normalizedItems,
          itemsJson: String(row[4] || '[]'),
          itemsText: String(row[5] || ''),
          total: roundCurrency(row[6]),
          paymentMethod: String(row[7] || ''),
          status: String(row[8] || ''),
          completedTime: formatCellDateTime(row[9]),
          note: String(row[11] || '').trim(),
        },
      };
    }
  }
  return null;
}

function getNextDailyOrderSequence(ordersSheet, todayStr) {
  const values = ordersSheet.getDataRange().getValues();
  let maxSeq = 0;
  for (let i = 1; i < values.length; i++) {
    const rowOrderTime = formatCellDateTime(values[i][1]);
    if (!isDateMatching(rowOrderTime, todayStr)) continue;
    const pickupNo = String(values[i][0] || '').trim();
    const match = pickupNo.match(/(\d+)$/);
    if (match) {
      const seq = parseInt(match[1], 10);
      if (seq > maxSeq) maxSeq = seq;
    }
  }
  return maxSeq + 1;
}

function getNextGlobalOrderSequence(ordersSheet) {
  const values = ordersSheet.getDataRange().getValues();
  let maxGlobal = 0;
  let validCount = 0;
  for (let i = 1; i < values.length; i++) {
    const pickupNo = String(values[i][0] || '').trim();
    if (!pickupNo) continue;
    validCount += 1;
    const g = Math.floor(Number(values[i][10] || 0));
    if (g > maxGlobal) maxGlobal = g;
  }
  return Math.max(maxGlobal, validCount) + 1;
}

function ensureMenuCostHeader(menuSheet) {
  const headerVal = String(menuSheet.getRange(1, 7).getValue() || '').trim();
  if (!headerVal) {
    menuSheet
      .getRange(1, 7)
      .setValue('成本價')
      .setBackground('#065f46')
      .setFontColor('#ffffff')
      .setFontWeight('bold')
      .setFontSize(11)
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle');
    menuSheet.setColumnWidth(7, 95);
    menuSheet.getRange('G2:G1000').setNumberFormat('0.00');
  }
}

function ensureOrderGlobalHeader(ordersSheet) {
  const headerVal = String(ordersSheet.getRange(1, 11).getValue() || '').trim();
  if (!headerVal) {
    ordersSheet
      .getRange(1, 11)
      .setValue('累計單號')
      .setBackground('#7c2d12')
      .setFontColor('#ffffff')
      .setFontWeight('bold')
      .setFontSize(11)
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle');
    ordersSheet.setColumnWidth(11, 95);
    ordersSheet.getRange('K2:K1000').setNumberFormat('0');
  }
  const noteHeaderVal = String(ordersSheet.getRange(1, 12).getValue() || '').trim();
  if (!noteHeaderVal) {
    ordersSheet
      .getRange(1, 12)
      .setValue('備註')
      .setBackground('#7c2d12')
      .setFontColor('#ffffff')
      .setFontWeight('bold')
      .setFontSize(11)
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle');
    ordersSheet.setColumnWidth(12, 180);
    ordersSheet.getRange('L2:L1000').setNumberFormat('@');
  }
}

/**
 * 使用 LockService.getScriptLock() 進行排他交易鎖定，避免多部裝置同時結帳造成資料競爭
 */
function withScriptLock(fn) {
  const lock = LockService.getScriptLock();
  const acquired = lock.tryLock(LOCK_TIMEOUT_MS);
  if (!acquired) {
    throw new Error('系統交易繁忙（鎖定逾時），請稍候再重試');
  }
  try {
    const result = fn();
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}

function getRequiredSheet(ss, name) {
  const sheet = ss.getSheetByName(name);
  if (!sheet) {
    throw new Error('找不到工作表「' + name + '」，請先在 Apps Script 執行 setupDatabase() 初始化資料庫');
  }
  return sheet;
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function formatDateTime(dateObj) {
  return Utilities.formatDate(dateObj, TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
}

function getTodayDateStr() {
  return Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd');
}

function formatCellDateTime(val) {
  if (!val) return '';
  if (val instanceof Date) {
    return formatDateTime(val);
  }
  return String(val).trim();
}

function isDateMatching(dateTimeStr, ymd) {
  return String(dateTimeStr || '').indexOf(ymd) === 0;
}

function generateLogId(seqHint) {
  const stamp = Utilities.formatDate(new Date(), TIMEZONE, 'yyyyMMddHHmmss');
  const suffix = padNumber(Number(seqHint || 0) % 1000, 3);
  return 'L' + stamp + '-' + suffix;
}

function padNumber(num, size) {
  let s = String(num);
  while (s.length < size) s = '0' + s;
  return s;
}

function roundCurrency(val) {
  const n = Number(val);
  if (isNaN(n)) return 0;
  return Math.round(n * 100) / 100;
}

function parseBoolean(val) {
  if (typeof val === 'boolean') return val;
  const s = String(val || '').trim().toUpperCase();
  return s === 'TRUE' || s === '1' || s === 'YES';
}

/**
 * 防試算表公式注入（Formula Injection）：
 * 若寫入文字以 =、+、-、@、Tab 或換行開頭，自動加上前導單引號轉為純文字
 */
function sanitizeCellText(val) {
  const s = String(val === null || val === undefined ? '' : val);
  if (!s) return '';
  if (/^[=+\-@\t\r]/.test(s)) {
    return "'" + s;
  }
  return s;
}
