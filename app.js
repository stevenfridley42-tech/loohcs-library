// Loohcs図書（Firebase版）
import { firebaseConfig, ADMINS, SITE_URL, LOAN_DAYS, HOLD_DAYS } from './config.js?v=8';
import { t, lang, setLang, LANGS, fmtDay, applyStatic } from './i18n.js?v=8';

const V = '13.4.0';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => ymd(new Date());
const plus = n => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d) };
const jd = s => { if (!s) return ''; const [y, m, d] = s.split('-'); return fmtDay(new Date(+y, m - 1, +d)) };
const norm = s => String(s ?? '').toLowerCase().normalize('NFKC').replace(/[\s\-ー‐]/g, '');
const ms = t => t?.toMillis ? t.toMillis() : (typeof t === 'number' ? t : 0);
const jdt = x => fmtDay(new Date(ms(x)));
const shelfName = s => { const k = shelfKey(s); return k ? t('棚{k}', { k }) : (s || '') };

/* ---------- genres ---------- */
const GENRE_TREE = [
  ['文学', ['日本の文学', '外国の文学', '児童文学・絵本', '詩・短歌・俳句', '古典', '昔話・神話']],
  ['言語学', ['国語・日本語', '漢字', '英語', 'その他の外国語']],
  ['哲学・宗教', ['哲学・倫理', '宗教', '心理学']],
  ['歴史学', ['日本史', '世界史', '考古学', '伝記']],
  ['地理学', ['日本の地理', '世界の地理・文化']],
  ['法学・政治学', ['法律', '政治・国際関係']],
  ['経済学・経営学', ['経済・お金', '仕事・会社']],
  ['社会学・教育学', ['社会問題・福祉', '教育', '民俗・行事']],
  ['数学', ['算数・数学', '統計・データ']],
  ['物理学・天文学', ['物理', '宇宙・天文']],
  ['化学', ['物質・元素', '実験・観察']],
  ['生物学', ['動物', '植物', '微生物・遺伝']],
  ['地球科学', ['地球・気象', '地震・火山', '化石・恐竜']],
  ['医学・保健', ['人のからだ', '健康・病気']],
  ['工学', ['機械・乗り物', '電気・エネルギー', '建築・土木']],
  ['情報学', ['コンピュータ・プログラミング', 'インターネット']],
  ['農学・環境学', ['農業・食料', '環境問題']],
  ['芸術学', ['美術・デザイン', '音楽', '映像・演劇', '伝統芸能']],
  ['スポーツ科学', ['スポーツ', '遊び・ゲーム']],
  ['家政学', ['料理', '衣服・手芸', 'くらし']],
  ['調べもの', ['辞典・事典', '図鑑', '年鑑・統計資料']],
  ['マンガ・その他', ['学習マンガ', 'ストーリーマンガ', 'その他']]
];
const GROUP_OF = {};
for (const [g, subs] of GENRE_TREE) { GROUP_OF[g] = g; for (const x of subs) GROUP_OF[x] = g }
const CUSTOM = '自分で作ったジャンル';
const groupOf = x => GROUP_OF[x] || (x ? CUSTOM : '');
const gensOf = b => Array.isArray(b.genres) && b.genres.length ? b.genres : (b.genre ? [b.genre] : []);
const COLORS = ['#17171b', '#e8452c', '#2c47e8', '#0e6b5a', '#b23a6b', '#d47a1f', '#36658f', '#4b4b55', '#8f3a1c', '#1d7f8f', '#6a4bb5', '#2e7d32'];
const color = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length] };

/* ---------- state ---------- */
let fb = null, fs = null, auth = null;       // Firebase modules / instances
let me = null, profile = null, staff = false, admin = false;
let books = [], loans = [], myLoans = [], myRes = [], allRes = [], users = {}, staffEmails = [];
let shown = 60, chipSel = '', shelfSel = '', editing = null, selected = null;
let formGenres = [], formPhotos = [], lbSel = new Set(), lastBatch = [];
const photoCache = new Map();
let unsub = [];

function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2800) }
function banner(m) { $('banner').textContent = m || '' }
const EPOCH = () => fb.Timestamp.fromMillis(0);

/* ---------- header shelf art ---------- */
$('shelf').innerHTML = [[.62, '#e8452c'], [.8, '#f3f2ee'], [.7, '#2c47e8'], [.92, '#0e6b5a'], [.55, '#ff4d2e'], [.74, '#b23a6b'], [.86, '#d47a1f'], [.66, '#36658f'], [.97, '#f3f2ee'], [.6, '#1d7f8f'], [.78, '#6a4bb5'], [.7, '#ff4d2e', 1], [.5, '#4b4b55']].map(([h, c, l]) => `<i${l ? ' class="lean"' : ''} style="height:${h * 100}%;background:${c}"></i>`).join('');

/* ---------- routing ---------- */
const VIEWS = ['search', 'mine', 'lend', 'add', 'labels', 'admin'];
function route() {
  let v = (location.hash || '#search').slice(1);
  const bm = /^book-(.+)$/.exec(v);
  if (bm) { const code = decodeURIComponent(bm[1]); const b = books.find(x => x.code === code); if (b) openBook(b.id); v = 'search' }
  if (!VIEWS.includes(v) || (v === 'mine' && !me) || (['lend', 'add', 'labels', 'admin'].includes(v) && !staff)) v = 'search';
  for (const s of VIEWS) $('v-' + s).hidden = s !== v;
  for (const a of document.querySelectorAll('#tabs a,#bnav a')) a.classList.toggle('on', a.dataset.v === v);
  if (v === 'labels') drawPreview();
}
addEventListener('hashchange', route);

/* ---------- availability helpers ---------- */
const holdActive = b => b.status === 'hold' && ms(b.holdUntil) > Date.now();
const isAvail = b => (b.status || 'in') === 'in' || (b.status === 'hold' && !holdActive(b));
const availFor = b => isAvail(b) || (holdActive(b) && me && b.holdFor === me.uid);
function status(b) {
  if (b.status === 'out') return `<span class="st out">${b.due ? t('貸出中（{d}まで）', { d: jd(b.due) }) : t('貸出中')}</span>`;
  if (holdActive(b)) return me && b.holdFor === me.uid ? `<span class="st hold">${t('あなたの取り置き中（{d}まで）', { d: jdt(b.holdUntil) })}</span>` : `<span class="st hold">${t('予約の取り置き中')}</span>`;
  return `<span class="st in">${t('借りられます')}</span>`;
}

