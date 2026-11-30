/**
 * YouTube Premium 夾數簿 — Google Sheet 後台 API
 *
 * 用法：
 * 1. 開一個新 Google Sheet → 擴充功能 → Apps Script → 將呢個檔案全部貼入去
 * 2. 上面揀 setup → 撳「執行」→ 授權（只會第一次問）
 *    會自動開 4 個分頁、入好現有紀錄，同埋喺「設定」分頁產生後台密碼 adminKey
 * 3. 部署 → 新增部署 → 類型揀「網頁應用程式」
 *    執行身分：我；誰可以存取：所有人 → 部署 → 複製網址（/exec 結尾）
 */

const TABS = {
  members:  { name: '成員', head: ['id', '名稱', '加入月份', '退出月份', '付款人'] },
  payments: { name: '付款', head: ['id', '成員id', '日期', '金額', '方式', '備註', '狀態'] },
  prices:   { name: '月費', head: ['由月份', '月費'] },
  settings: { name: '設定', head: ['key', 'value'] },
};

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const seed = {
    members: [
      ['edmond', 'Edmond', '2025-12', '', 'TRUE'],
      ['kkl', 'kkl', '2025-12', '', ''],
      ['man', '文少恩', '2025-12', '', ''],
      ['wjq', 'WJQ', '2025-12', '', ''],
      ['kathy', 'Kathy', '2026-03', '', ''],
      ['zihuen', '紫圈', '2026-05', '', ''],
    ],
    payments: [
      ['p01', 'wjq', '2025-12-01', '20', 'Alipay', '', '已確認'],
      ['p02', 'wjq', '2026-01-01', '20', 'Alipay', '', '已確認'],
      ['p03', 'wjq', '2026-02-01', '20', 'Alipay', '', '已確認'],
      ['p04', 'wjq', '2026-03-01', '20', 'Alipay', '', '已確認'],
      ['p05', 'wjq', '2026-04-01', '20', 'Alipay', '', '已確認'],
      ['p06', 'wjq', '2026-05-01', '20', 'Alipay', '', '已確認'],
      ['p07', 'wjq', '2026-06-01', '20', 'Alipay', '', '已確認'],
      ['p08', 'wjq', '2026-07-01', '20', 'Alipay', '', '已確認'],
      ['p09', 'wjq', '2026-08-01', '20', 'Alipay', '', '已確認'],
      ['p10', 'wjq', '2026-09-01', '20', 'Alipay', '', '已確認'],
      ['p11', 'wjq', '2026-10-01', '20', 'Alipay', '', '已確認'],
      ['p12', 'man', '2026-10-23', '240', 'Alipay', '', '已確認'],
      ['p13', 'wjq', '2026-11-01', '20', 'Alipay', '', '已確認'],
    ],
    prices: [['2025-12', '208']],
    settings: [
      ['start', '2025-12'],
      ['adminKey', Utilities.getUuid().slice(0, 8)],
    ],
  };
  Object.keys(TABS).forEach(function (k) {
    const t = TABS[k];
    let sh = ss.getSheetByName(t.name);
    if (sh) return; // 已經有就唔郁，避免覆蓋你嘅資料
    sh = ss.insertSheet(t.name);
    sh.getRange(1, 1, 1000, t.head.length).setNumberFormat('@'); // 全部當文字，避免月份變日期
    sh.getRange(1, 1, 1, t.head.length).setValues([t.head]).setFontWeight('bold').setBackground('#ffc93c');
    sh.setFrozenRows(1);
    const rows = seed[k];
    if (rows.length) sh.getRange(2, 1, rows.length, t.head.length).setValues(rows);
    sh.autoResizeColumns(1, t.head.length);
  });
  const first = ss.getSheets()[0];
  if (!Object.keys(TABS).some(function (k) { return TABS[k].name === first.getName(); }) && first.getLastRow() === 0) {
    ss.deleteSheet(first);
  }
  Logger.log('後台密碼 adminKey：' + getSetting_('adminKey'));
}

/* ---------- 讀 ---------- */

function rows_(key) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TABS[key].name);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, TABS[key].head.length).getDisplayValues()
    .filter(function (r) { return String(r[0]).trim() !== ''; });
}
function getSetting_(k) {
  const r = rows_('settings').find(function (x) { return x[0] === k; });
  return r ? String(r[1]).trim() : '';
}
function readAll_() {
  return {
    start: getSetting_('start') || '2025-12',
    members: rows_('members').map(function (r) {
      return { id: r[0], name: r[1], joined: r[2], left: r[3] || null, payer: /^(true|y|yes|1|✓)$/i.test(r[4]) };
    }),
    payments: rows_('payments').map(function (r) {
      return { id: r[0], who: r[1], date: r[2], amount: Number(String(r[3]).replace(/[$,]/g, '')) || 0, method: r[4], note: r[5], status: r[6] || '已確認' };
    }),
    prices: rows_('prices').map(function (r) {
      return { from: r[0], amount: Number(String(r[1]).replace(/[$,]/g, '')) || 0 };
    }),
  };
}
function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
// 快取：讀一次 Sheet 之後 10 分鐘內直接用快取；有寫入或者你手動改 Sheet 都會即刻清
function cachedAll_() {
  const c = CacheService.getScriptCache();
  const s = c.get('all');
  if (s) return JSON.parse(s);
  const d = readAll_();
  try { c.put('all', JSON.stringify(d), 600); } catch (e) {}
  return d;
}
function clearCache_() { try { CacheService.getScriptCache().remove('all'); } catch (e) {} }
function onEdit() { clearCache_(); } // 你喺 Sheet 手動改嘢都會清快取

