// Vibe Engine Games — Telegram Mini App Stats Dashboard (Zero Dependencies)

const tg = window.Telegram?.WebApp || null;
if (tg) {
  try {
    tg.ready();
    tg.expand();
  } catch {}
}

const PLAT_META = {
  youtube: { name: 'YouTube', color: '#ef4444' },
  tiktok: { name: 'TikTok', color: '#2dd4bf' },
  x: { name: 'X', color: '#cbd5e1' },
  dtf: { name: 'DTF', color: '#fb923c' },
  itchForum: { name: 'Форум', color: '#fa5c5c' },
  reddit: { name: 'Reddit', color: '#f97316' },
};

const state = {
  data: null,
  history: [],
  source: 'sync', // 'inline' | 'sync'
  activeTab: 'overview', // 'overview' | projectId
  platformFilter: 'all',
  sortBy: 'views', // 'views' | 'delta' | 'engagement'
  chartMetric: 'views', // 'views' | 'subs'
};

function esc(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function fmtNum(n) {
  return typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('ru-RU') : '—';
}

function fmtDelta(cur, prev) {
  if (typeof cur !== 'number' || typeof prev !== 'number') return '';
  const d = cur - prev;
  if (d === 0) return '';
  const cls = d > 0 ? 'pos' : 'neg';
  const sign = d > 0 ? '+' : '';
  return `<span class="delta ${cls}">${sign}${d.toLocaleString('ru-RU')}</span>`;
}

function openExternal(url) {
  if (!url) return;
  try {
    if (tg?.openLink) {
      tg.openLink(url);
      return;
    }
  } catch {}
  window.open(url, '_blank', 'noopener');
}

function haptic() {
  try { tg?.HapticFeedback?.selectionChanged?.(); } catch {}
}

function itemUrl(platKey, it, socials) {
  if (it.url) return it.url;
  if (platKey === 'youtube') return `https://www.youtube.com/watch?v=${encodeURIComponent(it.id)}`;
  if (platKey === 'tiktok') {
    const h = socials?.tiktok?.handle || 'vibeenginegames';
    return `https://www.tiktok.com/@${encodeURIComponent(h)}/video/${encodeURIComponent(it.id)}`;
  }
  if (platKey === 'x') {
    const h = socials?.x?.handle || 'Reigen_art';
    return `https://x.com/${encodeURIComponent(h)}/status/${encodeURIComponent(it.id)}`;
  }
  if (platKey === 'dtf') return `https://dtf.ru/${encodeURIComponent(it.id)}`;
  if (platKey === 'reddit') return `https://www.reddit.com/comments/${encodeURIComponent(it.id)}`;
  return '';
}

function unpackPayload(p) {
  if (!p || p.version === 1) return p;
  if (p.v !== 1) return null;
  const sc = p.sc || {};
  const socials = {};
  if (sc.tg) socials.telegram = { handle: sc.tg[0], count: sc.tg[1], prev: sc.tg[2], url: `https://t.me/${sc.tg[0]}` };
  if (sc.dc) socials.discord = { members: sc.dc[0], prev: sc.dc[1], online: sc.dc[2], url: sc.dc[3] || '' };
  if (sc.yt) socials.youtube = { subs: sc.yt[0], prev: sc.yt[1], url: sc.yt[2] || '' };
  if (sc.x) socials.x = { handle: sc.x[0], followers: sc.x[1], prev: sc.x[2], url: `https://x.com/${sc.x[0]}` };
  if (sc.tt) socials.tiktok = { handle: sc.tt[0], followers: sc.tt[1], prev: sc.tt[2], likes: sc.tt[3] || 0, url: `https://www.tiktok.com/@${sc.tt[0]}` };

  const unpackPlat = (key, raw) => {
    if (!raw) return undefined;
    const s = raw.s || {};
    return {
      summary: {
        ok: s.ok || 0,
        total: s.t || 0,
        scheduled: s.sc || 0,
        views: s.v || 0,
        prevViews: typeof s.pv === 'number' ? s.pv : null,
        likes: s.lk || 0,
        comments: s.cm || 0,
        shares: s.sh || 0,
        retweets: s.rt || 0,
        replies: s.rp || 0,
        bookmarks: s.bm || 0,
        favorites: s.fv || 0,
        err: s.er || '',
      },
      items: (raw.it || []).map((it) => {
        const obj = {
          id: it.i,
          label: it.l,
          url: it.u || '',
          views: typeof it.v === 'number' ? it.v : null,
          prevViews: typeof it.pv === 'number' ? it.pv : null,
          likes: it.lk || 0,
          comments: it.cm || 0,
          shares: it.sh || 0,
          retweets: it.rt || 0,
          replies: it.rp || 0,
          bookmarks: it.bm || 0,
          favorites: it.fv || 0,
          scheduled: Boolean(it.sc),
          publishAfter: it.pa || '',
          err: it.er || '',
        };
        if (!obj.url) obj.url = itemUrl(key, obj, socials);
        return obj;
      }),
    };
  };

  return {
    version: 1,
    updatedAt: p.u,
    updatedLabel: p.ul,
    studioName: p.sn || 'Vibe Engine Games',
    timezoneLabel: p.tz || 'Дананг (UTC+7)',
    socials,
    projects: (p.pr || []).map((pr) => ({
      id: pr.id,
      name: pr.n,
      totalViews: pr.tv || 0,
      totalViewsPrev: typeof pr.ptv === 'number' ? pr.ptv : null,
      itch: pr.it ? {
        views: pr.it.v,
        prevViews: pr.it.pv,
        downloads: pr.it.d,
        prevDownloads: pr.it.pd,
        purchases: pr.it.b,
        prevPurchases: pr.it.pb,
        earnings: pr.it.e || '',
        url: pr.it.u || '',
        err: pr.it.er || '',
      } : null,
      steam: pr.st ? {
        appId: pr.st.a,
        players: pr.st.p,
        reviews: pr.st.r,
        prevReviews: pr.st.pr,
        positivePct: pr.st.pp,
        err: pr.st.er || '',
      } : null,
      platforms: {
        ...(pr.pl?.yt ? { youtube: unpackPlat('youtube', pr.pl.yt) } : {}),
        ...(pr.pl?.tt ? { tiktok: unpackPlat('tiktok', pr.pl.tt) } : {}),
        ...(pr.pl?.x ? { x: unpackPlat('x', pr.pl.x) } : {}),
        ...(pr.pl?.dt ? { dtf: unpackPlat('dtf', pr.pl.dt) } : {}),
        ...(pr.pl?.if ? { itchForum: unpackPlat('itchForum', pr.pl.if) } : {}),
        ...(pr.pl?.rd ? { reddit: unpackPlat('reddit', pr.pl.rd) } : {}),
      },
    })),
  };
}

async function decodeHashSnapshot() {
  const hash = location.hash || '';
  const m = hash.match(/(?:^#|&)s=([A-Za-z0-9\-_]+)/);
  if (!m || typeof DecompressionStream !== 'function') return null;
  try {
    let b64 = m[1].replaceAll('-', '+').replaceAll('_', '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    const text = await new Response(stream).text();
    return unpackPayload(JSON.parse(text));
  } catch {
    return null;
  }
}

async function loadData() {
  const ts = Date.now();
  const [inlineData, histRes] = await Promise.all([
    decodeHashSnapshot(),
    fetch(`./data/history.json?v=${ts}`).then((r) => (r.ok ? r.json() : [])).catch(() => []),
  ]);
  state.history = Array.isArray(histRes) ? histRes : [];

  if (inlineData) {
    state.data = inlineData;
    state.source = 'inline';
  } else {
    try {
      const r = await fetch(`./data/latest.json?v=${ts}`);
      if (r.ok) {
        state.data = await r.json();
        state.source = 'sync';
      }
    } catch {}
  }
  render();
}

function getTotals(d) {
  let totalViews = 0;
  let totalViewsPrev = null;
  let itchViews = 0;
  let itchViewsPrev = null;
  let itchDownloads = 0;
  let itchDownloadsPrev = null;
  for (const pr of d.projects || []) {
    totalViews += pr.totalViews || 0;
    if (typeof pr.totalViewsPrev === 'number') totalViewsPrev = (totalViewsPrev ?? 0) + pr.totalViewsPrev;
    if (pr.itch && typeof pr.itch.views === 'number') {
      itchViews += pr.itch.views;
      if (typeof pr.itch.prevViews === 'number') itchViewsPrev = (itchViewsPrev ?? 0) + pr.itch.prevViews;
      itchDownloads += pr.itch.downloads || 0;
      if (typeof pr.itch.prevDownloads === 'number') itchDownloadsPrev = (itchDownloadsPrev ?? 0) + pr.itch.prevDownloads;
    }
  }
  const s = d.socials || {};
  const subs =
    (s.telegram?.count || 0) +
    (s.discord?.members || 0) +
    (s.youtube?.subs || 0) +
    (s.x?.followers || 0) +
    (s.tiktok?.followers || 0);
  const subsPrevParts = [s.telegram?.prev, s.discord?.prev, s.youtube?.prev, s.x?.prev, s.tiktok?.prev];
  const hasSubsPrev = subsPrevParts.some((v) => typeof v === 'number');
  const subsPrev = hasSubsPrev ? subsPrevParts.reduce((a, b) => a + (typeof b === 'number' ? b : 0), 0) : null;

  return { totalViews, totalViewsPrev, subs, subsPrev, itchViews, itchViewsPrev, itchDownloads, itchDownloadsPrev };
}

function renderHeaderAndKpis() {
  const d = state.data;
  if (!d) return;
  document.getElementById('studio-name').textContent = d.studioName || 'Vibe Engine Games';
  document.getElementById('updated-line').textContent = `${d.updatedLabel || d.updatedAt || ''}`;
  document.getElementById('footer-tz').textContent = d.timezoneLabel || 'Дананг (UTC+7)';

  const badge = document.getElementById('source-badge');
  badge.textContent = state.source === 'inline' ? 'Свежий снимок' : 'Синхр. GitHub';
  badge.className = `source-badge ${state.source === 'inline' ? '' : 'sync'}`;

  const tot = getTotals(d);
  document.getElementById('kpi-grid').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Просмотры игр</div>
      <div class="kpi-val-row"><span class="kpi-val">${fmtNum(tot.totalViews)}</span>${fmtDelta(tot.totalViews, tot.totalViewsPrev)}</div>
      <div class="kpi-sub">Все площадки</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Подписчики</div>
      <div class="kpi-val-row"><span class="kpi-val">${fmtNum(tot.subs)}</span>${fmtDelta(tot.subs, tot.subsPrev)}</div>
      <div class="kpi-sub">TG · DC · YT · X · TT</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">itch.io</div>
      <div class="kpi-val-row"><span class="kpi-val">${fmtNum(tot.itchViews)}</span>${fmtDelta(tot.itchViews, tot.itchViewsPrev)}</div>
      <div class="kpi-sub">${fmtNum(tot.itchDownloads)} скач. ${fmtDelta(tot.itchDownloads, tot.itchDownloadsPrev)}</div>
    </div>
  `;
}

function renderTabs() {
  const d = state.data;
  if (!d) return;
  const tabsEl = document.getElementById('tabs');
  const btns = [
    `<button class="tab-btn ${state.activeTab === 'overview' ? 'active' : ''}" data-tab="overview">Обзор</button>`,
    ...(d.projects || []).map(
      (pr) => `<button class="tab-btn ${state.activeTab === pr.id ? 'active' : ''}" data-tab="${esc(pr.id)}">${esc(pr.name)}</button>`
    ),
  ];
  tabsEl.innerHTML = btns.join('');
  tabsEl.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.onclick = () => {
      haptic();
      state.activeTab = btn.dataset.tab;
      state.platformFilter = 'all';
      render();
    };
  });
}

function renderTrendChart() {
  const hist = state.history || [];
  const metric = state.chartMetric;
  const pts = hist.map((h) => {
    const val = metric === 'views'
      ? Object.values(h.projects || {}).reduce((s, p) => s + (p.totalViews || 0), 0)
      : (h.socials?.tg || 0) + (h.socials?.dc || 0) + (h.socials?.yt || 0) + (h.socials?.x || 0) + (h.socials?.tt || 0);
    return { date: String(h.date || '').slice(5), val };
  });

  if (pts.length === 0) {
    return `<div class="chart-note">История пока накапливается — график появится после следующих снимков.</div>`;
  }

  const w = 520, h = 150, padX = 28, padY = 20;
  const vals = pts.map((p) => p.val);
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const span = Math.max(1, maxV - minV);
  const coords = pts.map((p, i) => {
    const x = pts.length === 1 ? w / 2 : padX + (i / (pts.length - 1)) * (w - padX * 2);
    const y = pts.length === 1 ? h / 2 : h - padY - ((p.val - minV) / span) * (h - padY * 2);
    return { ...p, x, y };
  });

  const color = metric === 'views' ? '#f59e0b' : '#22c55e';
  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPath = coords.length > 1
    ? `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${h - padY} L${coords[0].x.toFixed(1)},${h - padY} Z`
    : '';

  return `
    <svg class="chart-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-label="Тренд">
      <line x1="${padX}" y1="${h - padY}" x2="${w - padX}" y2="${h - padY}" stroke="rgba(148,163,184,0.2)" stroke-width="1"/>
      <line x1="${padX}" y1="${padY}" x2="${w - padX}" y2="${padY}" stroke="rgba(148,163,184,0.12)" stroke-dasharray="4 4" stroke-width="1"/>
      ${areaPath ? `<path d="${areaPath}" fill="${color}" fill-opacity="0.14"/>` : ''}
      ${coords.length > 1 ? `<path d="${linePath}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
      ${coords.map((c) => `
        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.2" fill="${color}"/>
        <text x="${c.x.toFixed(1)}" y="${(c.y - 9).toFixed(1)}" text-anchor="middle" fill="var(--text)" font-size="11" font-weight="700">${fmtNum(c.val)}</text>
        <text x="${c.x.toFixed(1)}" y="${h - 4}" text-anchor="middle" fill="var(--muted)" font-size="10">${esc(c.date)}</text>
      `).join('')}
    </svg>
    ${pts.length === 1 ? `<div class="chart-note">Базовая точка сохранена (${esc(pts[0].date)}). Со следующим ежедневным отчётом построится линия тренда.</div>` : ''}
  `;
}

function renderOverview(view) {
  const d = state.data;
  const s = d.socials || {};
  const socialCards = [
    s.telegram && { label: 'Telegram', handle: `@${s.telegram.handle}`, val: s.telegram.count, prev: s.telegram.prev, sub: 'подписчики', url: s.telegram.url },
    s.discord && { label: 'Discord', handle: 'сервер', val: s.discord.members, prev: s.discord.prev, sub: s.discord.online !== null ? `онлайн: ${fmtNum(s.discord.online)}` : 'участники', url: s.discord.url },
    s.youtube && { label: 'YouTube', handle: 'канал', val: s.youtube.subs, prev: s.youtube.prev, sub: 'подписчики', url: s.youtube.url },
    s.x && { label: 'X', handle: `@${s.x.handle}`, val: s.x.followers, prev: s.x.prev, sub: 'подписчики', url: s.x.url },
    s.tiktok && { label: 'TikTok', handle: `@${s.tiktok.handle}`, val: s.tiktok.followers, prev: s.tiktok.prev, sub: s.tiktok.likes > 0 ? `❤️ ${fmtNum(s.tiktok.likes)}` : 'подписчики', url: s.tiktok.url },
  ].filter(Boolean);

  const projHtml = (d.projects || []).map((pr) => {
    const segs = [
      { k: 'youtube', v: pr.platforms?.youtube?.summary?.views || 0 },
      { k: 'dtf', v: pr.platforms?.dtf?.summary?.views || 0 },
      { k: 'x', v: pr.platforms?.x?.summary?.views || 0 },
      { k: 'tiktok', v: pr.platforms?.tiktok?.summary?.views || 0 },
      { k: 'itchForum', v: pr.platforms?.itchForum?.summary?.views || 0 },
    ].filter((x) => x.v > 0);
    const sumSeg = segs.reduce((a, b) => a + b.v, 0) || 1;
    const chips = Object.entries(pr.platforms || {}).map(([k, p]) => {
      const m = PLAT_META[k] || { name: k };
      const sum = p.summary || {};
      return `<span class="chip">${m.name}: ${fmtNum(sum.views)} ${fmtDelta(sum.views, sum.prevViews)}</span>`;
    }).join('');

    return `
      <button class="project-card" data-open-proj="${esc(pr.id)}" type="button">
        <div class="pc-head">
          <div>
            <div class="pc-name">🎮 ${esc(pr.name)}</div>
            ${pr.itch && typeof pr.itch.views === 'number'
              ? `<div class="subtitle" style="margin-top:3px">itch.io: ${fmtNum(pr.itch.views)} просм. · ${fmtNum(pr.itch.downloads)} скач.${pr.itch.earnings ? ` · ${esc(pr.itch.earnings)}` : ''}</div>`
              : ''}
          </div>
          <div class="pc-total">${fmtNum(pr.totalViews)}<span>просм. ${fmtDelta(pr.totalViews, pr.totalViewsPrev)}</span></div>
        </div>
        <div class="pc-meta">${chips}</div>
        ${segs.length > 0 ? `
          <div class="share-bar">
            ${segs.map((x) => `<div class="share-seg" style="width:${((x.v / sumSeg) * 100).toFixed(1)}%;background:${PLAT_META[x.k]?.color || '#64748b'}"></div>`).join('')}
          </div>
          <div class="pc-legend">
            ${segs.map((x) => `<span><i class="lg-dot" style="background:${PLAT_META[x.k]?.color || '#64748b'}"></i>${PLAT_META[x.k]?.name}: ${Math.round((x.v / sumSeg) * 100)}%</span>`).join('')}
          </div>
        ` : ''}
        <div class="pc-cta">Подробно по видео и постам →</div>
      </button>
    `;
  }).join('');

  view.innerHTML = `
    <div class="section-title"><span>Сообщество</span></div>
    <section class="social-grid">
      ${socialCards.map((c) => `
        <button class="social-card" data-url="${esc(c.url)}" type="button">
          <div class="social-top"><span>${esc(c.label)}</span><span>↗</span></div>
          <div class="social-val">${fmtNum(c.val)}${fmtDelta(c.val, c.prev)}</div>
          <div class="social-sub">${esc(c.handle)} · ${esc(c.sub)}</div>
        </button>
      `).join('')}
    </section>

    <div class="section-title"><span>Проекты</span></div>
    <section class="project-grid">${projHtml}</section>

    <div class="section-title">
      <span>Динамика</span>
      <div class="chart-controls">
        <button class="mini-btn ${state.chartMetric === 'views' ? 'active' : ''}" data-cm="views" type="button">Просмотры</button>
        <button class="mini-btn ${state.chartMetric === 'subs' ? 'active' : ''}" data-cm="subs" type="button">Подписчики</button>
      </div>
    </div>
    <section class="chart-card"><div class="chart-wrap">${renderTrendChart()}</div></section>
  `;

  view.querySelectorAll('[data-url]').forEach((el) => {
    el.onclick = () => { haptic(); openExternal(el.dataset.url); };
  });
  view.querySelectorAll('[data-open-proj]').forEach((el) => {
    el.onclick = () => { haptic(); state.activeTab = el.dataset.openProj; state.platformFilter = 'all'; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  });
  view.querySelectorAll('[data-cm]').forEach((el) => {
    el.onclick = () => { haptic(); state.chartMetric = el.dataset.cm; render(); };
  });
}

function calcEngagement(it) {
  return (it.likes || 0) + (it.comments || 0) + (it.shares || 0) + (it.retweets || 0) + (it.replies || 0) + (it.bookmarks || 0) + (it.favorites || 0);
}

function renderProjectDetail(view, proj) {
  const platforms = Object.entries(proj.platforms || {});
  const filterBtns = [
    `<button class="pill-btn ${state.platformFilter === 'all' ? 'active' : ''}" data-pf="all" type="button">Все</button>`,
    ...platforms.map(([k, p]) => {
      const m = PLAT_META[k] || { name: k };
      const cnt = (p.items || []).length;
      return `<button class="pill-btn ${state.platformFilter === k ? 'active' : ''}" data-pf="${esc(k)}" type="button">${m.name} (${cnt})</button>`;
    }),
  ];

  let allItems = [];
  for (const [platKey, platData] of platforms) {
    if (state.platformFilter !== 'all' && state.platformFilter !== platKey) continue;
    for (const it of platData.items || []) {
      allItems.push({ ...it, platKey, url: itemUrl(platKey, it, state.data.socials) });
    }
  }

  allItems.sort((a, b) => {
    if (state.sortBy === 'delta') {
      const da = typeof a.views === 'number' && typeof a.prevViews === 'number' ? a.views - a.prevViews : -1;
      const db = typeof b.views === 'number' && typeof b.prevViews === 'number' ? b.views - b.prevViews : -1;
      return db - da || (b.views ?? -1) - (a.views ?? -1);
    }
    if (state.sortBy === 'engagement') {
      return calcEngagement(b) - calcEngagement(a) || (b.views ?? -1) - (a.views ?? -1);
    }
    return (b.views ?? -1) - (a.views ?? -1);
  });

  const itch = proj.itch;
  const steam = proj.steam;

  view.innerHTML = `
    <div class="store-row">
      <div class="store-card">
        <div class="store-head">
          <b>itch.io</b>
          ${itch?.url ? `<button class="open-link" data-url="${esc(itch.url)}" type="button">Открыть страницу ↗</button>` : ''}
        </div>
        ${itch && !itch.err
          ? `<div class="store-stats">
              <div class="ss-item"><span>Просмотры</span><b>${fmtNum(itch.views)} ${fmtDelta(itch.views, itch.prevViews)}</b></div>
              <div class="ss-item"><span>Скачивания</span><b>${fmtNum(itch.downloads)} ${fmtDelta(itch.downloads, itch.prevDownloads)}</b></div>
              <div class="ss-item"><span>Покупки</span><b>${fmtNum(itch.purchases)} ${fmtDelta(itch.purchases, itch.prevPurchases)}</b></div>
              ${itch.earnings ? `<div class="ss-item"><span>Выручка</span><b style="color:var(--emerald)">${esc(itch.earnings)}</b></div>` : ''}
            </div>`
          : `<div class="subtitle">${esc(itch?.err || 'Не подключено')}</div>`}
      </div>
      <div class="store-card">
        <div class="store-head"><b>Steam</b></div>
        ${steam && !steam.err
          ? `<div class="store-stats">
              <div class="ss-item"><span>Онлайн</span><b>${fmtNum(steam.players)}</b></div>
              <div class="ss-item"><span>Отзывы</span><b>${fmtNum(steam.reviews)}${steam.positivePct !== null ? ` (${steam.positivePct}%)` : ''}</b></div>
            </div>`
          : `<div class="subtitle">${esc(steam?.err || 'Ожидается AppID')}</div>`}
      </div>
    </div>

    <div class="filter-bar">
      <div class="filter-pills">${filterBtns.join('')}</div>
      <select class="sort-select" id="sort-select" aria-label="Сортировка">
        <option value="views" ${state.sortBy === 'views' ? 'selected' : ''}>Просмотры ↓</option>
        <option value="delta" ${state.sortBy === 'delta' ? 'selected' : ''}>Рост ↓</option>
        <option value="engagement" ${state.sortBy === 'engagement' ? 'selected' : ''}>Реакции ↓</option>
      </select>
    </div>

    ${allItems.length === 0
      ? `<div class="empty-box">По выбранному фильтру пока нет записей.</div>`
      : `<div class="items-list">
          ${allItems.map((it) => {
            const eng = [];
            if (it.likes > 0) eng.push(`${it.platKey === 'youtube' || it.platKey === 'dtf' ? '👍' : '❤️'} ${fmtNum(it.likes)}`);
            if (it.retweets > 0) eng.push(`🔁 ${fmtNum(it.retweets)}`);
            if (it.shares > 0) eng.push(`↗️ ${fmtNum(it.shares)}`);
            if (it.comments > 0) eng.push(`💬 ${fmtNum(it.comments)}`);
            if (it.replies > 0) eng.push(`💬 ${fmtNum(it.replies)}`);
            if (it.bookmarks > 0) eng.push(`🔖 ${fmtNum(it.bookmarks)}`);
            if (it.favorites > 0) eng.push(`⭐ ${fmtNum(it.favorites)}`);
            return `
              <article class="item-card">
                <div class="item-top">
                  <div class="item-meta">
                    <span class="plat-tag pt-${esc(it.platKey)}">${esc(PLAT_META[it.platKey]?.name || it.platKey)}</span>
                    <span class="item-label" title="${esc(it.label)}">${esc(it.label)}</span>
                  </div>
                </div>
                <div class="item-views">
                  ${it.scheduled
                    ? `<span class="status-tag st-sched">Отложен</span>`
                    : it.err
                    ? `<span class="status-tag st-err">⚠️ ${esc(it.err)}</span>`
                    : `<span>${fmtNum(it.views)} просм.</span>${fmtDelta(it.views, it.prevViews)}`}
                </div>
                <div class="item-bottom">
                  <div class="eng-row">${eng.length > 0 ? eng.map((x) => `<span>${x}</span>`).join('') : `<span>Без реакций пока</span>`}</div>
                  ${it.url ? `<button class="open-link" data-url="${esc(it.url)}" type="button">Открыть ↗</button>` : ''}
                </div>
              </article>
            `;
          }).join('')}
        </div>`}
  `;

  view.querySelectorAll('[data-pf]').forEach((el) => {
    el.onclick = () => { haptic(); state.platformFilter = el.dataset.pf; render(); };
  });
  const sel = document.getElementById('sort-select');
  if (sel) sel.onchange = (e) => { state.sortBy = e.target.value; render(); };
  view.querySelectorAll('[data-url]').forEach((el) => {
    el.onclick = () => { haptic(); openExternal(el.dataset.url); };
  });
}

function render() {
  const view = document.getElementById('view');
  if (!state.data) {
    view.innerHTML = `<div class="empty-box">Не удалось загрузить статистику. Попробуйте открыть дашборд через кнопку в отчёте бота.</div>`;
    return;
  }
  renderHeaderAndKpis();
  renderTabs();
  if (state.activeTab === 'overview') {
    renderOverview(view);
  } else {
    const proj = (state.data.projects || []).find((p) => p.id === state.activeTab);
    if (proj) renderProjectDetail(view, proj);
    else renderOverview(view);
  }
}

loadData();