/* ---------- search view ---------- */
function stats() {
  // 全体の数は出さず、ログインした本人の数だけ
  let h = `<span><strong>${books.length}</strong>${t('蔵書（冊）')}</span>`;
  if (me) {
    const t = today(), mine = myLoans.filter(l => !l.returned), late = mine.filter(l => l.due < t).length;
    const rs = myRes.filter(r => r.state === 'waiting' || r.state === 'ready'), ready = rs.filter(r => r.state === 'ready').length;
    h += `<a href="#mine"><strong>${mine.length}</strong>${t('借りている本')}</a><a href="#mine" class="${late ? 'bad' : ''}"><strong>${late}</strong>${t('期限切れ')}</a><a href="#mine" class="${ready ? 'bad' : ''}"><strong>${rs.length}</strong>${t('予約')}${ready ? t('（{n}冊 借りられます）', { n: ready }) : ''}</a>`;
    const msg = [late ? t('返却期限を過ぎた本が<b>{n}冊</b>あります。返して、もとの棚に戻してください。', { n: late }) : '', ready ? t('予約した本が<b>{n}冊</b>借りられるようになりました。取り置きの期限までに借りてください。', { n: ready }) : ''].filter(Boolean);
    $('notice').innerHTML = msg.length ? `<a href="#mine" class="notice">${msg.join('<br>')}<span>${t('マイページへ ›')}</span></a>` : '';
  } else $('notice').innerHTML = '';
  $('stat').innerHTML = h;
}
function customGenres() { return [...new Set(books.flatMap(gensOf).filter(g => g && !GROUP_OF[g]))].sort((a, b) => a.localeCompare(b, 'ja')) }
function tree() { const c = customGenres(); return c.length ? [...GENRE_TREE, [CUSTOM, c]] : GENRE_TREE }
function genreOptions() {
  const cnt = {}, inc = k => cnt[k] = (cnt[k] || 0) + 1;
  for (const b of books) { const gs = gensOf(b); gs.forEach(inc); new Set(gs.map(x => 'g:' + groupOf(x))).forEach(inc) }
  const n = k => cnt[k] ? `（${cnt[k]}）` : '';
  const cur = $('fGenre').value;
  $('fGenre').innerHTML = `<option value="">${t('すべてのジャンル')}</option>` + tree().map(([g, subs]) => `<optgroup label="${esc(t(g))}"><option value="g:${esc(g)}">${esc(t(g))} — ${t('すべて')}${n('g:' + g)}</option>${subs.map(x => `<option value="${esc(x)}">${esc(t(x))}${n(x)}</option>`).join('')}</optgroup>`).join('');
  $('fGenre').value = cur; if ($('fGenre').value !== cur) $('fGenre').value = '';
  $('chips').innerHTML = `<button type="button" data-g="" aria-pressed="${!$('fGenre').value}">${t('すべて')}</button>` + tree().map(([g]) => `<button type="button" data-g="g:${esc(g)}" aria-pressed="${$('fGenre').value === 'g:' + g}">${esc(t(g))}${cnt['g:' + g] ? `<span>${cnt['g:' + g]}</span>` : ''}</button>`).join('');
  renderPick();
}
$('chips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $('fGenre').value = b.dataset.g; shown = 60; genreOptions(); renderGrid() });
$('fGenre').addEventListener('change', genreOptions);
function filtered() {
  const q = norm($('q').value), g = $('fGenre').value, a = $('fAvail').value;
  const gm = b => !g || (g.startsWith('g:') ? gensOf(b).some(x => groupOf(x) === g.slice(2)) : gensOf(b).includes(g));
  const am = b => !a || (a === 'in' ? isAvail(b) : !isAvail(b));
  return books.filter(b => gm(b) && am(b) && (!shelfSel || shelfKey(b.shelf) === shelfSel) &&
    (!q || norm([b.title, b.author, b.publisher, b.code, b.shelf].join(' ')).includes(q)))
    .sort((x, y) => String(x.title).localeCompare(String(y.title), 'ja'));
}
function cover(b, cls = 'cv') {
  const ph = b.hasPhoto && photoCache.get(b.id)?.[0];
  if (ph) return `<div class="${cls} pc"><img src="${esc(ph)}" alt="" loading="lazy"></div>`;
  const gs = gensOf(b);
  return `<div class="${cls}" style="background:${color(b.title)}" data-ph="${b.hasPhoto ? esc(b.id) : ''}">${cls === 'cv' ? `${gs.length ? `<span class="g">${esc(t(gs[0]))}${gs.length > 1 ? ' ' + t('ほか{n}', { n: gs.length - 1 }) : ''}</span>` : '<span></span>'}<span class="t">${esc(b.title)}</span><span class="a">${esc(b.author)}</span>` : ''}</div>`;
}
async function loadPhotos(ids) {
  if (!fs) return;
  const need = ids.filter(id => !photoCache.has(id)); if (!need.length) return;
  for (const id of need) photoCache.set(id, null);
  await Promise.all(need.map(async id => { try { const s = await fb.getDoc(fb.doc(fs, 'photos', id)); photoCache.set(id, s.exists() ? (s.data().list || []) : []) } catch (e) { } }));
  renderGrid();
}
function renderGrid() {
  const list = filtered();
  $('count').textContent = books.length ? t('{n}冊見つかりました', { n: list.length }) : '';
  if (!books.length) { $('grid').innerHTML = `<div class="empty">${t('まだ本が登録されていません。')}</div>`; $('more').hidden = true; return }
  if (!list.length) { $('grid').innerHTML = `<div class="empty">${t('条件に合う本がありません。ことばを短くしてみてください。')}</div>`; $('more').hidden = true; return }
  const page = list.slice(0, shown);
  $('grid').innerHTML = page.map(b => `<button class="bk" data-id="${esc(b.id)}">${cover(b)}<span class="ti">${esc(b.title)}</span>${status(b)}</button>`).join('');
  $('more').hidden = list.length <= shown;
  const want = page.filter(b => b.hasPhoto && !photoCache.has(b.id)).map(b => b.id);
  if (want.length) loadPhotos(want);
}
for (const id of ['q', 'fGenre', 'fAvail']) $(id).addEventListener('input', () => { shown = 60; renderGrid() });
$('more').onclick = () => { shown += 60; renderGrid() };
$('grid').addEventListener('click', e => { const b = e.target.closest('.bk'); if (b) openBook(b.dataset.id) });

/* ---------- shelf map ---------- */
const SROWS = 'ABCDE', SCOLS = 16, NOSHELF = new Set(['A-1']);
function shelfKey(s) { const m = /([A-Ea-e])\s*[-－ー‐]\s*(\d{1,2})/.exec(String(s || '').normalize('NFKC')); if (!m) return ''; const k = m[1].toUpperCase() + '-' + (+m[2]); return +m[2] >= 1 && +m[2] <= SCOLS && !NOSHELF.has(k) ? k : '' }
function mapHTML({ counts = {}, active = '', pick = false }) {
  let h = '<span></span>'; for (let c = 1; c <= SCOLS; c++) h += `<span class="h">${c}</span>`;
  for (const r of SROWS) {
    h += `<span class="h">${r}</span>`;
    for (let c = 1; c <= SCOLS; c++) {
      const k = r + '-' + c;
      if (NOSHELF.has(k)) { h += '<span class="v" aria-hidden="true"></span>'; continue }
      const n = counts[k] || 0, cls = `c${n ? ' has' : ''}${k === active ? ' on' : ''}`;
      h += pick ? `<button type="button" class="${cls}" data-k="${k}" aria-pressed="${k === active}" aria-label="棚${k}${n ? ' ' + n + '冊' : ''}">${k}${n ? `<em>${n}</em>` : ''}</button>` : `<span class="${cls}"${k === active ? '' : ' aria-hidden="true"'}>${k === active ? k : ''}</span>`;
    }
  }
  return h;
}
function shelfCounts() { const o = {}; for (const b of books) { const k = shelfKey(b.shelf); if (k) o[k] = (o[k] || 0) + 1 } return o }
function renderShelfMap() {
  if (!$('mapBox').hidden) $('smap').innerHTML = mapHTML({ counts: shelfCounts(), active: shelfSel, pick: true });
  $('shelfPill').innerHTML = shelfSel ? `<span class="pill">${esc(t('棚{k} の本', { k: shelfSel }))}<button type="button" id="shelfClr" aria-label="${esc(t('外す'))}">${t('外す')}</button></span>` : '';
}
$('mapBtn').onclick = () => { const o = $('mapBox').hidden; $('mapBox').hidden = !o; $('mapBtn').setAttribute('aria-expanded', o); $('mapBtn').textContent = o ? t('棚マップを閉じる') : t('棚マップで探す'); renderShelfMap() };
$('smap').addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b) return; shelfSel = shelfSel === b.dataset.k ? '' : b.dataset.k; shown = 60; renderShelfMap(); renderGrid() });
$('shelfPill').addEventListener('click', e => { if (e.target.id === 'shelfClr') { shelfSel = ''; renderShelfMap(); renderGrid() } });
function renderFMap() { if (!$('fMapBox').hidden) $('fsmap').innerHTML = mapHTML({ counts: shelfCounts(), active: shelfKey($('fShelf').value), pick: true }) }
$('fMapBtn').onclick = () => { const o = $('fMapBox').hidden; $('fMapBox').hidden = !o; $('fMapBtn').setAttribute('aria-expanded', o); $('fMapBtn').textContent = o ? '棚マップを閉じる' : '棚マップから選ぶ'; renderFMap() };
$('fsmap').addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b) return; $('fShelf').value = '棚' + b.dataset.k; renderFMap() });
$('fShelf').addEventListener('input', renderFMap);

/* ---------- modal ---------- */
function closeMd() { $('ov').hidden = true; $('md').className = 'md'; if (location.hash.startsWith('#book-')) history.replaceState(null, '', '#search') }
$('ov').addEventListener('click', e => { if (e.target === $('ov') && !$('md').dataset.lock) closeMd() });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('md').dataset.lock) closeMd() });
function showMd(html, cls = '') { $('md').className = 'md ' + cls; $('md').innerHTML = html; delete $('md').dataset.lock; $('ov').hidden = false; $('md').querySelector('input,button')?.focus() }

function myLoanFor(id) { return myLoans.find(l => l.bookId === id && !l.returned) }
function myResFor(id) { return myRes.find(r => r.bookId === id && (r.state === 'waiting' || r.state === 'ready')) }
function queueOf(id) { return allRes.filter(r => r.bookId === id && r.state === 'waiting').sort((a, b) => a.at - b.at) }

function openBook(id) {
  const b = books.find(x => x.id === id); if (!b) return;
  if (b.hasPhoto && !photoCache.has(b.id)) loadPhotos([b.id]).then(() => { if (!$('ov').hidden) openBook(id) });
  const rows = [[t('著者'), b.author], [t('出版社'), b.publisher], [t('出版年'), b.year], [t('ジャンル'), gensOf(b).map(x => t(x)).join(lang === 'en' ? ', ' : '、')], [t('置き場所'), shelfName(b.shelf)], [t('蔵書番号'), b.code]].concat(staff ? [['メモ', b.note]] : []).filter(r => r[1]);
  const sk = shelfKey(b.shelf), photos = photoCache.get(b.id) || [];
  const mine = me && myLoanFor(b.id), res = me && myResFor(b.id), q = queueOf(b.id);
  let act = '';
  if (!me) act = `<button class="acc" data-a="login">${t('ログインして借りる・予約する')}</button>`;
  else if (mine) act = `<button class="acc" data-a="return">${t('返す')}</button>`;
  else if (availFor(b)) act = `<button class="acc" data-a="borrow">${t('借りる（{n}日間）', { n: LOAN_DAYS })}</button>`;
  else if (res) act = `<button class="ghost" data-a="unres">${t('予約をやめる')}</button>`;
  else if (b.status !== 'out' || b.borrower !== me.uid) act = `<button class="acc" data-a="reserve">${t('予約する')}${q.length ? t('（いま{n}人待ち）', { n: q.length }) : ''}</button>`;
  showMd(`${cover(b)}<div><h3>${esc(b.title)}</h3>${status(b)}
    ${res ? `<p class="where">${res.state === 'ready' ? t('あなたの予約の本が<b>取り置き中</b>です') : t('予約中：<b>{n}番目</b>', { n: q.findIndex(r => r.uid === me.uid) + 1 })}</p>` : ''}
    <dl>${rows.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>
    ${sk ? `<p class="where">${t('この本は <b>{s}</b> にあります', { s: esc(shelfName(sk)) })}</p><div class="smapw"><div class="smap sm">${mapHTML({ active: sk })}</div></div>` : ''}
    ${photos.length > 1 ? `<div class="gal">${photos.map(p => `<img src="${esc(p)}" alt="本の写真">`).join('')}</div>` : ''}
    <div class="btns">${act}
      ${staff ? `<button class="ghost" data-a="lend">係の貸出・返却</button><button class="ghost" data-a="edit">編集</button><button class="danger" data-a="del">削除</button>` : ''}
      <button class="ghost" data-a="close">${t('閉じる')}</button>
    </div><div id="mdx"></div></div>`);
  $('md').onclick = async e => {
    const a = e.target.dataset.a; if (!a) return;
    if (a === 'close') closeMd();
    if (a === 'login') { closeMd(); openLogin() }
    if (a === 'borrow') { if (!await borrow(b.id)) openBook(b.id) }
    if (a === 'return') { if (!await giveBack(b.id)) openBook(b.id) }
    if (a === 'reserve') { await reserve(b.id); openBook(b.id) }
    if (a === 'unres') { await cancelRes(res); openBook(b.id) }
    if (a === 'lend') { closeMd(); location.hash = '#lend'; selectBook(b.id) }
    if (a === 'edit') { closeMd(); startEdit(b); location.hash = '#add' }
    if (a === 'del') {
      if (b.status === 'out') { toast('貸出中の本は、返却してから削除してください'); return }
      $('mdx').innerHTML = `<p><b>「${esc(b.title)}」を削除しますか？</b>元に戻せません。</p><button class="danger" data-a="del2">削除する</button>`;
    }
    if (a === 'del2') { try { await fb.deleteDoc(fb.doc(fs, 'books', b.id)); if (b.hasPhoto) await fb.deleteDoc(fb.doc(fs, 'photos', b.id)).catch(() => { }); closeMd(); toast('削除しました') } catch (err) { toast('削除できませんでした') } }
  };
}