function doGet() {
  return out_({ ok: true, data: cachedAll_() });
}

/* ---------- 寫 ---------- */

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
function sheet_(key) { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TABS[key].name); }
function findRow_(key, id) {
  const sh = sheet_(key);
  if (sh.getLastRow() < 2) return -1;
  const ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
  for (let i = 0; i < ids.length; i++) if (ids[i][0] === String(id)) return i + 2;
  return -1;
}
function clean_(s, n) { return String(s == null ? '' : s).replace(/[\r\n]/g, ' ').trim().slice(0, n || 80); }
function amount_(a) {
  const v = Math.round(Number(a) * 100) / 100;
  if (!(v > 0 && v <= 10000)) throw new Error('金額唔啱');
  return String(v);
}
function today_() { return Utilities.formatDate(new Date(), 'Asia/Hong_Kong', 'yyyy-MM-dd'); }
function newId_(p) { return p + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const members = cachedAll_().members;
    const isMember = function (id) { return members.some(function (m) { return m.id === id && !m.payer; }); };

    // 朋友自己報「已付款」——唔使密碼，記做待確認
    if (b.action === 'report') {
      if (!isMember(b.who)) throw new Error('搵唔到呢個成員');
      const row = [newId_('p'), b.who, today_(), amount_(b.amount), clean_(b.method, 20), clean_(b.note), '待確認'];
      sheet_('payments').appendRow(row);
      clearCache_();
      return out_({ ok: true, data: cachedAll_() });
    }

    // 以下全部要後台密碼
    if (!b.key || b.key !== getSetting_('adminKey')) throw new Error('密碼唔啱');
    let r;
    switch (b.action) {
      case 'check': break;
      case 'addPayment':
        if (!isMember(b.who)) throw new Error('搵唔到呢個成員');
        if (!DATE.test(b.date)) throw new Error('日期格式要係 YYYY-MM-DD');
        sheet_('payments').appendRow([newId_('p'), b.who, b.date, amount_(b.amount), clean_(b.method, 20), clean_(b.note), '已確認']);
        break;
      case 'confirm':
        r = findRow_('payments', b.id); if (r < 0) throw new Error('搵唔到紀錄');
        sheet_('payments').getRange(r, 7).setValue('已確認');
        break;
      case 'deletePayment':
        r = findRow_('payments', b.id); if (r < 0) throw new Error('搵唔到紀錄');
        sheet_('payments').deleteRow(r);
        break;
      case 'saveMember': {
        const name = clean_(b.name, 30);
        if (!name) throw new Error('要填名稱');
        if (!MONTH.test(b.joined)) throw new Error('加入月份格式要係 YYYY-MM');
        if (b.left && !MONTH.test(b.left)) throw new Error('退出月份格式要係 YYYY-MM');
        r = b.id ? findRow_('members', b.id) : -1;
        if (r > 0) {
          const payer = sheet_('members').getRange(r, 5).getDisplayValue();
          sheet_('members').getRange(r, 1, 1, 5).setValues([[b.id, name, b.joined, b.left || '', payer]]);
        } else {
          sheet_('members').appendRow([newId_('m'), name, b.joined, b.left || '', '']);
        }
        break;
      }
      case 'deleteMember':
        r = findRow_('members', b.id); if (r < 0) throw new Error('搵唔到成員');
        sheet_('members').deleteRow(r);
        break;
      case 'addPrice':
        if (!MONTH.test(b.from)) throw new Error('月份格式要係 YYYY-MM');
        r = findRow_('prices', b.from);
        if (r > 0) sheet_('prices').getRange(r, 2).setValue(amount_(b.amount));
        else sheet_('prices').appendRow([b.from, amount_(b.amount)]);
        break;
      case 'deletePrice':
        r = findRow_('prices', b.from); if (r < 0) throw new Error('搵唔到');
        sheet_('prices').deleteRow(r);
        break;
      case 'setStart': {
        if (!MONTH.test(b.start)) throw new Error('月份格式要係 YYYY-MM');
        r = findRow_('settings', 'start');
        if (r > 0) sheet_('settings').getRange(r, 2).setValue(b.start);
        else sheet_('settings').appendRow(['start', b.start]);
        break;
      }
      default: throw new Error('未知動作');
    }
    if (b.action !== 'check') clearCache_();
    return out_({ ok: true, data: cachedAll_() });
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}
