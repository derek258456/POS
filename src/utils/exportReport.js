import { formatDateTime, formatHKD, getTodayDateStr } from './format.js';

function escapeCsvCell(val) {
  const raw = val === null || val === undefined ? '' : String(val);
  // 防 Excel CSV 公式注入，並正確處理引號與逗號
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function escapeHtml(val) {
  return String(val === null || val === undefined ? '' : val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 匯出本日結算 CSV（含 UTF-8 BOM，Microsoft Excel 直接開啟繁體中文不亂碼）
 */
export function exportDailySettlementCsv({ stats, todayOrders, todayLogs, membersCount }) {
  const todayStr = getTodayDateStr();
  const generatedAt = formatDateTime(new Date());
  const rows = [];

  rows.push(['小食部本日結算報表']);
  rows.push(['結算日期', todayStr, '匯出時間', generatedAt]);
  rows.push([]);

  rows.push(['【一、本日財務對帳總表】']);
  rows.push(['項目', '金額 / 數量', '備註']);
  rows.push(['今日總營業額 (HK$)', stats.totalRevenue, `有效訂單 ${stats.validOrdersCount} 單（已作廢 ${stats.voidedCount} 單）`]);
  rows.push(['今日預估總成本 (HK$)', stats.totalCost, '依品項成本價計算']);
  rows.push(['今日預估淨毛利 (HK$)', stats.grossProfit, `預估毛利率 ${stats.grossMarginPct}%`]);
  rows.push(['會員儲值扣款總額 (HK$)', stats.memberDeductionTotal, '從會員帳戶扣除']);
  rows.push(['訪客現金總額 (HK$)', stats.guestCashTotal, '非會員現金點餐']);
  rows.push(['今日現場現金儲值總額 (HK$)', stats.cashTopupTotal, '會員現場儲值實收現金']);
  rows.push(['收銀箱現場應收現金總額 (HK$)', stats.cashOnHandTotal, '現金儲值 + 訪客現金']);
  rows.push(['全體會員尚餘未消費儲值總額 (HK$)', stats.totalRemainingMemberBalance, `共 ${membersCount} 位會員`]);
  rows.push(['今日訂單統計', stats.totalOrdersCount, `待出餐 ${stats.pendingCount} / 已出餐 ${stats.completedCount} / 已作廢 ${stats.voidedCount}`]);
  rows.push([]);

  rows.push(['【二、本日各品項銷量與預估毛利明細】']);
  rows.push(['排名', '品項名稱', '售出份數', '營業額 (HK$)', '預估成本 (HK$)', '預估毛利 (HK$)']);
  stats.leaderboard.forEach((item, idx) => {
    rows.push([idx + 1, item.name, item.qty, item.revenue, item.cost, item.profit]);
  });
  rows.push([]);

  rows.push(['【三、本日訂單明細】']);
  rows.push(['取餐編號', '累計單號', '下單時間', '會員編號', '會員姓名', '訂單明細', '備註', '總金額 (HK$)', '付款方式', '訂單狀態', '出餐時間']);
  todayOrders.forEach((o) => {
    rows.push([
      o.pickupNo,
      o.globalOrderNo || '',
      o.orderTime,
      o.memberId,
      o.memberName,
      o.itemsText,
      o.note || '',
      o.total,
      o.paymentMethod,
      o.status,
      o.completedTime || '',
    ]);
  });
  rows.push([]);

  rows.push(['【四、本日儲值與扣款流水帳】']);
  rows.push(['流水號', '時間', '會員編號', '會員姓名', '交易類型', '變動金額 (HK$)', '交易後餘額 (HK$)', '備註']);
  todayLogs.forEach((l) => {
    rows.push([l.id, l.time, l.memberId, l.memberName, l.type, l.amount, l.balanceAfter, l.note || '']);
  });

  const csvContent =
    '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `小食部本日結算_${todayStr}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * 一鍵開啟列印／存成 PDF 收市對帳單視窗
 */
export function printClosingReconciliationSlip({ stats, membersCount }) {
  const todayStr = getTodayDateStr();
  const printedAt = formatDateTime(new Date());

  const leaderboardRows =
    stats.leaderboard.length === 0
      ? `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:16px;">今日尚無成交品項</td></tr>`
      : stats.leaderboard
          .map(
            (item, idx) => `
          <tr>
            <td style="text-align:center;font-weight:700;">${idx + 1}</td>
            <td style="font-weight:700;">${escapeHtml(item.name)}</td>
            <td style="text-align:right;">${item.qty} 份</td>
            <td style="text-align:right;">${escapeHtml(formatHKD(item.revenue))}</td>
            <td style="text-align:right;color:#047857;font-weight:700;">${escapeHtml(formatHKD(item.profit))}</td>
          </tr>`
          )
          .join('');

  const html = `<!doctype html>
<html lang="zh-Hant-HK">
<head>
  <meta charset="UTF-8" />
  <title>小食部收市對帳結算單_${todayStr}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 24px;
      background: #f8fafc;
    }
    .sheet {
      max-width: 780px;
      margin: 0 auto;
      background: #fff;
      border: 1px solid #cbd5e1;
      border-radius: 16px;
      padding: 28px 32px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 3px solid #0f172a;
      padding-bottom: 12px;
      margin-bottom: 20px;
    }
    .header h1 { margin: 0; font-size: 24px; font-weight: 900; }
    .meta { text-align: right; font-size: 12px; color: #475569; line-height: 1.6; }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-bottom: 20px;
    }
    .kpi {
      border: 1.5px solid #e2e8f0;
      border-radius: 12px;
      padding: 12px 14px;
    }
    .kpi.highlight {
      border-color: #059669;
      background: #ecfdf5;
    }
    .kpi-label { font-size: 12px; color: #475569; font-weight: 700; }
    .kpi-val { font-size: 22px; font-weight: 900; margin-top: 4px; }
    .kpi-sub { font-size: 11px; color: #64748b; margin-top: 2px; }
    h2 {
      font-size: 15px;
      font-weight: 900;
      margin: 22px 0 8px;
      padding-left: 8px;
      border-left: 4px solid #f59e0b;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    th, td {
      border-bottom: 1px solid #e2e8f0;
      padding: 8px 10px;
      text-align: left;
    }
    th {
      background: #f1f5f9;
      font-weight: 800;
      color: #334155;
    }
    .cash-box {
      margin-top: 16px;
      padding: 14px 16px;
      border-radius: 12px;
      background: #fffbeb;
      border: 1.5px solid #fcd34d;
      font-size: 13px;
      line-height: 1.7;
    }
    .signatures {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 32px;
      margin-top: 32px;
      padding-top: 16px;
      border-top: 1px dashed #94a3b8;
      font-size: 13px;
    }
    .sig-line {
      margin-top: 32px;
      border-bottom: 1px solid #334155;
    }
    .no-print {
      max-width: 780px;
      margin: 0 auto 14px;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .btn {
      padding: 10px 18px;
      border-radius: 10px;
      border: none;
      font-weight: 800;
      font-size: 14px;
      cursor: pointer;
    }
    .btn-primary { background: #0f172a; color: #fbbf24; }
    .btn-ghost { background: #e2e8f0; color: #0f172a; }
    @media print {
      body { background: #fff; padding: 0; }
      .sheet { border: none; padding: 0; max-width: none; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="no-print">
    <button class="btn btn-ghost" onclick="window.close()">關閉視窗</button>
    <button class="btn btn-primary" onclick="window.print()">🖨 列印 / 另存 PDF</button>
  </div>
  <div class="sheet">
    <div class="header">
      <div>
        <h1>🍢 小食部收市對帳結算單</h1>
        <div style="font-size:12px;color:#64748b;margin-top:4px;">有效訂單 ${stats.validOrdersCount} 單（待出餐 ${stats.pendingCount} / 已出餐 ${stats.completedCount} / 已作廢 ${stats.voidedCount}）</div>
      </div>
      <div class="meta">
        <div><strong>結算日期：</strong>${escapeHtml(todayStr)}</div>
        <div><strong>列印時間：</strong>${escapeHtml(printedAt)}</div>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi">
        <div class="kpi-label">今日總營業額</div>
        <div class="kpi-val">${escapeHtml(formatHKD(stats.totalRevenue))}</div>
        <div class="kpi-sub">不含已作廢訂單</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">預估總成本 / 淨毛利</div>
        <div class="kpi-val" style="color:#047857;">${escapeHtml(formatHKD(stats.grossProfit))}</div>
        <div class="kpi-sub">總成本 ${escapeHtml(formatHKD(stats.totalCost))}・毛利率 ${stats.grossMarginPct}%</div>
      </div>
      <div class="kpi highlight">
        <div class="kpi-label">收銀箱現場應收現金</div>
        <div class="kpi-val" style="color:#065f46;">${escapeHtml(formatHKD(stats.cashOnHandTotal))}</div>
        <div class="kpi-sub">儲值 ${escapeHtml(formatHKD(stats.cashTopupTotal))} ＋ 訪客 ${escapeHtml(formatHKD(stats.guestCashTotal))}</div>
      </div>
    </div>

    <h2>帳務核對明細</h2>
    <table>
      <tbody>
        <tr><td>會員儲值扣款總額</td><td style="text-align:right;font-weight:700;">${escapeHtml(formatHKD(stats.memberDeductionTotal))}</td></tr>
        <tr><td>訪客現金點餐總額</td><td style="text-align:right;font-weight:700;">${escapeHtml(formatHKD(stats.guestCashTotal))}</td></tr>
        <tr><td>今日會員現場現金儲值總額</td><td style="text-align:right;font-weight:700;">${escapeHtml(formatHKD(stats.cashTopupTotal))}</td></tr>
        <tr><td>全體會員尚餘未消費儲值總額（共 ${membersCount} 位）</td><td style="text-align:right;font-weight:700;">${escapeHtml(formatHKD(stats.totalRemainingMemberBalance))}</td></tr>
      </tbody>
    </table>

    <div class="cash-box">
      <strong>💵 現金點算公式：</strong>
      現場收銀箱應有現金 ＝ 今日會員現金儲值（${escapeHtml(formatHKD(stats.cashTopupTotal))}）＋ 今日訪客現金（${escapeHtml(formatHKD(stats.guestCashTotal))}）＝
      <strong style="font-size:15px;color:#065f46;">${escapeHtml(formatHKD(stats.cashOnHandTotal))}</strong>
    </div>

    <h2>本日品項銷量與預估毛利</h2>
    <table>
      <thead>
        <tr>
          <th style="width:52px;text-align:center;">名次</th>
          <th>品項名稱</th>
          <th style="text-align:right;">售出份數</th>
          <th style="text-align:right;">營業額</th>
          <th style="text-align:right;">預估毛利</th>
        </tr>
      </thead>
      <tbody>
        ${leaderboardRows}
      </tbody>
    </table>

    <div class="signatures">
      <div>
        <strong>收銀員點算簽署：</strong>
        <div class="sig-line"></div>
      </div>
      <div>
        <strong>活動負責人核對簽署：</strong>
        <div class="sig-line"></div>
      </div>
    </div>
  </div>
  <script>
    window.addEventListener('load', function () {
      setTimeout(function () { window.print(); }, 250);
    });
  </script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=900,height=920');
  if (!win) {
    return false;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}