/* ---------- student actions ---------- */
function needProfile() { if (!profile?.name) { openProfile(true); return true } return false }
/* ---------- やった感の画面 ---------- */
const recentReturns = new Set();
const jdw = s => { if (!s) return ''; const [y, m, d] = s.split('-'); return fmtDay(new Date(+y, m - 1, +d), true) };
function celebrate(kind, b, o = {}) {
  b = b || {}; const sk = shelfKey(b.shelf);
  const burst = Array.from({ length: 10 }, (_, i) => `<i style="--a:${i * 36}deg;background:${COLORS[(i * 5) % COLORS.length]}"></i>`).join('');
  const where = sk ? `<div class="putback"><p class="pb1">${kind === 'return' ? t('本を<b>もとの場所</b>に戻してください') : t('読み終わったら、ここに戻してね')}</p><p class="pb2">${esc(t('棚{k}', { k: '' }).trim())}<b>${esc(sk)}</b></p><div class="smapw"><div class="smap sm">${mapHTML({ active: sk })}</div></div></div>`
    : `<div class="putback"><p class="pb1">${kind === 'return' ? t('本を<b>もとの場所</b>に戻してください') : t('読み終わったら、もとの場所に戻してね')}</p>${b.shelf ? `<p class="pb2">${esc(b.shelf)}</p>` : ''}</div>`;
  const head = kind === 'borrow'
    ? `<div class="stamp"><div class="burst">${burst}</div><span>${t('借りました')}</span></div><h3>${esc(b.title || '')}</h3>
       <p class="duebig">${t('返却期限')}<b>${esc(jdw(o.due))}</b></p>
       <p class="note">${t('返すときは、このサイトの「マイページ」か本のページで<b>「返す」</b>を押してから、棚に戻してください。')}</p>`
    : `<div class="stamp ret"><div class="burst">${burst}</div><span>${t('返却済み')}</span></div><h3>${esc(b.title || '')}</h3>
       ${o.next ? `<p class="note">${t('<b>この本は予約している人がいます。</b>棚に戻すと、その人が借りに来ます。')}</p>` : ''}`;
  showMd(`<div class="done">${head}${kind === 'return' ? where : ''}
    <div class="btns">${kind === 'return' ? `<button class="acc" data-c="placed">${t('棚に戻しました')}</button>` : `<button class="acc" data-c="mine">${t('マイページを見る')}</button>`}<button class="ghost" data-c="close">${t('閉じる')}</button></div>
    ${kind === 'borrow' ? where : ''}</div>`, 'cele');
  try { navigator.vibrate?.(kind === 'borrow' ? [30, 40, 30] : 40) } catch (e) { }
  $('md').onclick = e => {
    const c = e.target.dataset.c; if (!c) return;
    closeMd();
    if (c === 'mine') location.hash = '#mine';
    if (c === 'placed') toast(t('ありがとう！またどうぞ'));
  };
}
async function borrow(id) {
  if (!me || needProfile()) return;
  const due = plus(LOAN_DAYS);
  try {
    await fb.runTransaction(fs, async tx => {
      const ref = fb.doc(fs, 'books', id), s = await tx.get(ref);
      if (!s.exists()) throw new Error('none');
      const b = { id, ...s.data() };
      if (!availFor(b)) throw new Error('taken');
      tx.update(ref, { status: 'out', due, borrower: me.uid, holdFor: '', holdUntil: EPOCH() });
      tx.set(fb.doc(fb.collection(fs, 'loans')), { bookId: id, title: b.title, code: b.code || '', uid: me.uid, name: profile.name, klass: profile.klass || '', out: today(), due, returned: '', at: Date.now(), by: 'self' });
    });
    const r = myResFor(id); if (r) await fb.updateDoc(fb.doc(fs, 'reservations', r.id), { state: 'done' }).catch(() => { });
    celebrate('borrow', books.find(x => x.id === id), { due });
    return true;
  } catch (e) { toast(e.message === 'taken' ? t('ほかの人が先に借りたか、取り置き中です') : t('借りられませんでした')); return false }
}
async function nextReserver(bookId) {
  const s = await fb.getDocs(fb.query(fb.collection(fs, 'reservations'), fb.where('bookId', '==', bookId)));
  return s.docs.map(d => ({ id: d.id, ...d.data() })).filter(r => r.state === 'waiting').sort((a, b) => a.at - b.at)[0] || null;
}
async function giveBack(id, loanOverride) {
  try {
    const next = await nextReserver(id);
    const until = fb.Timestamp.fromMillis(Date.now() + HOLD_DAYS * 864e5);
    const loan = loanOverride || myLoanFor(id) || loans.find(l => l.bookId === id && !l.returned);
    await fb.runTransaction(fs, async tx => {
      const ref = fb.doc(fs, 'books', id);
      tx.update(ref, next ? { status: 'hold', due: '', borrower: '', holdFor: next.uid, holdUntil: until } : { status: 'in', due: '', borrower: '', holdFor: '', holdUntil: EPOCH() });
      if (loan) tx.update(fb.doc(fs, 'loans', loan.id), { returned: today() });
      if (next) tx.update(fb.doc(fs, 'reservations', next.id), { state: 'ready', readyUntil: until });
    });
    if (loanOverride) toast(next ? '返却しました。予約している人のための取り置きになります' : '返却しました');
    else { recentReturns.add(id); celebrate('return', books.find(x => x.id === id), { next: !!next }) }
    return true;
  } catch (e) { toast(t('返却できませんでした')); return false }
}
async function reserve(id) {
  if (!me || needProfile()) return;
  if (myResFor(id)) { toast(t('もう予約しています')); return }
  const b = books.find(x => x.id === id);
  try { await fb.addDoc(fb.collection(fs, 'reservations'), { bookId: id, title: b?.title || '', uid: me.uid, at: Date.now(), state: 'waiting', readyUntil: EPOCH() }); toast(t('予約しました。順番が来たらマイページに出ます')) }
  catch (e) { toast(t('予約できませんでした')) }
}
async function cancelRes(r) {
  if (!r) return;
  try {
    await fb.updateDoc(fb.doc(fs, 'reservations', r.id), { state: 'cancelled' });
    if (r.state === 'ready') {   // 取り置きを手放す → 次の人へ
      const b = books.find(x => x.id === r.bookId);
      if (b && b.status === 'hold' && b.holdFor === me.uid) {
        const next = await nextReserver(r.bookId), until = fb.Timestamp.fromMillis(Date.now() + HOLD_DAYS * 864e5);
        await fb.updateDoc(fb.doc(fs, 'books', r.bookId), next ? { status: 'hold', holdFor: next.uid, holdUntil: until, borrower: '', due: '' } : { status: 'in', holdFor: '', holdUntil: EPOCH(), borrower: '', due: '' });
        if (next) await fb.updateDoc(fb.doc(fs, 'reservations', next.id), { state: 'ready', readyUntil: until });
      }
    }
    toast(t('予約をやめました'));
  } catch (e) { toast(t('予約をやめられませんでした')) }
}

