// 共用：讀寫資料、計數、顯示小工具
window.Core = (() => {
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const now = new Date();
  const curM = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const addM = (m, k) => { let [y, mo] = m.split('-').map(Number); mo += k; y += Math.floor((mo - 1) / 12); mo = ((mo - 1) % 12 + 12) % 12 + 1; return y + '-' + String(mo).padStart(2, '0'); };
  const fmtM = m => { const [y, mo] = String(m).split('-'); return y + '年' + (+mo) + '月'; };
  const shortM = (a, b) => a === b ? fmtM(a) : (a.slice(0, 4) === b.slice(0, 4) ? `${fmtM(a)}–${+b.slice(5)}月` : `${fmtM(a)}–${fmtM(b)}`);
  const money = v => { const r = Math.round(v * 100) / 100; return (r < 0 ? '-$' : '$') + Math.abs(r).toLocaleString('en-HK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  const fix2 = v => (Math.round(v * 100) / 100).toFixed(2);
  const EPS = 0.005;
  const COLORS = ['var(--y)', 'var(--b)', 'var(--c)', '#9fd88a', '#c5a8f0', '#ffd0a8'];
  const API = (window.YTP && window.YTP.API) || '';

  let toastT;
  const toast = t => { const el = $('#toast'); if (!el) return; el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2200); };

  const CK = 'ytpCache1';
  const cached = () => { try { return JSON.parse(localStorage.getItem(CK)); } catch { return null; } };
  const save = d => { try { localStorage.setItem(CK, JSON.stringify(d)); } catch {} return d; };
  async function load() {
    if (API) {
      let j = null;
      if (window.__ytp) { j = await window.__ytp; window.__ytp = null; }
      if (!j) j = await (await fetch(API, { cache: 'no-store' })).json();
      if (!j.ok) throw new Error(j.error || '讀取失敗');
      return save(j.data);
    }
    const d = await (await fetch('data.json', { cache: 'no-store' })).json();
    d.payments = d.payments.map((p, i) => ({ id: p.id || 'j' + i, status: '已確認', ...p }));
    return d;
  }
  async function post(body) {
    if (!API) throw new Error('未接駁 Google Sheet（config.js 未填 API）');
    const r = await fetch(API, { method: 'POST', body: JSON.stringify(body) }); // text/plain：唔使 CORS preflight
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || '儲存失敗');
    return save(j.data);
  }

  function compute(D) {
    const ps = [...D.prices].filter(p => p.from).sort((a, b) => a.from < b.from ? -1 : 1);
    const priceAt = m => { let p = null; for (const x of ps) if (x.from <= m) p = x; return p; };
    const active = m => D.members.filter(x => x.joined && x.joined <= m && (!x.left || m <= x.left));
    const rows = [];
    for (let m = D.start; m && m <= curM; m = addM(m, 1)) {
      const p = priceAt(m), a = active(m);
      if (p && a.length) rows.push({ m, price: +p.amount, n: a.length, share: +p.amount / a.length, ids: a.map(x => x.id) });
    }
    const cur = rows.find(r => r.m === curM);
    const people = D.members.filter(x => !x.payer).map((x, i) => {
      const dues = rows.filter(r => r.ids.includes(x.id));
      const due = dues.reduce((s, d) => s + d.share, 0);
      const pays = D.payments.filter(p => p.who === x.id).sort((a, b) => a.date < b.date ? 1 : -1);
      const paid = pays.reduce((s, p) => s + (+p.amount || 0), 0);
      const pending = pays.filter(p => p.status === '待確認').reduce((s, p) => s + (+p.amount || 0), 0);
      let left = paid;
      const cov = dues.map(d => { const c = Math.max(0, Math.min(left, d.share)); left -= c; return { ...d, c }; });
      const groups = [];
      for (const d of cov) {
        const g = groups[groups.length - 1];
        if (g && g.n === d.n && g.price === d.price && addM(g.to, 1) === d.m) { g.to = d.m; g.k++; g.sub += d.share; g.c += d.c; }
        else groups.push({ from: d.m, to: d.m, n: d.n, price: d.price, share: d.share, k: 1, sub: d.share, c: d.c });
      }
      return { ...x, color: COLORS[i % COLORS.length], due, paid, pending, bal: due - paid, pays, groups, unpaid: cov.filter(d => d.share - d.c >= EPS).length };
    });
    return { rows, cur, people };
  }

  function donut(paid, owe) {
    const t = paid + owe || 1, r = 48, c = 2 * Math.PI * r, p = Math.max(0, paid) / t * c, pct = Math.round(Math.max(0, paid) / t * 100);
    return `<svg class="donut" viewBox="0 0 124 124" role="img" aria-label="已收 ${pct}%"><circle cx="62" cy="62" r="${r}" fill="none" stroke="var(--c)" stroke-width="22"/><circle cx="62" cy="62" r="${r}" fill="none" stroke="var(--b)" stroke-width="22" stroke-dasharray="${p} ${c}" transform="rotate(-90 62 62)"/><circle cx="62" cy="62" r="59" fill="none" stroke="var(--line)" stroke-width="3"/><circle cx="62" cy="62" r="37" fill="var(--card)" stroke="var(--line)" stroke-width="3"/><text x="62" y="58" text-anchor="middle" font-size="12" fill="var(--mute)" font-family="Huninn">已收</text><text x="62" y="76" text-anchor="middle" font-size="16" font-weight="800" fill="var(--ink)" font-family="Manrope">${pct}%</text></svg>`;
  }
  const status = g => { const full = g.sub - g.c < EPS, none = g.c < EPS; return `<span class="chip ${full ? 'ok' : none ? 'no' : 'half'}">${full ? '已付' : none ? '未付' : '付咗 ' + money(g.c)}</span>`; };
  const FULL = 6; // 家庭計劃滿額人數
  const calcHTML = p => p.groups.length ? p.groups.map(g => `<div class="row"><span class="t"><b>${esc(shortM(g.from, g.to))}</b>${g.n < FULL ? ' <span class="chip half">少咗人</span>' : ''}<br><span class="s">${g.n} 人分 ${money(g.price)}・每人 ${money(g.share)}${g.k > 1 ? ' × ' + g.k + ' 個月' : ''}</span>${g.n < FULL ? `<br><span class="s red">呢段時間得 ${g.n} 個人，每人每月比 6 人滿額時多 ${money(g.share - g.price / FULL)}</span>` : ''}</span><span style="text-align:right"><span class="num">${money(g.sub)}</span><br>${status(g)}</span></div>`).join('') : `<div class="row"><span class="t s">未有要付嘅月份</span></div>`;
  const payRow = (x, extra = '') => `<div class="row"><span class="t">${esc(x.date)}<span class="s">・${esc(x.method || '')}${x.note ? '・' + esc(x.note) : ''}</span>${x.status === '待確認' ? ' <span class="chip wait">待確認</span>' : ''}</span><span class="num">${money(+x.amount)}</span>${extra}</div>`;
  const hero = (t, s, cls) => { $('#heroT').textContent = t; $('#heroS').textContent = s; $('#hero').className = 'sun ' + (cls || ''); };

  return { cached, FULL, $, esc, curM, today, addM, fmtM, shortM, money, fix2, EPS, API, toast, load, post, compute, donut, calcHTML, payRow, hero };
})();