/* ---------- my page ---------- */
function renderMine() {
  stats(); if (!me) return;
  const td = today(), open = myLoans.filter(l => !l.returned || (l.returned === td && recentReturns.has(l.bookId))).sort((a, b) => !!a.returned - !!b.returned || a.due.localeCompare(b.due));
  $('myLoans').innerHTML = open.length ? open.map(l => { const b = books.find(x => x.id === l.bookId) || { title: l.title }; if (l.returned) return `<div class="bookrow gone">${cover(b, 'mini')}<div class="info"><b>${esc(l.title)}</b><small><span class="badge ok">${t('返却済み')}</span> ${b.shelf ? esc(t('{s} に戻してね', { s: shelfName(b.shelf) })) : t('もとの場所に戻してね')}</small></div></div>`;
    return `<div class="bookrow">${cover(b, 'mini')}<div class="info"><b>${esc(l.title)}</b><small class="${l.due < td ? 'late' : ''}">${l.due < td ? t('期限切れ・') : ''}${t('{d}までに返してね', { d: jdw(l.due) })}${b.shelf ? '　·　' + esc(shelfName(b.shelf)) : ''}</small></div><button class="acc" data-ret="${esc(l.bookId)}">${t('返す')}</button></div>` }).join('') : `<p class="note">${t('いま借りている本はありません')}</p>`;
  const rs = myRes.filter(r => r.state === 'waiting' || r.state === 'ready');
  $('myRes').innerHTML = rs.length ? rs.map(r => { const pos = queueOf(r.bookId).findIndex(x => x.id === r.id) + 1; const b = books.find(x => x.id === r.bookId) || { title: r.title }; return `<div class="bookrow">${cover(b, 'mini')}<div class="info"><b>${esc(r.title)}</b><small>${r.state === 'ready' ? `<span class="badge">${t('借りられます')}</span> ${t('{d}まで取り置き中', { d: jdt(r.readyUntil) })}` : t('{n}番目に待っています', { n: pos || '?' })}</small></div>${r.state === 'ready' ? `<button class="acc" data-bor="${esc(r.bookId)}">${t('借りる')}</button>` : ''}<button class="ghost" data-cres="${esc(r.id)}">${t('やめる')}</button></div>` }).join('') : `<p class="note">${t('予約している本はありません。貸出中の本は、本のページから予約できます。')}</p>`;
  const h = myLoans.filter(l => l.returned).sort((a, b) => b.at - a.at).slice(0, 50);
  $('myHist').innerHTML = h.length ? h.map(l => `<li><span><b>${esc(l.title)}</b> <span class="badge ok">${t('返却済み')}</span></span><span class="who">${esc(jd(l.out))} – ${esc(jd(l.returned))}</span></li>`).join('') : `<li class="who">${t('まだありません')}</li>`;
}
$('v-mine').addEventListener('click', async e => {
  const d = e.target.dataset;
  if (d.ret) await giveBack(d.ret);
  if (d.bor) await borrow(d.bor);
  if (d.cres) await cancelRes(myRes.find(r => r.id === d.cres));
});
$('pf').addEventListener('submit', async e => { e.preventDefault(); await saveProfile($('pName').value) });
async function saveProfile(name, klass = '') {
  name = name.trim(); if (!name) { toast(t('名前を入れてください')); return false }
  try { await fb.setDoc(fb.doc(fs, 'users', me.uid), { name, klass, email: me.email || '' }, { merge: true }); profile = { name, klass }; toast(t('保存しました')); renderAcct(); return true }
  catch (e) { toast(t('保存できませんでした')); return false }
}
function openProfile(required) {
  showMd(`<h3>${required ? t('はじめに名前を教えてください') : t('わたしの情報')}</h3><p class="note" style="margin-top:0">${t('貸出の記録に使います。名前は係の人だけが見られます。')}</p>
    <form id="pf2" class="fgrid" autocomplete="off"><label>${t('名前 *')}<input id="p2Name" required value="${esc(profile?.name || '')}"></label>
    <div class="btns" style="margin-top:4px"><button class="acc" type="submit">${t('保存する')}</button>${required ? '' : `<button type="button" class="ghost" id="p2x">${t('閉じる')}</button>`}</div></form>`, 'form');
  if (required) $('md').dataset.lock = '1';
  $('pf2').onsubmit = async e => { e.preventDefault(); if (await saveProfile($('p2Name').value)) closeMd() };
  $('p2x')?.addEventListener('click', closeMd);
}

/* ---------- auth UI ---------- */
function renderAcct() {
  $('acct').innerHTML = `<label class="langsel"><span class="sr">${t('ことば')}</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/></svg><select id="langSel" aria-label="${esc(t('ことば'))}">${LANGS.map(([k, n]) => `<option value="${k}"${k === lang ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` +
    (me ? `<span class="who">${esc(profile?.name || me.displayName || me.email || '')}${staff ? t('（係）') : ''}</span><button type="button" class="ghost" id="logoutBtn">${t('ログアウト')}</button>` : `<button type="button" id="loginBtn">${t('ログイン')}</button>`);
  $('langSel').onchange = e => changeLang(e.target.value);
  $('loginBtn')?.addEventListener('click', openLogin);
  $('logoutBtn')?.addEventListener('click', () => fb.signOut(auth));
  document.body.classList.toggle('isUser', !!me);
  document.body.classList.toggle('isStaff', staff);
  if (profile) { $('pName').value = profile.name || ''}
}
const AUTH_ERR = { 'auth/invalid-credential': 'メールアドレスかパスワードがちがいます', 'auth/wrong-password': 'パスワードがちがいます', 'auth/user-not-found': 'そのメールアドレスは登録されていません', 'auth/email-already-in-use': 'そのメールアドレスはもう登録されています。ログインしてください', 'auth/weak-password': 'パスワードは6文字以上にしてください', 'auth/invalid-email': 'メールアドレスの形がちがいます', 'auth/popup-closed-by-user': 'ログインの画面が閉じられました', 'auth/too-many-requests': '何度もまちがえたので、しばらく待ってからためしてください' };
const WELCOME = 'loohcs-welcomed';
function openLogin(welcome) {
  if (!auth) { toast('準備中です（Firebase の設定がまだです）'); return }
  showMd(`${welcome ? `<p class="hello">${t('{logo}へようこそ', { logo: '<span class="lt">Loohcs</span><span class="jp">図書</span>' })}</p><p class="lead">${t('Loohcs生で本を借りたい方は、ログインして貸し借りをしてください。')}<br><small>${t('本をさがすだけなら、ログインしなくても使えます。')}</small></p>` : ''}<h3>${t('ログイン')}</h3>
    <button type="button" class="gbtn" id="gLogin">${t('Googleでログイン')}</button>
    <div class="or">${t('または メールアドレスで')}</div>
    <form id="lf2" class="fgrid" autocomplete="on">
      <label>${t('メールアドレス')}<input id="lEmail" type="email" autocomplete="email" required></label>
      <label>${t('パスワード')} <small>${t('6文字以上')}</small><input id="lPass" type="password" autocomplete="current-password" required minlength="6"></label>
      <div class="btns" style="margin-top:4px"><button class="acc" type="submit">${t('ログイン')}</button><button type="button" class="ghost" id="lSignup">${t('新しく登録する')}</button></div>
    </form>
    <button type="button" class="linkbtn" id="lReset">${t('パスワードを忘れた')}</button>
    <p class="err" id="lErr"></p>${welcome ? `<button type="button" class="ghost" id="lSkip" style="width:100%;margin-top:6px">${t('ログインせずに本を見る')}</button>` : ''}`, 'form');
  try { localStorage.setItem(WELCOME, '1') } catch (e) { }
  $('lSkip')?.addEventListener('click', closeMd);
  const err = e => $('lErr').textContent = AUTH_ERR[e.code] ? t(AUTH_ERR[e.code]) : t('うまくいきませんでした（{c}）', { c: e.code || e.message });
  $('gLogin').onclick = async () => { try { await fb.signInWithPopup(auth, new fb.GoogleAuthProvider()); closeMd() } catch (e) { err(e) } };
  $('lf2').onsubmit = async e => { e.preventDefault(); try { await fb.signInWithEmailAndPassword(auth, $('lEmail').value.trim(), $('lPass').value); closeMd() } catch (x) { err(x) } };
  $('lSignup').onclick = async () => {
    if (!$('lf2').reportValidity()) return;
    try { const c = await fb.createUserWithEmailAndPassword(auth, $('lEmail').value.trim(), $('lPass').value); fb.sendEmailVerification(c.user).catch(() => { }); closeMd(); toast(t('登録しました。確認のメールが届きます')) } catch (x) { err(x) }
  };
  $('lReset').onclick = async () => { const em = $('lEmail').value.trim(); if (!em) { $('lErr').textContent = t('上にメールアドレスを入れてから押してください'); return } try { await fb.sendPasswordResetEmail(auth, em); $('lErr').textContent = t('パスワードを決め直すメールを送りました') } catch (x) { err(x) } };
}

/* ---------- staff: lend / return ---------- */
function lendSearch() {
  const raw = $('lq').value.trim(), q = norm(codeFromScan(raw));
  if (!q) { $('lhits').innerHTML = ''; return [] }
  const exact = books.filter(b => norm(b.code) === q);
  const hits = exact.length ? exact : books.filter(b => norm([b.title, b.author, b.code].join(' ')).includes(q)).slice(0, 8);
  $('lhits').innerHTML = hits.length ? hits.map(b => `<button class="hit" data-id="${esc(b.id)}">${cover(b, 'mini')}<span><b>${esc(b.title)}</b><span class="who">No.${esc(b.code)} · </span>${status(b)}</span></button>`).join('') : '<p class="note">見つかりません。まだ登録されていない本かもしれません。</p>';
  return hits;
}
$('lq').addEventListener('input', lendSearch);
$('lq').addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); const h = lendSearch(); if (h.length === 1) selectBook(h[0].id) });
$('lhits').addEventListener('click', e => { const b = e.target.closest('.hit'); if (b) selectBook(b.dataset.id) });
function activeLoan(id) { return loans.filter(l => l.bookId === id && !l.returned).sort((a, b) => b.at - a.at)[0] }
function selectBook(id) { selected = id; renderSel(); $('lsel').scrollIntoView({ block: 'nearest' }) }
function renderSel() {
  const b = books.find(x => x.id === selected);
  if (!b) { $('lsel').innerHTML = ''; return }
  const top = `<div class="top">${cover(b, 'mini')}<div><b>${esc(b.title)}</b><br><span class="who">No.${esc(b.code)} · ${esc(b.author)}</span></div></div>`;
  if (b.status === 'out') {
    const l = activeLoan(b.id);
    $('lsel').innerHTML = `<div class="sel">${top}<p>${l ? `<b>${esc(l.name)}</b>（${esc(l.klass)}）が${jd(l.out)}に借りています。返却期限は${jd(l.due)}。` : '貸出中です。'}</p><div class="btns"><button class="acc" id="doRet">返却する</button><button class="ghost" id="selX">やめる</button></div></div>`;
    $('doRet').onclick = async () => { await giveBack(b.id, l); selected = null; renderSel(); $('lq').value = ''; lendSearch(); $('lq').focus() };
  } else {
    const hold = holdActive(b) ? `<p class="note">予約の取り置き中です（${esc(users[b.holdFor]?.name || '予約者')}さん、${jdt(b.holdUntil)}まで）。</p>` : '';
    $('lsel').innerHTML = `<div class="sel">${top}${hold}<form id="lf" class="fgrid" autocomplete="off">
      <label>借りる人の名前 *<input id="lName" required></label>
      <label>クラス・番号<input id="lKlass" placeholder="例：3年2組 15番"></label>
      <label>返却期限<input id="lDue" type="date" value="${plus(LOAN_DAYS)}"></label>
      <div class="btns full"><button class="acc" type="submit">貸出する</button><button class="ghost" type="button" id="selX">やめる</button></div></form></div>`;
    $('lName').focus();
    $('lf').onsubmit = async e => {
      e.preventDefault(); const name = $('lName').value.trim(); if (!name) return;
      const due = $('lDue').value || plus(LOAN_DAYS);
      try {
        const batch = fb.writeBatch(fs);
        batch.set(fb.doc(fb.collection(fs, 'loans')), { bookId: b.id, title: b.title, code: b.code || '', uid: '', name, klass: $('lKlass').value.trim(), out: today(), due, returned: '', at: Date.now(), by: 'staff' });
        batch.update(fb.doc(fs, 'books', b.id), { status: 'out', due, borrower: 'staff', holdFor: '', holdUntil: EPOCH() });
        await batch.commit();
        toast(name + 'さんに「' + b.title + '」を貸し出しました'); selected = null; renderSel(); $('lq').value = ''; lendSearch(); $('lq').focus();
      } catch (err) { toast('記録できませんでした') }
    };
  }
  $('selX').onclick = () => { selected = null; renderSel() };
}
function renderLoans() {
  const open = loans.filter(l => !l.returned).sort((a, b) => a.due.localeCompare(b.due)), t = today();
  $('nout').textContent = open.length ? `（${open.length}冊）` : '';
  $('outlist').innerHTML = open.length ? open.map(l => `<li class="${l.due < t ? 'late' : ''}"><span><b>${esc(l.title)}</b><br><span class="who">${esc(l.name)} ${esc(l.klass)}</span></span><span><span class="due">${l.due < t ? '期限切れ ' : ''}${jd(l.due)}まで</span> <button class="ghost" data-r="${esc(l.id)}">返却</button></span></li>`).join('') : '<li class="who">貸出中の本はありません</li>';
  const q = norm($('hq').value);
  const h = [...loans].sort((a, b) => b.at - a.at).filter(l => !q || norm([l.name, l.klass, l.title, l.code].join(' ')).includes(q)).slice(0, 300);
  $('hist').innerHTML = h.length ? h.map(l => `<tr><td>${esc(l.out)}</td><td>${esc(l.title)}</td><td>${esc(l.name)}</td><td>${esc(l.klass)}</td><td>${esc(l.due)}</td><td>${l.returned ? esc(l.returned) : '<span class="st out">貸出中</span>'}</td><td>${l.by === 'self' ? '自分で' : '係'}</td></tr>`).join('') : '<tr><td colspan="7" class="who">記録はまだありません</td></tr>';
}
$('hq').addEventListener('input', renderLoans);
$('outlist').addEventListener('click', e => { const id = e.target.dataset.r; const l = loans.find(x => x.id === id); if (l) giveBack(l.bookId, l) });

/* ---------- staff: register ---------- */
const F = { title: 'fTitle', author: 'fAuthor', publisher: 'fPub', shelf: 'fShelf', year: 'fYear', code: 'fCode', note: 'fNote' };
function renderPick() {
  const t = tree().map(([g, subs]) => [g, [...subs]]), seen = new Set(t.flatMap(([g, subs]) => [g, ...subs]));
  const extra = formGenres.filter(x => !seen.has(x));
  if (extra.length) { const c = t.find(([g]) => g === CUSTOM); c ? c[1].push(...extra) : t.push([CUSTOM, extra]) }
  const on = x => formGenres.includes(x);
  $('gPick').innerHTML = t.map(([g, subs]) => `<div>${g === CUSTOM ? `<span class="gl">${esc(g)}</span>` : `<button type="button" class="gh" data-x="${esc(g)}" aria-pressed="${on(g)}">${esc(g)}</button>`}${subs.map(x => `<button type="button" data-x="${esc(x)}" aria-pressed="${on(x)}">${esc(x)}</button>`).join('')}</div>`).join('');
}
$('gPick').addEventListener('click', e => { const b = e.target.closest('button[data-x]'); if (!b) return; const x = b.dataset.x; formGenres = formGenres.includes(x) ? formGenres.filter(y => y !== x) : [...formGenres, x]; b.setAttribute('aria-pressed', formGenres.includes(x)) });
function addGenre() { const v = $('fNewGenre').value.trim(); if (!v) return; if (!formGenres.includes(v)) formGenres.push(v); $('fNewGenre').value = ''; renderPick() }
$('addGenre').onclick = addGenre;
$('fNewGenre').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addGenre() } });
async function startEdit(b) {
  editing = b.id;
  for (const k in F) $(F[k]).value = b[k] || '';
  formGenres = [...gensOf(b)]; renderPick();
  if (b.hasPhoto && !photoCache.get(b.id)) await loadPhotos([b.id]);
  formPhotos = [...(photoCache.get(b.id) || [])]; renderFormPhotos();
  $('bfTitle').textContent = '本の情報を直す'; $('fSave').textContent = '保存する'; $('fCancel').hidden = false;
}
function resetForm() { editing = null; $('bf').reset(); formGenres = []; renderPick(); formPhotos = []; renderFormPhotos(); $('bfTitle').textContent = '本を登録する'; $('fSave').textContent = '登録する'; $('fCancel').hidden = true }
$('fCancel').onclick = resetForm;
function nextCode() { const n = books.map(b => parseInt(b.code, 10)).filter(n => !isNaN(n)); return String((n.length ? Math.max(...n) : 0) + 1).padStart(6, '0') }
$('bf').addEventListener('submit', async e => {
  e.preventDefault();
  const d = {}; for (const k in F) d[k] = $(F[k]).value.trim();
  if ($('fNewGenre').value.trim()) addGenre();
  d.genres = [...formGenres];
  if (!d.title) { toast('題名を入れてください'); return }
  if (!d.code) d.code = nextCode();
  const dup = books.find(b => b.code === d.code && b.id !== editing);
  if (dup) { toast('その蔵書番号は「' + dup.title + '」で使われています'); return }
  d.hasPhoto = formPhotos.length > 0;
  $('fSave').disabled = true;
  try {
    const id = editing || fb.doc(fb.collection(fs, 'books')).id;
    const batch = fb.writeBatch(fs);
    if (editing) batch.update(fb.doc(fs, 'books', id), d);
    else batch.set(fb.doc(fs, 'books', id), { ...d, status: 'in', due: '', borrower: '', holdFor: '', holdUntil: EPOCH(), labeled: false, addedAt: Date.now() });
    if (formPhotos.length) batch.set(fb.doc(fs, 'photos', id), { list: formPhotos }); else if (editing) batch.delete(fb.doc(fs, 'photos', id));
    await batch.commit();
    photoCache.set(id, [...formPhotos]);
    toast(editing ? '保存しました' : '「' + d.title + '」を登録しました（蔵書番号 ' + d.code + '）');
    const keep = { shelf: d.shelf }; resetForm(); $('fShelf').value = keep.shelf; $('fTitle').focus();
  } catch (err) { toast('保存できませんでした。係の権限があるか確認してください') }
  $('fSave').disabled = false;
});
function renderRecent() {
  const r = [...books].sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0)).slice(0, 12);
  $('recent').innerHTML = r.length ? r.map(b => `<li><span><b>${esc(b.title)}</b><br><span class="who">${esc(b.author)} · No.${esc(b.code)}</span></span><button class="ghost" data-e="${esc(b.id)}">直す</button></li>`).join('') : '<li class="who">まだありません</li>';
}
$('recent').addEventListener('click', e => { const b = books.find(x => x.id === e.target.dataset.e); if (b) { startEdit(b); scrollTo({ top: 0 }) } });
function renderFormPhotos() {
  $('fPhotos').innerHTML = formPhotos.map((p, i) => `<figure><img src="${esc(p)}" alt="写真${i + 1}"><figcaption>${i ? `<button type="button" class="ghost" data-top="${i}">表紙に</button>` : ''}<button type="button" class="ghost" data-rm="${i}">外す</button></figcaption></figure>`).join('');
  $('fPhotoBtn').hidden = formPhotos.length >= 4;
}
$('fPhotos').addEventListener('click', e => { const t = e.target.dataset; if (t.rm != null) { formPhotos.splice(+t.rm, 1); renderFormPhotos() } if (t.top != null) { formPhotos.unshift(formPhotos.splice(+t.top, 1)[0]); renderFormPhotos() } });
$('fPhotoBtn').onclick = () => { $('phIn').value = ''; $('phIn').click() };
function shrinkToDataURL(file, max = 520, q = .72) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), img = new Image();
    img.onload = () => { const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', q)) };
    img.onerror = () => { URL.revokeObjectURL(u); rej() }; img.src = u;
  });
}
$('phIn').addEventListener('change', async () => { const f = $('phIn').files[0]; if (!f) return; try { formPhotos.push(await shrinkToDataURL(f)); renderFormPhotos() } catch (e) { toast('写真を読み込めませんでした') } });

/* ---------- QR scanning (live camera + photo) ---------- */
function codeFromScan(t) { t = String(t || '').trim(); const m = /#book-([^#?&\s]+)/.exec(t); return m ? decodeURIComponent(m[1]) : t }
function loadScript(src, ok) { return ok() ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s) }) }
const loadZX = () => loadScript('https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js', () => window.ZXing);
let scanTarget = 'open', camStream = null, camLoop = 0, zxReader = null;
function onScanned(text) {
  const code = codeFromScan(text); closeCam();
  if (scanTarget === 'lq') { $('lq').value = code; $('lq').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); return }
  const b = books.find(x => x.code === code);
  if (b) openBook(b.id); else toast(t('その番号の本は見つかりませんでした（{c}）', { c: code }));
}
async function openCam(target) {
  scanTarget = target; $('camBox').hidden = false; $('camMsg').textContent = t('本のQRラベルをわくの中に写してください');
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    const v = $('video'); v.srcObject = camStream; await v.play();
    if ('BarcodeDetector' in window) {
      const det = new BarcodeDetector({ formats: ['qr_code'] });
      const tick = async () => { if (!camStream) return; try { const r = await det.detect(v); if (r[0]) { onScanned(r[0].rawValue); return } } catch (e) { } camLoop = setTimeout(tick, 250) };
      tick();
    } else {
      await loadZX(); zxReader = new ZXing.BrowserQRCodeReader();
      zxReader.decodeFromVideoElementContinuously(v, (res) => { if (res) onScanned(res.getText()) });
    }
  } catch (e) { $('camMsg').textContent = t('カメラを使えませんでした。「写真を撮って読む」をためしてください') }
}
function closeCam() { clearTimeout(camLoop); try { zxReader?.reset() } catch (e) { } zxReader = null; camStream?.getTracks().forEach(t => t.stop()); camStream = null; $('camBox').hidden = true }
$('camClose').onclick = closeCam;
$('camPhoto').onclick = () => { $('cam').value = ''; $('cam').click() };
$('qrBtn').onclick = () => openCam('open');
$('bQr').onclick = () => openCam('open');
$('bMine').addEventListener('click', e => { if (!me) { e.preventDefault(); openLogin() } });
$('lscan').onclick = () => openCam('lq');
async function readCodes(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    if ('BarcodeDetector' in window) { try { const r = await new BarcodeDetector({ formats: ['qr_code'] }).detect(img); if (r.length) return r.map(x => x.rawValue) } catch (e) { } }
    await loadZX();
    const sc = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = img.naturalWidth * sc; c.height = img.naturalHeight * sc; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const im = new Image(); im.src = c.toDataURL('image/jpeg', .92); await im.decode();
    try { return [(await new ZXing.BrowserQRCodeReader().decodeFromImageElement(im)).getText()] } catch (e) { return [] }
  } finally { URL.revokeObjectURL(url) }
}
$('cam').addEventListener('change', async () => { const f = $('cam').files[0]; if (!f) return; toast(t('読み取っています…')); let c = []; try { c = await readCodes(f) } catch (e) { } if (c[0]) onScanned(c[0]); else toast(t('読み取れませんでした。QRラベルを大きく、明るく撮ってください')) });

/* ---------- labels ---------- */
const SHEETS = [
  { n: '12面（2列×6段）86.4×42.3mm', c: 2, r: 6, w: 86.4, h: 42.3, gx: 0, gy: 0 },
  { n: '18面（2列×9段）86.4×31mm', c: 2, r: 9, w: 86.4, h: 31, gx: 0, gy: 0 },
  { n: '21面（3列×7段）70×42.3mm', c: 3, r: 7, w: 70, h: 42.3, gx: 0, gy: 0 },
  { n: '24面（3列×8段）70×37mm 余白なし', c: 3, r: 8, w: 70, h: 37.1, gx: 0, gy: 0 },
  { n: '24面（3列×8段）66×33.9mm', c: 3, r: 8, w: 66, h: 33.9, gx: 2.5, gy: 0 },
  { n: '44面（4列×11段）48.3×25.4mm', c: 4, r: 11, w: 48.3, h: 25.4, gx: 0, gy: 0 },
  { n: '65面（5列×13段）38.1×21.2mm', c: 5, r: 13, w: 38.1, h: 21.2, gx: 2.5, gy: 0 }
];
$('sheet').innerHTML = SHEETS.map((s, i) => `<option value="${i}">${s.n}</option>`).join('') + '<option value="x">自分で寸法を入れる</option>';
const SF = { c: 'sC', r: 'sR', w: 'sW', h: 'sH', gx: 'sGX', gy: 'sGY' };
function fillSheet(i) { const s = SHEETS[i]; if (!s) return; for (const k in SF) $(SF[k]).value = s[k] }
function layout() {
  const L = {}; for (const k in SF) L[k] = Math.max(0, parseFloat($(SF[k]).value) || 0);
  L.c = Math.max(1, Math.round(L.c) || 1); L.r = Math.max(1, Math.round(L.r) || 1);
  L.x0 = (210 - (L.c * L.w + (L.c - 1) * L.gx)) / 2 + (parseFloat($('sOX').value) || 0);
  L.y0 = (297 - (L.r * L.h + (L.r - 1) * L.gy)) / 2 + (parseFloat($('sOY').value) || 0);
  L.per = L.c * L.r; return L;
}
const codeNum = b => parseInt(b.code, 10);
function lbBooks() { return [...books].sort((a, b) => (codeNum(a) || 0) - (codeNum(b) || 0) || String(a.code).localeCompare(String(b.code))) }
function renderLbList() {
  const q = norm($('lbq').value), list = lbBooks().filter(b => !q || norm([b.title, b.code, b.author].join(' ')).includes(q));
  for (const id of [...lbSel]) if (!books.some(b => b.id === id)) lbSel.delete(id);
  $('lbCount').textContent = `${lbSel.size}冊を選んでいます（全${books.length}冊）`;
  $('lbList').innerHTML = list.slice(0, 400).map(b => `<label><input type="checkbox" data-id="${esc(b.id)}"${lbSel.has(b.id) ? ' checked' : ''}><span><b>No.${esc(b.code)}</b> ${esc(b.title)}</span><span class="tag">${b.labeled ? '印刷済み' : ''}</span></label>`).join('') + (list.length > 400 ? '<p class="note" style="padding:0 12px">400冊まで表示しています。しぼりこんでください。</p>' : '') || '<p class="note" style="padding:0 12px">本がありません</p>';
}
$('lbq').addEventListener('input', renderLbList);
$('lbList').addEventListener('change', e => { const id = e.target.dataset.id; if (!id) return; e.target.checked ? lbSel.add(id) : lbSel.delete(id); renderLbList(); drawPreview() });
$('selNew').onclick = () => { books.filter(b => !b.labeled).forEach(b => lbSel.add(b.id)); renderLbList(); drawPreview() };
$('selNone').onclick = () => { lbSel.clear(); renderLbList(); drawPreview() };
$('selRange').onclick = () => { const a = parseInt($('rFrom').value, 10), z = parseInt($('rTo').value, 10); if (isNaN(a)) { toast('はじめの蔵書番号を入れてください'); return } books.filter(b => { const n = codeNum(b); return n >= a && n <= (isNaN(z) ? a : z) }).forEach(b => lbSel.add(b.id)); renderLbList(); drawPreview() };
function fit(ctx, s, maxW) { if (ctx.measureText(s).width <= maxW) return s; while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1); return s + '…' }
function wrap(ctx, s, maxW, lines) {
  const out = []; let cur = '';
  for (const ch of String(s)) { if (ctx.measureText(cur + ch).width > maxW) { out.push(cur); cur = ch; if (out.length === lines) break } else cur += ch }
  if (out.length < lines && cur) out.push(cur);
  if (out.length && out.join('').length < String(s).length) { let t = out[out.length - 1]; while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1); out[out.length - 1] = t + '…' }
  return out;
}
const qrText = b => SITE_URL + '#book-' + encodeURIComponent(b.code || '');
function drawQR(ctx, text, x, y, size) {
  const q = qrcode(0, 'M'); q.addData(unescape(encodeURIComponent(text))); q.make();
  const n = q.getModuleCount(), cell = size / (n + 2); ctx.fillStyle = '#000';
  for (let r = 0; r < n; r++)for (let c = 0; c < n; c++)if (q.isDark(r, c)) { const x1 = Math.round(x + (c + 1) * cell), y1 = Math.round(y + (r + 1) * cell); ctx.fillRect(x1, y1, Math.round(x + (c + 2) * cell) - x1, Math.round(y + (r + 2) * cell) - y1) }
}
const FONT = '"Noto Sans JP","Hiragino Sans","Yu Gothic",sans-serif';
function drawLabel(ctx, b, x, y, w, h, k) {
  const pad = Math.min(2.5, h * .08), qs = Math.min(h - 2 * pad, w * .45);
  drawQR(ctx, qrText(b), (x + pad) * k, (y + (h - qs) / 2) * k, qs * k);
  const tx = x + pad * 1.5 + qs, tw = w - (tx - x) - pad; if (tw < 6) return;
  const sm = Math.min(3.2, h * .13), big = Math.min(6, h * .24);
  ctx.fillStyle = '#000'; ctx.textBaseline = 'top';
  let ty = y + pad; const school = $('school').value.trim();
  if (school && h >= 24) { ctx.font = `700 ${sm * k}px ${FONT}`; ctx.fillText(fit(ctx, school, tw * k), tx * k, ty * k); ty += sm * 1.35 }
  const no = (h >= 24 ? 'No.' : '') + (b.code || '');
  ctx.font = `800 ${big * k}px ${FONT}`; const nb = Math.min(big, big * tw * k / ctx.measureText(no).width);
  ctx.font = `800 ${nb * k}px ${FONT}`; ctx.fillText(no, tx * k, ty * k); ty += nb * 1.25;
  const fsz = sm * 1.05, lh = fsz * 1.3, room = Math.floor((y + h - pad - ty) / lh);
  ctx.font = `500 ${fsz * k}px ${FONT}`;
  const shelf = b.shelf && room >= 3;
  wrap(ctx, b.title, tw * k, Math.max(0, room - (shelf ? 1 : 0))).forEach((l, i) => ctx.fillText(l, tx * k, (ty + i * lh) * k));
  if (shelf) { ctx.font = `700 ${fsz * k}px ${FONT}`; ctx.fillText(fit(ctx, b.shelf, tw * k), tx * k, (y + h - pad - lh + .3) * k) }
}
function chosen() { return lbBooks().filter(b => lbSel.has(b.id)) }
function pages() {
  const L = layout(), start = Math.max(1, Math.min(L.per, parseInt($('startAt').value, 10) || 1)) - 1, list = chosen(), out = [];
  list.forEach((b, i) => { const s = start + i, p = Math.floor(s / L.per), j = s % L.per; (out[p] || (out[p] = [])).push({ b, col: j % L.c, row: Math.floor(j / L.c) }) });
  return { L, out, n: list.length };
}
function renderPage(cv, items, L, k, outline) {
  cv.width = Math.round(210 * k); cv.height = Math.round(297 * k);
  const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
  if (outline) { ctx.strokeStyle = '#c9cde0'; ctx.lineWidth = 1; for (let r = 0; r < L.r; r++)for (let c = 0; c < L.c; c++)ctx.strokeRect((L.x0 + c * (L.w + L.gx)) * k, (L.y0 + r * (L.h + L.gy)) * k, L.w * k, L.h * k) }
  for (const it of items || []) drawLabel(ctx, it.b, L.x0 + it.col * (L.w + L.gx), L.y0 + it.row * (L.h + L.gy), L.w, L.h, k);
}
let libsP = null;
const libs = () => libsP || (libsP = Promise.all([
  loadScript('https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js', () => window.qrcode),
  loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', () => window.jspdf)
]).catch(e => { libsP = null; throw e }));
async function fontsFor(list) { const txt = list.map(b => b.title + b.code + (b.shelf || '')).join('') + $('school').value + 'No.…'; try { await Promise.all(['500', '700', '800'].map(w => document.fonts.load(`${w} 20px "Noto Sans JP"`, txt.slice(0, 4000)))) } catch (e) { } }
async function drawPreview() {
  if ($('v-labels').hidden) return;
  const { L, out, n } = pages();
  $('prevNote').textContent = n ? `${n}枚のラベル・A4 ${Math.max(1, out.length)}ページ。見本は1ページ目です。` : '左で本を選ぶと、ここに見本が出ます。';
  try { await libs() } catch (e) { $('prevNote').textContent = '部品を読み込めませんでした。通信を確認してください。'; return }
  await fontsFor(chosen().slice(0, L.per));
  renderPage($('prev'), out.find(Boolean), L, 420 / 210, true);
}
let pvT; const pv = () => { clearTimeout(pvT); pvT = setTimeout(() => { drawPreview(); saveSettings() }, 250) };
$('sheet').addEventListener('change', () => { fillSheet($('sheet').value); pv() });
for (const id of ['school', 'startAt', 'sOX', 'sOY', ...Object.values(SF)]) $(id).addEventListener('input', () => { if (Object.values(SF).includes(id)) $('sheet').value = 'x'; pv() });
$('mkPdf').onclick = async () => {
  const { L, out, n } = pages(); if (!n) { toast('印刷する本を選んでください'); return }
  const btn = $('mkPdf'); btn.disabled = true; btn.textContent = '作成中…';
  try {
    await libs(); await fontsFor(chosen());
    const pdf = new jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true }), cv = document.createElement('canvas'), k = 300 / 25.4;
    out.forEach((items, i) => { if (i) pdf.addPage(); renderPage(cv, items, L, k, false); pdf.addImage(cv, 'PNG', 0, 0, 210, 297, undefined, 'FAST') });
    pdf.save(`蔵書ラベル_${today()}.pdf`);
    lastBatch = chosen().map(b => b.id); $('markDone').disabled = false; toast('PDFを保存しました。印刷できたら「印刷済み」にしてください');
  } catch (e) { toast('PDFを作れませんでした') }
  btn.disabled = false; btn.textContent = 'PDFを作る';
};
$('markDone').onclick = async () => {
  const btn = $('markDone'); btn.disabled = true;
  try { for (let i = 0; i < lastBatch.length; i += 400) { const bt = fb.writeBatch(fs); lastBatch.slice(i, i + 400).forEach(id => bt.update(fb.doc(fs, 'books', id), { labeled: true })); await bt.commit() } toast(`${lastBatch.length}冊を「印刷済み」にしました`) } catch (e) { toast('記録できませんでした') }
  lastBatch = []; lbSel.clear(); renderLbList(); drawPreview();
};
let settings = {}, setT;
function saveSettings() {
  if (!staff) return; clearTimeout(setT);
  setT = setTimeout(() => { const s = { school: $('school').value.trim(), sheet: $('sheet').value, ox: $('sOX').value, oy: $('sOY').value }; for (const k in SF) s[k] = $(SF[k]).value; if (JSON.stringify(s) !== JSON.stringify(settings)) { settings = s; fb.setDoc(fb.doc(fs, 'config', 'labels'), s).catch(() => { }) } }, 800);
}
function applySettings(s) {
  if (!s) return; settings = s; if (document.activeElement?.closest?.('#v-labels')) return;
  $('school').value = s.school || ''; $('sheet').value = s.sheet ?? '0';
  if (s.c) { for (const k in SF) if (s[k] != null) $(SF[k]).value = s[k] } else fillSheet(s.sheet);
  $('sOX').value = s.ox || 0; $('sOY').value = s.oy || 0; drawPreview();
}
fillSheet(0);

/* ---------- admin ---------- */
function renderAdmin() {
  const adm = [...ADMINS, ...(admin && me?.email && !staffEmails.includes(me.email.toLowerCase()) ? [me.email.toLowerCase()] : [])];
  $('staffList').innerHTML = [...new Set(adm)].map(e => [e, true]).concat(staffEmails.filter(e => !adm.includes(e)).map(e => [e, false])).map(([e, a]) => `<li><span>${esc(e)}${a ? ' <span class="badge">管理者</span>' : ''}</span>${!a && admin ? `<button class="ghost" data-rm="${esc(e)}">外す</button>` : ''}</li>`).join('') || '<li class="who">まだいません</li>';
  $('staffNote').textContent = admin ? '' : '係のメンバーを変えられるのは管理者だけです。';
  $('staffAdd').disabled = !admin; $('staffEmail').disabled = !admin;
  const w = allRes.filter(r => r.state === 'waiting' || r.state === 'ready').sort((a, b) => a.at - b.at);
  $('resList').innerHTML = w.length ? w.map(r => `<li><span><b>${esc(r.title)}</b><br><span class="who">${esc(users[r.uid]?.name || '（名前未登録）')} ${esc(users[r.uid]?.klass || '')}</span></span><span class="who">${r.state === 'ready' ? '取り置き中・' + jdt(r.readyUntil) + 'まで' : '待っています'}</span></li>`).join('') : '<li class="who">予約はありません</li>';
}
async function setStaff(list) { try { await fb.setDoc(fb.doc(fs, 'config', 'staff'), { emails: list }); toast('係のメンバーを更新しました') } catch (e) { toast('更新できませんでした') } }
$('staffAdd').onclick = () => { const e = $('staffEmail').value.trim().toLowerCase(); if (!e || !e.includes('@')) return; if (!staffEmails.includes(e)) setStaff([...staffEmails, e]); $('staffEmail').value = '' };
$('staffList').addEventListener('click', e => { const x = e.target.dataset.rm; if (x) setStaff(staffEmails.filter(y => y !== x)) });
$('impBtn').onclick = () => { $('impIn').value = ''; $('impIn').click() };
$('impIn').addEventListener('change', async () => { const f = $('impIn').files[0]; if (!f) return; try { await importCatalog(JSON.parse(await f.text())) } catch (e) { $('impNote').textContent = '取り込めませんでした：' + (e.message || e) } });
$('impSite').onclick = async () => { try { await importCatalog(await (await fetch('catalog.json', { cache: 'no-store' })).json()) } catch (e) { $('impNote').textContent = '取り込めませんでした：' + (e.message || e) } };
async function importCatalog(c) {
  {
    const list = (c.books || []).filter(b => b && b.title), have = new Set(books.map(b => b.code)), add = list.filter(b => !have.has(b.code));
    $('impNote').textContent = `取り込み中… 0/${add.length}`;
    for (let i = 0; i < add.length; i += 400) {
      const bt = fb.writeBatch(fs);
      add.slice(i, i + 400).forEach((b, j) => bt.set(fb.doc(fb.collection(fs, 'books')), { title: String(b.title), author: String(b.author || ''), publisher: String(b.publisher || ''), genres: Array.isArray(b.genres) ? b.genres.map(String) : [], shelf: String(b.shelf || ''), year: String(b.year || ''), code: String(b.code || ''), note: '', status: 'in', due: '', borrower: '', holdFor: '', holdUntil: EPOCH(), hasPhoto: false, labeled: false, addedAt: Date.now() + i + j }));
      await bt.commit(); $('impNote').textContent = `取り込み中… ${Math.min(i + 400, add.length)}/${add.length}`;
    }
    $('impNote').textContent = `${add.length}冊を取り込みました（${list.length - add.length}冊は同じ番号があったのでとばしました）`;
  }
}
// 写真から読み取った本（new-books.json）。src が1冊ごとの目印なので、何回押しても増えない。
// 棚番号があとから届いたら、まだ棚が空の本にだけ入れる。
function planPhotoBooks(list, have) {
  const byId = new Map(have.map(b => [b.id, b])), nums = have.map(b => parseInt(b.code, 10)).filter(n => !isNaN(n));
  let n = nums.length ? Math.max(...nums) : 0; const add = [], shelf = [], seen = new Set();
  for (const b of list) {
    if (!b?.src || !b.title) continue;
    const id = 'photo-' + b.src; if (seen.has(id)) continue; seen.add(id);
    const old = byId.get(id);
    if (!old) add.push({ id, b, code: String(++n).padStart(6, '0') });
    else if (b.shelf && !old.shelf) shelf.push({ id, shelf: String(b.shelf) });
  }
  return { add, shelf };
}
$('impPhoto').onclick = async () => {
  const btn = $('impPhoto'), note = $('impPhotoNote'); btn.disabled = true; note.textContent = '確かめています…';
  try {
    const list = (await (await fetch('new-books.json?t=' + Date.now(), { cache: 'no-store' })).json()).books || [];
    const { add, shelf } = planPhotoBooks(list, books);
    const ops = [
      ...add.map(({ id, b, code }, i) => bt => bt.set(fb.doc(fs, 'books', id), { title: String(b.title), author: String(b.author || ''), publisher: String(b.publisher || ''), genres: (b.genres || []).map(String), shelf: String(b.shelf || ''), year: String(b.year || ''), code, note: '', status: 'in', due: '', borrower: '', holdFor: '', holdUntil: EPOCH(), hasPhoto: false, labeled: false, addedAt: Date.now() + i })),
      ...shelf.map(x => bt => bt.update(fb.doc(fs, 'books', x.id), { shelf: x.shelf }))
    ];
    for (let i = 0; i < ops.length; i += 400) { const bt = fb.writeBatch(fs); ops.slice(i, i + 400).forEach(f => f(bt)); await bt.commit() }
    note.textContent = !ops.length ? '新しく入れる本はありません。' : [add.length ? `${add.length}冊を追加しました（蔵書番号 ${add[0].code}〜${add[add.length - 1].code}）` : '', shelf.length ? `${shelf.length}冊に棚番号を入れました` : ''].filter(Boolean).join('。');
  } catch (e) { note.textContent = '取り込めませんでした：' + (e.message || e) }
  btn.disabled = false;
};
$('expBtn').onclick = () => {
  const out = { updated: today(), books: lbBooks().map(b => ({ code: b.code, title: b.title, author: b.author || '', publisher: b.publisher || '', genres: gensOf(b), shelf: b.shelf || '', year: b.year || '', note: b.note || '' })) };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' })); a.download = `loohcs-books_${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};

/* ---------- admin: usage per person ---------- */
function usageRows() {
  const t = today(), map = new Map();
  const get = (key, base) => map.get(key) || (map.set(key, { key, now: [], late: 0, total: 0, last: '', res: 0, hist: [], ...base }), map.get(key));
  for (const [uid, u] of Object.entries(users)) get(uid, { name: u.name || '（名前未登録）', email: u.email || '', self: true });
  for (const l of loans) {
    const r = l.uid ? get(l.uid, { name: l.name || '（名前未登録）', email: '', self: true }) : get('staff:' + norm(l.name), { name: l.name, email: '係が貸出', self: false });
    r.total++; r.hist.push(l); if (l.out > r.last) r.last = l.out;
    if (!l.returned) { r.now.push(l); if (l.due < t) r.late++ }
  }
  for (const x of allRes) if (x.state === 'waiting' || x.state === 'ready') { const r = map.get(x.uid); if (r) r.res++ }
  return [...map.values()];
}
let openUser = '';
function renderUsage() {
  if (!staff) return;
  const q = norm($('uq').value), so = $('uSort').value, t = today();
  let rows = usageRows().filter(r => !q || norm(r.name + ' ' + r.email).includes(q));
  const by = { now: (a, b) => b.now.length - a.now.length || b.total - a.total, late: (a, b) => b.late - a.late || b.now.length - a.now.length, total: (a, b) => b.total - a.total, name: (a, b) => a.name.localeCompare(b.name, 'ja') }[so];
  rows.sort((a, b) => by(a, b) || a.name.localeCompare(b.name, 'ja'));
  const nowAll = rows.reduce((n, r) => n + r.now.length, 0);
  $('uCount').textContent = `（${rows.length}人・いま${nowAll}冊貸出中）`;
  $('uTable').innerHTML = rows.length ? rows.map(r => `<tr><td><button type="button" class="linkbtn" data-u="${esc(r.key)}" aria-expanded="${openUser === r.key}" style="font-weight:700;color:inherit">${esc(r.name)}</button></td><td>${esc(r.email)}</td><td><b>${r.now.length}</b>冊</td><td>${r.late ? `<span class="late"><b>${r.late}</b>冊</span>` : '0'}</td><td>${r.total}冊</td><td>${r.res || ''}</td><td>${esc(r.last)}</td></tr>` +
    (openUser === r.key ? `<tr><td colspan="7" style="background:var(--soft,transparent)"><b>いま借りている本</b><ul class="ol">${r.now.length ? r.now.map(l => `<li class="${l.due < t ? 'late' : ''}"><span>${esc(l.title)} <span class="who">No.${esc(l.code)}</span></span><span class="due">${l.due < t ? '期限切れ ' : ''}${jd(l.due)}まで</span></li>`).join('') : '<li class="who">なし</li>'}</ul><b>これまでの記録</b><ul class="ol">${r.hist.sort((a, b) => b.at - a.at).slice(0, 30).map(l => `<li><span>${esc(l.title)}</span><span class="who">${esc(jd(l.out))}〜${l.returned ? esc(jd(l.returned)) : '貸出中'}</span></li>`).join('') || '<li class="who">なし</li>'}</ul></td></tr>` : '')).join('') : '<tr><td colspan="7" class="who">まだ利用者がいません</td></tr>';
  const cnt = new Map(); for (const l of loans) { const c = cnt.get(l.bookId) || { title: l.title, n: 0 }; c.n++; cnt.set(l.bookId, c) }
  const top = [...cnt.values()].sort((a, b) => b.n - a.n).slice(0, 10);
  $('topBooks').innerHTML = top.length ? top.map(x => `<li><span><b>${esc(x.title)}</b></span><span class="who">${x.n}回</span></li>`).join('') : '<li class="who">まだ記録がありません</li>';
}
$('uq').addEventListener('input', renderUsage);
$('uSort').addEventListener('change', renderUsage);
$('uTable').addEventListener('click', e => { const k = e.target.closest('[data-u]')?.dataset.u; if (k == null) return; openUser = openUser === k ? '' : k; renderUsage() });

/* ---------- ことばの切り替え ---------- */
function changeLang(l) {
  setLang(l); applyStatic();
  $('mapBtn').textContent = $('mapBox').hidden ? t('棚マップで探す') : t('棚マップを閉じる');
  const wasOpen = !$('ov').hidden && !$('md').dataset.lock; if (wasOpen) closeMd();
  renderAcct(); renderAll();
}
applyStatic();
$('mapBtn').textContent = t('棚マップで探す');

/* ---------- render all ---------- */
function renderAll() { stats(); genreOptions(); renderShelfMap(); renderFMap(); renderGrid(); if (me) renderMine(); if (staff) { renderRecent(); if (selected) renderSel(); lendSearch(); renderLbList(); drawPreview(); renderAdmin(); renderUsage() } }

/* ---------- boot ---------- */
function clearSubs() { unsub.forEach(f => { try { f() } catch (e) { } }); unsub = [] }
async function boot() {
  route(); renderGrid();
  if (!firebaseConfig) {   // 設定前：写しで見本表示
    banner('準備中：Firebase の設定がまだなので、見本として一覧だけ表示しています。');
    try { const c = await (await fetch('catalog.json', { cache: 'no-store' })).json(); books = c.books.map((b, i) => ({ id: 'c' + i, status: 'in', ...b })); renderAll(); route() } catch (e) { }
    return;
  }
  const [app, a, f] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`)
  ]);
  fb = { ...a, ...f };
  const fa = app.initializeApp(firebaseConfig);
  auth = a.getAuth(fa); fs = f.getFirestore(fa);
  a.setPersistence(auth, a.browserLocalPersistence).catch(() => { });   // 一度ログインしたら、同じ端末ではログインしたまま
  fb.onSnapshot(fb.collection(fs, 'books'), s => { books = s.docs.map(d => ({ id: d.id, ...d.data() })); banner(''); renderAll(); if (location.hash.startsWith('#book-')) route() }, () => banner('本の一覧を読み込めませんでした。'));
  fb.onAuthStateChanged(auth, async u => {
    clearSubs(); me = u; profile = null; staff = false; admin = false; myLoans = []; myRes = []; loans = []; allRes = []; users = {}; staffEmails = [];
    if (u) {
      const em = (u.email || '').toLowerCase(), verified = u.emailVerified;
      // 係かどうかはルールが決める：config/staff を読めたら係。表に名前がないのに読めたら管理者（管理者のメールはルールの中だけに書く）
      try { const s = await fb.getDoc(fb.doc(fs, 'config', 'staff')); staffEmails = s.exists() ? (s.data().emails || []) : []; staff = verified; admin = verified && (ADMINS.map(x => x.toLowerCase()).includes(em) || !staffEmails.includes(em)) } catch (e) { staff = false; admin = false }
      try { const p = await fb.getDoc(fb.doc(fs, 'users', u.uid)); profile = p.exists() ? p.data() : null } catch (e) { }
      unsub.push(fb.onSnapshot(fb.query(fb.collection(fs, 'loans'), fb.where('uid', '==', u.uid)), s => { myLoans = s.docs.map(d => ({ id: d.id, ...d.data() })); renderMine(); }, () => { }));
      unsub.push(fb.onSnapshot(fb.collection(fs, 'reservations'), s => { allRes = s.docs.map(d => ({ id: d.id, ...d.data() })); myRes = allRes.filter(r => r.uid === u.uid); renderMine(); if (staff) { renderAdmin(); renderUsage() } }, () => { }));
      if (staff) {
        unsub.push(fb.onSnapshot(fb.collection(fs, 'loans'), s => { loans = s.docs.map(d => ({ id: d.id, ...d.data() })); renderLoans(); renderUsage(); if (selected) renderSel() }, () => { }));
        unsub.push(fb.onSnapshot(fb.collection(fs, 'users'), s => { users = {}; s.docs.forEach(d => users[d.id] = d.data()); renderAdmin(); renderUsage() }, () => { }));
        unsub.push(fb.onSnapshot(fb.doc(fs, 'config', 'staff'), s => { staffEmails = s.exists() ? (s.data().emails || []) : []; renderAdmin() }, () => { }));
        unsub.push(fb.onSnapshot(fb.doc(fs, 'config', 'labels'), s => { if (s.exists()) applySettings(s.data()) }, () => { }));
      }
      if (!profile?.name) openProfile(true);
    }
    renderAcct(); renderAll(); route();
    let seen = '1'; try { seen = localStorage.getItem(WELCOME) } catch (e) { }
    if (!u && !seen && $('ov').hidden) openLogin(true);
  });
}
renderAcct();
boot().catch(e => banner('読み込みに失敗しました：' + (e.message || e)));
if (location.hostname === 'localhost') window.__cele = (k, i) => celebrate(k, books[i], { due: plus(LOAN_DAYS), next: false });
