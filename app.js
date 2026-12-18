(function () {
"use strict";
var store = window.MyFeedStore;
var $ = function (s, r) { return (r || document).querySelector(s); };
var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
var I = function (d) { return '<svg viewBox="0 0 24 24">' + d + '</svg>'; };
var ICON = {
  home: I('<path d="M3.5 11 12 3.8l8.5 7.2V20a.5.5 0 0 1-.5.5h-5v-6h-6v6H4a.5.5 0 0 1-.5-.5z"/>'),
  search: I('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'),
  plus: I('<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><path d="M12 8v8M8 12h8"/>'),
  user: I('<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5"/>'),
  repost: I('<path d="M17 3.5 20.5 7 17 10.5"/><path d="M3.5 11V9.5A2.5 2.5 0 0 1 6 7h14.5"/><path d="M7 20.5 3.5 17 7 13.5"/><path d="M20.5 13v1.5A2.5 2.5 0 0 1 18 17H3.5"/>'),
  link: I('<path d="M14 4h6v6"/><path d="M20 4 10.5 13.5"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>'),
  back: I('<path d="m15 5-7 7 7 7"/>'),
  gear: I('<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>'),
  trash: I('<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>'),
  grid: I('<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>'),
  share: I('<path d="M21 3.5 10.5 14"/><path d="M21 3.5 14.5 20.5l-4-6.5-6.5-4z"/>'),
  like: I('<path d="M7 10.5v9.5H4.5a1 1 0 0 1-1-1v-7.5a1 1 0 0 1 1-1H7z"/><path d="M7 10.5 11 3.5a2 2 0 0 1 2 2V9h5.2a2 2 0 0 1 2 2.4l-1.2 6.5a2 2 0 0 1-2 1.6H7"/>'),
  dislike: I('<path d="M17 13.5V4h2.5a1 1 0 0 1 1 1v7.5a1 1 0 0 1-1 1H17z"/><path d="M17 13.5 13 20.5a2 2 0 0 1-2-2V15H5.8a2 2 0 0 1-2-2.4l1.2-6.5a2 2 0 0 1 2-1.6H17"/>'),
  bookmark: I('<path d="M6.5 3.5h11a1 1 0 0 1 1 1V21l-6.5-4.6L5.5 21V4.5a1 1 0 0 1 1-1z"/>'),
  more: '<svg viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
  plus2: I('<path d="M12 4.5v15M4.5 12h15"/>'),
  multi: I('<rect x="8" y="3.5" width="12.5" height="12.5" rx="2"/><path d="M4.5 8v10a2 2 0 0 0 2 2h10"/>')
};
var feed = null, TOPIC = {}, GROUPS = [], feedItems = [], own = [], reps = [], repSet = {}, ownUrls = {};
var react = {};   /* item_id -> 1(좋아요) | -1(싫어요) */
try { react = JSON.parse(localStorage.getItem("mf_react") || "{}") || {}; } catch (e) { react = {}; }
function reactSaveLocal() { try { localStorage.setItem("mf_react", JSON.stringify(react)); } catch (e) {} }
function loadReactions() {
  if (!store.reactions) return Promise.resolve();
  return store.reactions.list().then(function (rows) {
    if (!rows) return;
    react = {}; rows.forEach(function (r) { react[r.item_id] = r.value; }); reactSaveLocal();
  }).catch(function () {});
}
var st = { tab: "home", topic: null, newOnly: false, q: "", ptab: "posts", draft: { files: [], topic: "", caption: "" }, scroll: {} };
var prevVisit = 0;

/* ---------- util ---------- */
function toast(m) { var t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2200); }
function ago(iso) {
  var d = new Date(iso), s = (Date.now() - d.getTime()) / 1000;
  if (s < 90) return "방금"; if (s < 3600) return Math.floor(s / 60) + "분 전"; if (s < 86400) return Math.floor(s / 3600) + "시간 전";
  if (s < 86400 * 7) return Math.floor(s / 86400) + "일 전"; return (d.getMonth() + 1) + "월 " + d.getDate() + "일";
}
function b2u(b) { var s = atob(b), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
function decrypt(env, pw) {
  var enc = new TextEncoder();
  return crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveKey"]).then(function (km) {
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt: b2u(env.salt), iterations: env.iter, hash: "SHA-256" }, km, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  }).then(function (key) { return crypto.subtle.decrypt({ name: "AES-GCM", iv: b2u(env.iv) }, key, b2u(env.ct)); })
    .then(function (pt) { return JSON.parse(new TextDecoder().decode(pt)); });
}
function compress(file, max, q) {
  max = max || 1600; q = q || 0.82;
  return new Promise(function (res, rej) {
    var u = URL.createObjectURL(file), im = new Image();
    im.onload = function () {
      var w = im.naturalWidth, h = im.naturalHeight, s = Math.min(1, max / Math.max(w, h)); w = Math.round(w * s); h = Math.round(h * s);
      var c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(im, 0, 0, w, h);
      c.toBlob(function (b) { URL.revokeObjectURL(u); b ? res(b) : rej(new Error("변환 실패")); }, "image/jpeg", q);
    };
    im.onerror = function () { URL.revokeObjectURL(u); rej(new Error("사진을 열 수 없어요")); };
    im.src = u;
  });
}
function topicName(slug) { return slug && TOPIC[slug] ? TOPIC[slug].name : "내 글"; }
function isNew(it) { return !it.own && it.added_at && new Date(it.added_at).getTime() > prevVisit; }

/* ---------- 데이터 ---------- */
var profile = (function () { try { return JSON.parse(localStorage.getItem("mf_profile") || "null") || {}; } catch (e) { return {}; } })(), avatarUrl = null;
function loadProfile() {
  if (!store.profile) return Promise.resolve();
  return store.profile.get().then(function (p) {
    profile = p || {}; trayApplyServer();
    if (profile.avatar_path) return store.images.url(profile.avatar_path).then(function (u) { avatarUrl = u; });
    avatarUrl = null;
  }).catch(function () {});
}
function ownToItem(p) {
  return { id: p.id, kind: "own", own: true, topic: p.topic || "", title: "", summary: p.caption || "", source: "연섭", url: "", image: null,
    images: (p.image_ids || []).map(function (i) { return ownUrls[i]; }).filter(Boolean), published_at: p.created_at, raw: p };
}
function loadOwn() {
  return Promise.all([store.posts.list(), store.reposts.list()]).then(function (r) {
    own = r[0]; reps = r[1]; repSet = {}; reps.forEach(function (x) { repSet[x.id] = 1; });
    var ids = []; own.forEach(function (p) { (p.image_ids || []).forEach(function (i) { ids.push(i); }); });
    return Promise.all(ids.map(function (i) { return store.images.url(i).then(function (u) { ownUrls[i] = u; }); }));
  });
}
function homeItems() {
  var o = own.map(ownToItem), out = feedItems.filter(function (f) { return react[f.id] !== -1; });
  o.forEach(function (p) {
    var idx = out.findIndex(function (f) { return new Date(f.published_at) < new Date(p.published_at); });
    if (idx < 0) out.push(p); else out.splice(idx, 0, p);
  });
  return out;
}

/* ---------- 카드 ---------- */
function srcName(it) {
  var s = String(it.source || "").replace(/^YouTube · /, "").trim();
  if (/^https?:/.test(s) || !s) { try { s = new URL(it.url).hostname.replace(/^www\./, "").split(".")[0]; s = s.charAt(0).toUpperCase() + s.slice(1); } catch (e) { s = "MYFEED"; } }
  return s;
}
function stripSrc(title, src) {
  title = (title || "").trim(); src = (src || "").trim();
  if (!title || !src) return title;
  var low = title.toLowerCase(), sl = src.toLowerCase();
  if (low.indexOf(sl) === 0 && title.length > src.length + 3) { var rest = title.slice(src.length).replace(/^[\s:|\-–—·]+/, ""); if (rest.length >= 4) title = rest; }
  var m = title.match(/^(.*\S)\s+[-|–]\s+([^-|–]{2,40})$/);
  if (m && (m[2].trim().toLowerCase() === sl || sl.indexOf(m[2].trim().toLowerCase()) >= 0)) title = m[1];
  return title;
}
function paras(s) {
  var parts = String(s == null ? "" : s).replace(/\r\n?/g, "\n").split(/\n\s*\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
  if (parts.length < 2) return esc(s);
  return parts.map(function (x) { return '<span class="para">' + esc(x).replace(/\n/g, "<br>") + "</span>"; }).join("");
}
function bodyTexts(it) {
  var ko = it.body_ex || it.excerpt_ko || it.summary_ko || (it.excerpt && it.lang === "ko" ? it.excerpt : "") || it.summary;
  var orig = it.excerpt || it.summary;
  return { ko: ko, orig: orig };
}
function cardHTML(it, opts) {
  opts = opts || {};
  var tn = topicName(it.topic), src0 = srcName(it), title = stripSrc(it.title_ex || it.title_ko || it.title, src0), summary = bodyTexts(it).ko, ex = !!it.body_ex;
  var src = it.own ? (profile.display_name || srcName(it)) : srcName(it), init = src.charAt(0).toUpperCase();
  var h = '<article class="post" data-id="' + esc(it.id) + '">';
  h += '<div class="ph"><div class="av">' + (it.own && avatarUrl ? '<img src="' + esc(avatarUrl) + '" alt="">' : esc(init)) + '</div><div class="t"><b>' + esc(src) + (isNew(it) ? '<i class="new-dot" title="새 글"></i>' : '') + '</b><small>' + esc(tn) + (ex ? '<span class="extag"> · 쉽게 풀어보기</span>' : '') + '</small></div><button class="mn" data-act="menu" data-id="' + esc(it.id) + '" aria-label="더보기">' + ICON.more + '</button></div>';
  if (it.own && it.images && it.images.length) {
    if (it.images.length > 1) {
      h += '<div class="media a11"><div class="carousel" style="height:100%">' + it.images.map(function (u) { return '<div><img src="' + u + '" alt=""></div>'; }).join("") + '</div><span class="count">1/' + it.images.length + '</span></div>';
    } else h += '<div class="media a11"><img src="' + it.images[0] + '" alt=""></div>';
  } else if (it.kind === "card" || (it.own && !(it.images && it.images.length))) {
    h += '<div class="tile"><small>' + esc(tn) + '</small>' + (title ? '<strong>' + esc(title) + '</strong>' : '') + '</div>';
  } else if (it.image) {
    h += '<div class="media ' + (it.kind === "video" ? "a169" : "a43") + '"><img loading="lazy" referrerpolicy="no-referrer" src="' + esc(it.image) + '" alt="" onerror="this.parentNode.remove()"></div>';
  }
  h += '<div class="acts">';
  if (!it.own) {
    h += '<button data-act="repost" data-id="' + esc(it.id) + '" class="' + (repSet[it.id] ? "on" : "") + '" aria-label="리포스트">' + ICON.repost + '</button>';
    h += '<button data-act="share" data-id="' + esc(it.id) + '" aria-label="공유">' + ICON.share + '</button>';
    h += '<button data-act="like" data-id="' + esc(it.id) + '" class="rx' + (react[it.id] === 1 ? " on" : "") + '" aria-label="좋아요" aria-pressed="' + (react[it.id] === 1) + '">' + ICON.like + '</button>';
    h += '<button data-act="dislike" data-id="' + esc(it.id) + '" class="rx' + (react[it.id] === -1 ? " on" : "") + '" aria-label="싫어요" aria-pressed="' + (react[it.id] === -1) + '">' + ICON.dislike + '</button>';
  }
  h += '<span class="sp"></span>';
  if (it.own) h += '<button data-act="del" data-id="' + esc(it.id) + '" aria-label="삭제">' + ICON.trash + '</button>';
  else h += '<button data-act="repost" data-id="' + esc(it.id) + '" class="bm ' + (repSet[it.id] ? "on" : "") + '" aria-label="저장">' + ICON.bookmark + '</button>';
  h += '</div><div class="when">' + ago(it.published_at) + '</div><div class="cap">';
  if (it.own) { if (summary) h += '<p class="bd"><b class="cn">' + esc(src) + '</b> ' + paras(summary) + '</p>'; }
  else {
    if (it.kind !== "card" && title) h += '<div class="ttl"><span class="tt">' + esc(title) + '</span></div>';
    if (summary) {
      var long = summary.length > (it.excerpt || it.excerpt_ko ? 230 : 170) && !opts.full && it.kind !== "card" && !ex;
      h += '<p class="bd ' + (long ? "clamp" : "") + '">' + (it.kind === "card" ? '<b class="cn">' + esc(src) + '</b> ' : '') + paras(summary) + '</p>' + (long ? '<button class="more" data-act="more">더 보기</button>' : '');
    }
    if (it.title_ko || it.summary_ko || it.excerpt_ko || it.body_ex) h += '<div class="tog"><button data-act="orig" data-id="' + esc(it.id) + '">원문 보기</button></div>';
    else if (!it.own && it.lang && it.lang !== "ko" && it.kind !== "card" && !/[가-힣]/.test(it.title)) h += '<div class="tog pend">번역 준비 중</div>';
    if (it.url) h += '<a class="src" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer">출처 열기 ↗</a>';
  }
  return h + '</div></article>';
}
function secHTML(m) { return '<div class="sec"><b>' + esc(m.__h) + '</b><small>' + esc(m.sub || "") + ' ' + m.n + '편</small></div>'; }

/* ---------- 홈 ---------- */
/* ---------- 마이 트레이 ---------- */
var tray = (function () { try { return JSON.parse(localStorage.getItem("mf_tray") || "null") || {}; } catch (e) { return {}; } })();
tray.hidden = tray.hidden || []; tray.added = tray.added || [];
var trayEdit = false;
var TRAY_EXTRA = [{ id: "src:jens", name: "Jens Larsen", img: "jens", src: /jens ?larsen/i }, { id: "src:newsnjoy", name: "뉴스앤조이", img: "newsnjoy", src: /뉴스앤조이/ }];
function traySave() {
  try { localStorage.setItem("mf_tray", JSON.stringify(tray)); } catch (e) {}
  if (store.profile && store.auth && store.auth.user()) store.profile.save({ display_name: profile.display_name || "", bio: profile.bio || "", avatar_path: profile.avatar_path || null, tray: tray }).catch(function () {});
}
function trayApplyServer() { if (profile && profile.tray && (profile.tray.hidden || profile.tray.added)) { tray = { hidden: profile.tray.hidden || [], added: profile.tray.added || [] }; try { localStorage.setItem("mf_tray", JSON.stringify(tray)); } catch (e) {} } }
function trayMatch(it, id) {
  if (!id) return true;
  if (id === "src:jens") return /jens ?larsen/i.test(it.source || "");
  if (id === "src:newsnjoy") return /뉴스앤조이/.test(it.source || "");
  if (id.indexOf("custom:") === 0) {
    var t = tray.added.filter(function (x) { return x.id === id; })[0]; if (!t) return false;
    var q = t.name.toLowerCase();
    return ((it.title || "") + " " + (it.title_ko || "") + " " + (it.summary || "") + " " + (it.summary_ko || "") + " " + (it.body_ex || "") + " " + (it.source || "") + " " + topicName(it.topic)).toLowerCase().indexOf(q) >= 0;
  }
  return it.topic === id;
}
function trayImg(key, name) {
  return '<img class="timg" src="tray/' + esc(key) + '.webp" alt="" loading="lazy" onerror="this.outerHTML=\'<span class=&quot;tfall&quot;>' + esc((name || "?").charAt(0)) + '</span>\'">';
}
function storiesHTML(items) {
  var nw = {};
  items.forEach(function (i) { if (isNew(i)) nw[i.topic] = 1; });
  var list = [{ id: "", name: "전체", img: "all" }];
  GROUPS.forEach(function (g) { if (g.id === "mytray") return; g.topics.forEach(function (t) { list.push({ id: t.id, name: t.name, img: t.id }); }); });
  TRAY_EXTRA.forEach(function (x) { list.push({ id: x.id, name: x.name, img: x.img }); });
  tray.added.forEach(function (x) { list.push({ id: x.id, name: x.name, img: x.id, custom: true }); });
  var h = '<div class="tray-h"><b>마이 트레이</b><button data-act="tray-edit">' + (trayEdit ? "완료" : "편집") + '</button></div>';
  h += '<div class="stories' + (trayEdit ? " edit" : "") + '">';
  list.forEach(function (t) {
    var hidden = t.id && tray.hidden.indexOf(t.id) >= 0;
    if (hidden && !trayEdit) return;
    if (!trayEdit && t.id && !t.custom && !items.some(function (i) { return trayMatch(i, t.id); })) return;
    var on = (st.topic || "") === t.id;
    h += '<button class="story ' + (on ? "on" : (t.id && nw[t.id] ? "new" : "")) + (hidden ? " hid" : "") + '" data-act="story" data-topic="' + esc(t.id) + '"><div class="ring"><div class="in">' + trayImg(t.img, t.name) + '</div></div>' +
      (trayEdit && t.id ? '<span class="tminus" data-act="tray-del" data-topic="' + esc(t.id) + '" aria-label="' + (hidden ? "다시 보이기" : "빼기") + '">' + (hidden ? "+" : "−") + '</span>' : '') +
      '<div class="nm">' + esc(t.name) + '</div></button>';
  });
  if (trayEdit) h += '<button class="story add" data-act="tray-add"><div class="ring"><div class="in"><span class="tplus">+</span></div></div><div class="nm">주제 추가</div></button>';
  return h + '</div>';
}

/* ---------- 본 글 기록 (localStorage mf_seen) ---------- */
var seenMap = (function () { try { return JSON.parse(localStorage.getItem("mf_seen") || "{}") || {}; } catch (e) { return {}; } })();
var seenSnap = Object.assign({}, seenMap);   // 이번 방문 시작 때의 기록으로 순서를 정함(보는 동안 순서가 바뀌지 않게)
function seenSave() { try { var ks = Object.keys(seenMap); if (ks.length > 3000) { ks.sort(function (a, b) { return seenMap[a] - seenMap[b]; }).slice(0, ks.length - 3000).forEach(function (k) { delete seenMap[k]; }); } localStorage.setItem("mf_seen", JSON.stringify(seenMap)); } catch (e) {} }
function wasSeen(it) { return !it.own && !!seenSnap[it.id]; }
function mixTopics(list) {
  var out = [], pool = list.slice();
  while (pool.length) {
    var pick = 0;
    for (var i = 0; i < Math.min(pool.length, 12); i++) {
      var t = pool[i].topic, bad = out.slice(-2).some(function (o) { return o.topic === t; });
      if (!bad) { pick = i; break; }
    }
    out.push(pool.splice(pick, 1)[0]);
  }
  return out;
}
function freshOrder(list) {
  var byNew = function (a, b) { return new Date(b.published_at) - new Date(a.published_at); };
  var un = list.filter(function (i) { return !wasSeen(i); }).sort(byNew), sn = list.filter(wasSeen).sort(byNew);
  return mixTopics(un).concat(mixTopics(sn));
}
var seenTimers = {}, seenIO = null;
function watchSeen(root) {
  if (!("IntersectionObserver" in window)) return;
  if (!seenIO) seenIO = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var id = e.target.dataset.id; if (!id) return;
      var visOK = e.isIntersecting && e.intersectionRect.height >= Math.min(e.boundingClientRect.height * 0.5, window.innerHeight * 0.4); if (visOK) { if (!seenTimers[id]) seenTimers[id] = setTimeout(function () { delete seenTimers[id]; if (!seenMap[id]) { seenMap[id] = Date.now(); seenSave(); } }, 1000); }
      else if (seenTimers[id]) { clearTimeout(seenTimers[id]); delete seenTimers[id]; }
    });
  }, { threshold: [0, 0.5] });
  root.querySelectorAll(".post[data-id]:not([data-sw])").forEach(function (p) { p.setAttribute("data-sw", 1); seenIO.observe(p); });
}

function renderHome() {
  var all = homeItems(), list = shuffled(freshOrder(all.filter(function (i) { return trayMatch(i, st.topic) && (!st.newOnly || isNew(i)); })));
  var nNew = all.filter(isNew).length, pill = $("#newOnly");
  pill.hidden = !nNew; pill.textContent = "새 글 " + nNew + "개"; pill.className = "pill";
  var v = $("#view"); v.innerHTML = storiesHTML(all) + '<div id="list"></div><div id="sentinel"></div>';
  var n = 0, L = $("#list");
  if (!list.length) { L.innerHTML = '<div class="empty">보여 드릴 글이 아직 없어요.</div>'; return; }
  var today = ((feed && feed.generated_at) || "").slice(0, 10);
  var isTx = function (i) { return i.body_ex && i.ex_date === today && !wasSeen(i); };
  var tx = list.filter(isTx).slice(0, 6), txIds = {}; tx.forEach(function (i) { txIds[i.id] = 1; }); var rest = list.filter(function (i) { return !txIds[i.id]; });
  var seq = tx.length ? [{ __h: "오늘의 풀이", sub: "쉽게 풀어보기", n: tx.length }].concat(tx, rest.length ? [{ __h: "피드", sub: "", n: rest.length }] : [], rest) : list;
  function more() { var chunk = seq.slice(n, n + 8); n += chunk.length; L.insertAdjacentHTML("beforeend", chunk.map(function (i) { return i.__h ? secHTML(i) : cardHTML(i); }).join("")); wireCarousels(L); watchSeen(L); }
  more();
  var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting && n < seq.length) more(); }, { rootMargin: "800px" });
  io.observe($("#sentinel"));
  var s = $(".story.on"); if (s && st.topic) s.scrollIntoView({ inline: "center", block: "nearest" });
}
function wireCarousels(root) {
  root.querySelectorAll(".carousel:not([data-w])").forEach(function (c) {
    c.setAttribute("data-w", 1);
    c.addEventListener("scroll", function () { var i = Math.round(c.scrollLeft / c.clientWidth) + 1, k = c.parentNode.querySelector(".count"); if (k) k.textContent = i + "/" + c.children.length; });
  });
}
/* ---------- 검색 ---------- */
function renderSearch() {
  var all = homeItems(), v = $("#view");
  v.innerHTML = '<div class="searchbox"><input id="q" type="search" placeholder="주제·제목·출처 검색" value="' + esc(st.q) + '"></div><div id="sres"></div>';
  function draw() {
    var q = st.q.trim().toLowerCase(), R = $("#sres");
    if (!q) {
      var cnt = {}; all.forEach(function (i) { cnt[i.topic] = (cnt[i.topic] || 0) + 1; });
      var latest = all.slice().sort(function (a, b) { return new Date(b.published_at) - new Date(a.published_at); }).slice(0, 40);
      R.innerHTML = GROUPS.map(function (g) {
        return '<div class="grp"><h3>' + esc(g.name) + '</h3><div class="chips">' + g.topics.map(function (t) { return '<button class="chip" data-act="goto" data-topic="' + t.id + '">' + esc(t.name) + '<small>' + (cnt[t.id] || 0) + '</small></button>'; }).join("") + '</div></div>';
      }).join("") + '<div class="sec"><b>최신글</b><small>새 글부터 ' + latest.length + '편</small></div><div id="latest">' + latest.map(function (i) { return cardHTML(i); }).join("") + '</div>';
      wireCarousels(R);
    } else {
      var hits = all.filter(function (i) { return ((i.title_ex || "") + " " + (i.body_ex || "") + " " + (i.title_ko || "") + " " + (i.title || "") + " " + (i.summary_ko || "") + " " + (i.summary || "") + " " + i.source + " " + topicName(i.topic)).toLowerCase().indexOf(q) >= 0; }).slice(0, 30);
      R.innerHTML = hits.length ? hits.map(function (i) { return cardHTML(i); }).join("") : '<div class="empty">검색 결과가 없어요.</div>';
      wireCarousels(R);
    }
  }
  $("#q").addEventListener("input", function (e) { st.q = e.target.value; draw(); });
  draw();
}

/* ---------- 올리기 ---------- */
function topicOptions(sel) {
  return '<option value="">주제 없음 (내 글)</option>' + GROUPS.map(function (g) { return '<optgroup label="' + esc(g.name) + '">' + g.topics.map(function (t) { return '<option value="' + t.id + '"' + (sel === t.id ? " selected" : "") + '>' + esc(t.name) + '</option>'; }).join("") + '</optgroup>'; }).join("");
}
function renderCreate() {
  var d = st.draft, v = $("#view");
  v.innerHTML = '<div class="form"><h2>새 게시물</h2><div class="pick" id="pick">' +
    '<label class="add"><input type="file" id="file" accept="image/*" multiple hidden>' + ICON.plus + '</label>' +
    d.files.map(function (f, i) { return '<div class="th"><img src="' + f.url + '" alt=""><button data-act="rmfile" data-i="' + i + '">×</button></div>'; }).join("") + '</div>' +
    '<textarea id="cap" placeholder="목사님, 오늘 남기고 싶은 생각을 적어 보세요">' + esc(d.caption) + '</textarea>' +
    '<select id="tp">' + topicOptions(d.topic) + '</select>' +
    '<button class="btn solid" id="post">올리기</button><p class="note">사진은 올리기 전에 자동으로 줄여서(긴 변 1600px) 저장해요. 저장 위치: ' + esc(store.name) + '. 내 계정 → 설정에서 백업할 수 있어요.</p></div>';
  $("#file").addEventListener("change", function (e) {
    var fs = Array.prototype.slice.call(e.target.files); if (!fs.length) return;
    toast("사진을 줄이는 중…");
    Promise.all(fs.map(function (f) { return compress(f); })).then(function (bs) {
      bs.forEach(function (b) { d.files.push({ blob: b, url: URL.createObjectURL(b) }); });
      d.caption = $("#cap").value; d.topic = $("#tp").value; renderCreate();
    }).catch(function (err) { toast(err.message); });
  });
  $("#cap").addEventListener("input", function (e) { d.caption = e.target.value; });
  $("#tp").addEventListener("change", function (e) { d.topic = e.target.value; });
  $("#post").addEventListener("click", function () {
    d.caption = $("#cap").value.trim();
    if (!d.files.length && !d.caption) { toast("사진이나 글을 넣어 주세요"); return; }
    $("#post").disabled = true;
    Promise.all(d.files.map(function (f) { return store.images.put(f.blob); })).then(function (ids) {
      return store.posts.add({ topic: d.topic, caption: d.caption, image_ids: ids });
    }).then(function () { d.files.forEach(function (f) { URL.revokeObjectURL(f.url); }); st.draft = { files: [], topic: "", caption: "" }; return loadOwn(); })
      .then(function () { toast("올렸어요"); st.topic = null; setTab("home"); })
      .catch(function (err) { toast("저장 실패: " + err.message); $("#post").disabled = false; });
  });
}

/* ---------- 내 계정 ---------- */
function authBlock() {
  var a = store.auth; if (!a) return '';
  var u = a.user();
  if (u) return '<div class="authbox"><span>● 서버에 자동 저장 중 · ' + esc(u.email) + '</span></div>';
  return '<div class="authbox"><p><b>로그인</b><br><small>로그인하면 게시물과 리포스트가 서버에 자동 저장돼요. 이 기기에서는 한 번만 로그인하면 됩니다.</small></p>' +
    '<input id="authEmail" type="email" autocapitalize="off" autocomplete="email" placeholder="이메일" value="' + esc(st.authEmail || "") + '">' +
    '<input id="authPass" type="password" autocomplete="current-password" placeholder="비밀번호">' +
    '<div class="row"><button class="btn solid" data-act="auth-login">로그인</button></div></div>';
}
function tileHTML(kind, x) {
  var it = kind === "posts" ? ownToItem(x) : x.item, img = kind === "posts" ? (it.images && it.images[0]) : it.image, multi = kind === "posts" && it.images && it.images.length > 1;
  var txt = kind === "posts" ? it.summary : (it.title_ko || it.title);
  return '<button class="gt" data-act="open" data-kind="' + kind + '" data-id="' + esc(x.id) + '">' + (img ? '<img src="' + esc(img) + '" referrerpolicy="no-referrer" alt="" onerror="this.remove()">' : esc((txt || "").slice(0, 46))) + (multi ? '<span class="multi">' + ICON.multi + '</span>' : '') + '</button>';
}
function renderMe() {
  var v = $("#view"), list = st.ptab === "posts" ? own : reps;
  var pn = profile.display_name || "연섭";
  v.innerHTML = '<div class="prof"><button class="big" data-act="prof-edit" aria-label="프로필 편집">' + (avatarUrl ? '<img src="' + esc(avatarUrl) + '" alt="">' : esc(pn)) + '</button><div class="stats"><div><b>' + own.length + '</b><span>게시물</span></div><div><b>' + reps.length + '</b><span>리포스트</span></div></div></div>' +
    '<div class="pname"><b>' + esc(pn) + '</b><div class="pbio">' + esc(profile.bio || "MYFEED · 목사님의 관심사 모음").replace(/\n/g, "<br>") + '</div></div>' +
    '<div class="pbtns"><button class="btn" data-act="prof-edit">프로필 편집</button><button class="btn" data-act="settings">설정 · 백업</button><button class="btn solid" data-act="newpost">새 게시물</button></div>' +
    authBlock() +
    '<div class="ptabs"><button data-act="ptab" data-p="posts" class="' + (st.ptab === "posts" ? "on" : "") + '">내 게시물</button><button data-act="ptab" data-p="reposts" class="' + (st.ptab === "reposts" ? "on" : "") + '">리포스트</button></div>' +
    (list.length ? '<div class="grid">' + list.map(function (x) { return tileHTML(st.ptab, x); }).join("") + '</div>' : '<div class="empty">' + (st.ptab === "posts" ? "아직 올린 게시물이 없어요.<br>가운데 + 탭에서 사진과 글을 올려 보세요." : "마음에 드는 카드의 ↻ 버튼을 누르면 여기에 모여요.") + '</div>');
}

function trayAdd() {
  var name = prompt("마이 트레이에 추가할 주제 이름을 적어 주세요.");
  if (!name || !name.trim()) return;
  name = name.trim().slice(0, 30);
  var id = "custom:" + name.toLowerCase().replace(/\s+/g, "-");
  if (!tray.added.some(function (x) { return x.id === id; })) tray.added.push({ id: id, name: name, added_at: new Date().toISOString() });
  var k = tray.hidden.indexOf(id); if (k >= 0) tray.hidden.splice(k, 1);
  traySave(); renderHome(); toast("마이 트레이에 ‘" + name + "’ 주제를 추가했어요. 다음 업데이트부터 이 주제의 글도 모읍니다.");
}
(function () {
  var t = null, sx = 0, sy = 0;
  document.addEventListener("touchstart", function (e) {
    var st2 = e.target.closest(".stories .story"); if (!st2 || trayEdit) return;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
    t = setTimeout(function () { t = null; trayEdit = true; renderHome(); }, 550);
  }, { passive: true });
  document.addEventListener("touchmove", function (e) { if (t && (Math.abs(e.touches[0].clientX - sx) > 8 || Math.abs(e.touches[0].clientY - sy) > 8)) { clearTimeout(t); t = null; } }, { passive: true });
  ["touchend", "touchcancel"].forEach(function (n) { document.addEventListener(n, function () { if (t) { clearTimeout(t); t = null; } }, { passive: true }); });
  document.addEventListener("contextmenu", function (e) { if (e.target.closest(".stories")) e.preventDefault(); });
})();

/* ---------- 프로필 편집 ---------- */
var profDraft = null;
function openProfileEdit() {
  profDraft = { display_name: profile.display_name || "", bio: profile.bio || "", avatar_path: profile.avatar_path || null, blob: null, preview: avatarUrl };
  openOverlay("프로필 편집", '<div class="pedit">' +
    '<button class="big pav" data-act="prof-photo" aria-label="사진 바꾸기">' + (profDraft.preview ? '<img src="' + esc(profDraft.preview) + '" alt="">' : esc(profDraft.display_name || "연섭")) + '</button>' +
    '<button class="lnk" data-act="prof-photo">사진 바꾸기</button><input id="profFile" type="file" accept="image/*" hidden>' +
    '<label>이름</label><input id="profName" maxlength="40" value="' + esc(profDraft.display_name) + '" placeholder="연섭">' +
    '<label>소개</label><textarea id="profBio" maxlength="300" rows="4" placeholder="나를 소개하는 글">' + esc(profDraft.bio) + '</textarea>' +
    '<button class="btn solid" data-act="prof-save">저장</button></div>');
  $("#profFile").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    compress(f, 480, 0.85).then(function (b) { profDraft.blob = b; profDraft.preview = URL.createObjectURL(b); $(".pav").innerHTML = '<img src="' + profDraft.preview + '" alt="">'; }).catch(function (er) { toast(er.message); });
  });
}
function saveProfile(btn) {
  btn.disabled = true;
  var p = { display_name: $("#profName").value.trim(), bio: $("#profBio").value.trim(), avatar_path: profDraft.avatar_path };
  (profDraft.blob ? store.images.put(profDraft.blob) : Promise.resolve(null)).then(function (path) {
    if (path) p.avatar_path = path;
    p.tray = tray; return store.profile.save(p);
  }).then(function () { return loadProfile(); }).then(function () { closeOverlay(); renderMe(); toast("프로필을 저장했어요"); })
    .catch(function (e) { btn.disabled = false; toast("저장 실패: " + e.message); });
}

/* ---------- 당겨서 섞기 ---------- */
var shuf = [], shufN = 0, ptr = { y0: 0, x0: 0, on: false, pull: 0 };
function shuffled(list) {
  if (!shufN) return list;
  var rank = {}; shuf.forEach(function (id, i) { rank[id] = i; });
  return list.map(function (x, i) { return [x, i]; }).sort(function (a, b) {
    var ra = rank[a[0].id], rb = rank[b[0].id];
    if (ra === undefined && rb === undefined) return a[1] - b[1];
    if (ra === undefined) return 1; if (rb === undefined) return -1;
    return ra - rb;
  }).map(function (p) { return p[0]; });
}
function doShuffle() {
  var all = homeItems().filter(function (i) { return trayMatch(i, st.topic) && (!st.newOnly || isNew(i)); });
  // 주제별로 나눈 뒤 각 주제 안을 섞고, 원래 순서의 주제 배열에 다시 끼워 넣어 주제 섞임을 유지
  var by = {}, order = [];
  all.forEach(function (i) { var k = i.topic || "_"; if (!by[k]) { by[k] = []; order.push(k); } by[k].push(i.id); });
  Object.keys(by).forEach(function (k) { var a = by[k]; for (var j = a.length - 1; j > 0; j--) { var r = Math.floor(Math.random() * (j + 1)); var t = a[j]; a[j] = a[r]; a[r] = t; } });
  var out = [], last = null;
  all.forEach(function (i) {
    var k = i.topic || "_";
    if (k === last && order.length > 1) { var alt = order.filter(function (o) { return o !== k && by[o].length; })[0]; if (alt) k = alt; }
    if (!by[k].length) k = order.filter(function (o) { return by[o].length; })[0];
    if (k === undefined) return;
    out.push(by[k].shift()); last = k;
  });
  shuf = out.filter(function (id) { return !seenSnap[id]; }).concat(out.filter(function (id) { return !!seenSnap[id]; })); shufN++;
}
function ptrEl() { var e = $("#ptr"); if (!e) { e = document.createElement("div"); e.id = "ptr"; e.innerHTML = '<i></i>'; document.body.appendChild(e); } return e; }
document.addEventListener("touchstart", function (e) {
  ptr.on = st.tab === "home" && !$("#app").hidden && $("#overlay").hidden && (window.scrollY || 0) <= 0 && e.touches.length === 1 && !e.target.closest(".stories,.carousel,.pick");
  if (ptr.on) { ptr.y0 = e.touches[0].clientY; ptr.x0 = e.touches[0].clientX; ptr.pull = 0; }
}, { passive: true });
document.addEventListener("touchmove", function (e) {
  if (!ptr.on) return;
  var dy = e.touches[0].clientY - ptr.y0, dx = Math.abs(e.touches[0].clientX - ptr.x0);
  if ((window.scrollY || 0) > 0 || dy <= 0 || dx > dy) { ptr.pull = 0; ptrEl().style.opacity = 0; return; }
  ptr.pull = Math.min(dy, 140);
  var el = ptrEl(); el.style.opacity = Math.min(1, ptr.pull / 70); el.style.transform = "translate(-50%," + Math.min(60, ptr.pull * 0.45) + "px)";
  el.classList.toggle("ready", ptr.pull >= 70);
}, { passive: true });
document.addEventListener("touchend", function () {
  if (!ptr.on) return; ptr.on = false;
  var el = ptrEl();
  if (ptr.pull >= 70) {
    el.classList.add("spin"); el.style.opacity = 1;
    doShuffle(); renderHome(); window.scrollTo(0, 0);
    setTimeout(function () { el.classList.remove("spin", "ready"); el.style.opacity = 0; el.style.transform = "translate(-50%,0)"; }, 650);
  } else { el.style.opacity = 0; el.style.transform = "translate(-50%,0)"; el.classList.remove("ready"); }
  ptr.pull = 0;
}, { passive: true });

/* ---------- 오버레이 ---------- */
function openOverlay(title, body) {
  var o = $("#overlay"); o.hidden = false; o.innerHTML = '<div class="bar"><button data-act="close" aria-label="뒤로">' + ICON.back + '</button><b>' + esc(title) + '</b></div>' + body; o.scrollTop = 0; wireCarousels(o);
  history.pushState({ o: 1 }, "");
}
function closeOverlay(fromPop) { var o = $("#overlay"); if (o.hidden) return; o.hidden = true; o.innerHTML = ""; if (!fromPop && history.state && history.state.o) history.back(); render(); }
function openDetail(kind, id) {
  var it = kind === "posts" ? ownToItem(own.filter(function (p) { return p.id === id; })[0]) : reps.filter(function (r) { return r.id === id; })[0].item;
  openOverlay(kind === "posts" ? "게시물" : "리포스트", cardHTML(it, { full: true }));
}
function settingsHTML() {
  return '<div class="sheet"><h3>저장 위치</h3><p>' + esc(store.name) + (store.name === "기기 저장" ? " — 이 아이폰의 Safari 안에만 저장돼요. Safari 데이터를 지우면 사라지니 가끔 백업해 주세요." : "") + '</p>' +
    (store.auth ? '<h3>계정</h3><p>' + (store.auth.user() ? esc(store.auth.user().email) + ' 로 로그인됨' : '로그인하지 않음 (내 계정 탭에서 로그인)') + '</p>' + (store.auth.user() ? '<button class="btn" data-act="auth-sync">이 기기의 예전 데이터를 서버로 옮기기</button><div style="height:8px"></div><button class="btn" data-act="auth-out">로그아웃</button>' : '') : '') +
    '<h3>백업</h3><p>올린 게시물·사진·리포스트를 파일 하나로 내보내거나 다시 불러옵니다.</p><button class="btn solid" data-act="export">백업 내보내기</button><div style="height:8px"></div><label class="btn" style="display:block">백업 불러오기<input type="file" id="imp" accept="application/json,.json" hidden></label>' +
    '<h3>보호</h3><p>Safari가 저장 공간을 임의로 비우지 않도록 요청합니다.</p><button class="btn" data-act="persist">저장 공간 보호 요청</button>' +
    '<h3>피드 정보</h3><p>갱신: ' + esc(feed.generated_at.replace("T", " ").slice(0, 16)) + ' · 글 ' + feedItems.length + '개</p>' + '</div>';
}
function doExport() {
  store.exportAll().then(function (o) {
    var json = JSON.stringify(o), name = "myfeed-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    var file = new File([json], name, { type: "application/json" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], title: "MYFEED 백업" }).catch(function () {});
    var a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }).then(function () { toast("백업 파일을 만들었어요"); }).catch(function (e) { toast("백업 실패: " + e.message); });
}

/* ---------- 이벤트 ---------- */
function toggleOrig(b) {
  var id = b.dataset.id, art = b.closest(".post");
  var it = feedItems.filter(function (f) { return f.id === id; })[0] || (reps.filter(function (r) { return r.id === id; })[0] || {}).item;
  if (!it || !art) return;
  var showOrig = art.dataset.orig !== "1"; art.dataset.orig = showOrig ? "1" : "0";
  var t = art.querySelector(".cap .tt"), p = art.querySelector(".cap p.bd"), tg = art.querySelector(".extag");
  var sn = srcName(it), bt = bodyTexts(it);
  if (t) t.textContent = stripSrc(showOrig ? it.title : (it.title_ex || it.title_ko || it.title), sn);
  if (p) { p.innerHTML = paras(showOrig ? bt.orig : bt.ko); p.classList.toggle("paras", p.querySelectorAll(".para").length > 1); }
  if (tg) tg.hidden = showOrig;
  b.textContent = showOrig ? "번역 보기" : "원문 보기";
}
function paintReact(id) {
  document.querySelectorAll('button[data-act="like"][data-id="' + id + '"]').forEach(function (x) { var on = react[id] === 1; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
  document.querySelectorAll('button[data-act="dislike"][data-id="' + id + '"]').forEach(function (x) { var on = react[id] === -1; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
}
function toggleReact(id, v) {
  if (!store.auth || !store.auth.user()) { toast("내 계정 탭에서 로그인하면 좋아요·싫어요를 쓸 수 있어요"); return; }
  var it = findItem(id); if (!it) return;
  var prev = react[id], next = prev === v ? 0 : v;
  if (next) react[id] = next; else delete react[id];
  reactSaveLocal(); paintReact(id);
  (next ? store.reactions.set(it, next) : store.reactions.remove(id)).then(function () {
    if (next === -1) { toast("싫어요 · 이 글은 다시 보이지 않아요"); render(); }
    else if (next === 1) toast("좋아요 · 비슷한 글을 더 보여 드릴게요");
  }).catch(function (e) {
    if (prev) react[id] = prev; else delete react[id];
    reactSaveLocal(); paintReact(id); toast("저장하지 못했어요: " + e.message);
  });
}
function toggleRepost(id) {
  var item = feedItems.filter(function (f) { return f.id === id; })[0] || (reps.filter(function (r) { return r.id === id; })[0] || {}).item;
  if (!item) return;
  var p = repSet[id] ? store.reposts.remove(id) : store.reposts.add(item);
  p.then(function () { return loadOwn(); }).then(function () {
    var on = !!repSet[id]; toast(on ? "리포스트에 담았어요" : "리포스트를 취소했어요");
    document.querySelectorAll('button[data-act="repost"][data-id="' + id + '"]').forEach(function (b) { b.classList.toggle("on", on); });
  }).catch(function (e) { toast("저장 실패: " + e.message); });
}
function findItem(id) { return feedItems.filter(function (f) { return f.id === id; })[0] || (reps.filter(function (r) { return r.id === id; })[0] || {}).item || (own.filter(function (p) { return p.id === id; })[0] ? ownToItem(own.filter(function (p) { return p.id === id; })[0]) : null); }
function closeSheet() { var o = document.getElementById("sheet2"); if (o) o.remove(); }
function openMenu(id) {
  var it = findItem(id); if (!it) return; closeSheet();
  var h = '<div id="sheet2"><div class="bk" data-act="sheet-close"></div><div class="box">';
  if (it.own) h += '<button data-act="del" data-id="' + esc(id) + '">삭제</button>';
  else {
    if (it.url) h += '<a href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer" data-act="sheet-close">출처 열기</a>';
    h += '<button data-act="repost" data-id="' + esc(id) + '">' + (repSet[id] ? "리포스트 취소" : "리포스트에 담기") + '</button>';
    if (it.url) h += '<button data-act="copylink" data-id="' + esc(id) + '">링크 복사</button>';
  }
  h += '<button data-act="sheet-close" class="cancel">닫기</button></div></div>';
  document.body.insertAdjacentHTML("beforeend", h);
}
document.addEventListener("click", function (e) {
  var b = e.target.closest("[data-act]"); if (!b) return;
  var a = b.dataset.act;
  if (b.closest("#sheet2")) closeSheet();
  if (a === "story") { if (trayEdit) return; st.topic = b.dataset.topic || null; st.newOnly = false; renderHome(); window.scrollTo(0, 0); }
  else if (a === "tray-edit") { trayEdit = !trayEdit; renderHome(); }
  else if (a === "tray-del") { e.stopPropagation(); var tid = b.dataset.topic, k = tray.hidden.indexOf(tid); if (k >= 0) tray.hidden.splice(k, 1); else { tray.hidden.push(tid); if (st.topic === tid) st.topic = null; } traySave(); renderHome(); }
  else if (a === "tray-add") { trayAdd(); }
  else if (a === "goto") { st.topic = b.dataset.topic; st.newOnly = false; setTab("home"); }
  else if (a === "repost") toggleRepost(b.dataset.id);
  else if (a === "like" || a === "dislike") toggleReact(b.dataset.id, a === "like" ? 1 : -1);
  else if (a === "orig") toggleOrig(b);
  else if (a === "menu") openMenu(b.dataset.id);
  else if (a === "sheet-close") { }
  else if (a === "copylink") { var ci = findItem(b.dataset.id); if (ci && ci.url && navigator.clipboard) navigator.clipboard.writeText(ci.url).then(function () { toast("링크를 복사했어요"); }, function () { toast("복사하지 못했어요"); }); }
  else if (a === "share") {
    var si = findItem(b.dataset.id); if (!si) return;
    var ttl = si.title_ex || si.title_ko || si.title;
    if (navigator.share && si.url) navigator.share({ title: ttl, url: si.url }).catch(function () {});
    else if (si.url) window.open(si.url, "_blank", "noopener");
    else toast("공유할 링크가 없어요");
  }
  else if (a === "more") { var p = b.previousElementSibling; p.classList.remove("clamp"); b.remove(); }
  else if (a === "del") { if (confirm("이 게시물을 삭제할까요?")) store.posts.remove(b.dataset.id).then(loadOwn).then(function () { closeOverlay(); toast("삭제했어요"); }); }
  else if (a === "open") openDetail(b.dataset.kind, b.dataset.id);
  else if (a === "prof-edit") openProfileEdit();
  else if (a === "prof-photo") { var fi = $("#profFile"); if (fi) fi.click(); }
  else if (a === "prof-save") saveProfile(b);
  else if (a === "close") closeOverlay();
  else if (a === "ptab") { st.ptab = b.dataset.p; renderMe(); }
  else if (a === "newpost") setTab("create");
  else if (a === "rmfile") { var f = st.draft.files.splice(+b.dataset.i, 1)[0]; URL.revokeObjectURL(f.url); st.draft.caption = $("#cap").value; st.draft.topic = $("#tp").value; renderCreate(); }
  else if (a === "settings") { openOverlay("설정 · 백업", settingsHTML()); var im = $("#imp"); if (im) im.addEventListener("change", function (ev) { var f = ev.target.files[0]; if (!f) return; f.text().then(function (t) { return store.importAll(JSON.parse(t)); }).then(function (r) { return loadOwn().then(function () { toast("불러왔어요: 게시물 " + r.posts + " · 리포스트 " + r.reposts); }); }).catch(function (er) { toast(er.message); }); }); }
  else if (a === "export") doExport();
  else if (a === "persist") { (navigator.storage && navigator.storage.persist ? navigator.storage.persist() : Promise.resolve(false)).then(function (ok) { toast(ok ? "보호 요청이 허용됐어요" : "허용되지 않았어요 (홈 화면에 추가하면 더 안전해요)"); }); }
  else if (a === "auth-login") {
    var em = ($("#authEmail").value || "").trim(), pw = ($("#authPass") || {}).value || "";
    st.authEmail = em;
    if (!em) return toast("이메일을 입력해 주세요");
    if (!pw) return toast("비밀번호를 입력해 주세요");
    b.disabled = true;
    store.auth.signIn(em, pw).then(function () { return loadOwn(); }).then(function () { render(); toast("로그인됐어요"); return store.auth.localCounts(); }).then(function (c) { if (c && c.posts + c.reposts > 0) toast("이 기기에 저장된 " + c.posts + "개 글 · " + c.reposts + "개 리포스트는 설정에서 서버로 옮길 수 있어요"); }).catch(function (er) { b.disabled = false; toast(er.message); });
  }
  else if (a === "auth-out") { store.auth.signOut().then(function () { return loadOwn(); }).then(function () { closeOverlay(); toast("로그아웃했어요"); }); }
  else if (a === "auth-sync") { toast("서버로 옮기는 중…"); store.auth.syncLocal().then(function (r) { return loadOwn().then(function () { toast("옮겼어요: 게시물 " + r.posts + " · 리포스트 " + r.reposts); render(); }); }).catch(function (er) { toast("실패: " + er.message); }); }
  else if (a === "face-on") { faceAvailable().then(function (ok) { if (!ok) return toast("이 기기·브라우저에서는 Face ID를 쓸 수 없어요"); return faceRegister().then(function (id) { return lockSet("faceCred", id); }).then(function () { toast("Face ID 잠금 해제를 켰어요"); }).catch(function () { toast("Face ID 설정을 취소했어요"); }); }); }
  else if (a === "face-off") { lockDel("faceCred").then(function () { toast("Face ID 잠금 해제를 껐어요"); }); }
  else if (a === "logout") { localStorage.removeItem("mf_pc"); Promise.all([lockDel("unlockKey"), lockDel("faceCred")]).then(function () { location.reload(); }); }
  else if (window.MyFeedExtraActions && window.MyFeedExtraActions[a]) window.MyFeedExtraActions[a](b, { render: render, loadOwn: loadOwn, toast: toast });
});
$("#hdrNew").innerHTML = ICON.plus2; $("#hdrSaved").innerHTML = ICON.bookmark;
$("#hdrNew").addEventListener("click", function () { closeSheet(); setTab("create"); });
$("#hdrSaved").addEventListener("click", function () { closeSheet(); st.ptab = "reposts"; setTab("me"); });
$("#newOnly").addEventListener("click", function () { st.newOnly = false; if (st.tab !== "home") setTab("home"); toTop(); });
function toTop() { var y = window.scrollY || document.documentElement.scrollTop || 0; try { window.scrollTo({ top: 0, behavior: y > 2400 ? "auto" : "smooth" }); } catch (e) { window.scrollTo(0, 0); } }
$("#top h1").addEventListener("click", function () { var wasHome = st.tab === "home" && !st.topic && !st.newOnly; st.topic = null; st.newOnly = false; setTab("home"); if (wasHome) toTop(); else window.scrollTo(0, 0); });
window.addEventListener("popstate", function () { closeOverlay(true); });

var TABICON = { home: ICON.home, search: ICON.search, create: ICON.plus, me: ICON.user };
function render() {
  document.querySelectorAll("#tabs button").forEach(function (b) { b.classList.toggle("on", b.dataset.tab === st.tab); });
  var fn = { home: renderHome, search: renderSearch, create: renderCreate, me: renderMe }[st.tab]; fn();
  document.body.classList.toggle("me-dark", st.tab === "me");
}
function setTab(t) { st.scroll[st.tab] = window.scrollY; st.tab = t; render(); window.scrollTo(0, t === "home" ? 0 : 0); }
document.querySelectorAll("#tabs button").forEach(function (b) { b.innerHTML = TABICON[b.dataset.tab]; b.addEventListener("click", function () { if (b.dataset.tab === st.tab && !$("#overlay").hidden) closeOverlay(); if (b.dataset.tab === "home" && st.tab === "home") { if (st.topic || st.newOnly) { st.topic = null; st.newOnly = false; renderHome(); } toTop(); return; } setTab(b.dataset.tab); }); });

/* ---------- 부팅 ---------- */
var t0 = performance.now();
function showApp() {
  lastFeedFetch = Date.now();
  var wait = Math.max(0, 850 - (performance.now() - t0));
  setTimeout(function () { $("#gate").hidden = true; $("#app").hidden = false; render(); var s2 = $("#splash"); if (s2) { s2.classList.add("out"); setTimeout(function () { s2.remove(); }, 220); } }, wait);
}
/* ---------- 다시 열 때 피드 새로고침 (홈 화면 앱이 메모리에 남아 옛 피드를 계속 보여 주는 문제 방지) ---------- */
var lastFeedFetch = Date.now(), refreshing = false;
function refreshFeed(force) {
  if (refreshing || !feed || $("#app").hidden) return;
  if (!force && Date.now() - lastFeedFetch < 3 * 60e3) return;
  refreshing = true;
  fetch("feed.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("feed " + r.status); return r.json(); }).then(function (f) {
    lastFeedFetch = Date.now();
    if (!f || !f.items || f.generated_at === feed.generated_at) return;
    var have = {}; feedItems.forEach(function (x) { have[x.id] = 1; });
    var fresh = f.items.filter(function (x) { return !have[x.id]; }).length;
    var now = Date.now(), last = +localStorage.mf_last || 0;
    if (last && now - last > 30 * 60e3) { prevVisit = last; localStorage.mf_prev = last; }
    localStorage.mf_last = now;
    feed = f; GROUPS = f.groups; TOPIC = {}; f.groups.forEach(function (g) { g.topics.forEach(function (t) { TOPIC[t.id] = t; }); }); feedItems = f.items;
    var gt = new Date(f.generated_at).getTime(); feedItems.forEach(function (x) { if (gt && new Date(x.published_at).getTime() > gt) x.published_at = f.generated_at; });
    if (st.tab === "home" && (window.scrollY || 0) < 80 && $("#overlay").hidden) { seenSnap = Object.assign({}, seenMap); shufN = 0; shuf = []; renderHome(); }
    else if (fresh) { var nn = feedItems.filter(isNew).length; var pl = $("#newOnly"); pl.hidden = !nn; pl.textContent = "새 글 " + nn + "개"; toast("새 글이 " + fresh + "개 들어왔어요"); }
  }).catch(function () {}).then(function () { refreshing = false; });
}
document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") refreshFeed(false); });
window.addEventListener("pageshow", function (e) { if (e.persisted) refreshFeed(true); });
window.addEventListener("online", function () { refreshFeed(true); });
setInterval(function () { if (document.visibilityState === "visible") refreshFeed(false); }, 10 * 60e3);

function accept(f) {
  feed = f; GROUPS = f.groups; TOPIC = {}; f.groups.forEach(function (g) { g.topics.forEach(function (t) { TOPIC[t.id] = t; }); }); feedItems = f.items; var gt = new Date(f.generated_at).getTime(); feedItems.forEach(function (x) { if (gt && new Date(x.published_at).getTime() > gt) x.published_at = f.generated_at; });
  var now = Date.now(), last = +localStorage.mf_last || 0; prevVisit = +localStorage.mf_prev || 0;
  if (!last) { prevVisit = now; localStorage.mf_prev = now; } else if (now - last > 30 * 60e3) { prevVisit = last; localStorage.mf_prev = last; }
  localStorage.mf_last = now;
}
/* ---------- 잠금 해제 기억 (IndexedDB, non-extractable CryptoKey) + Face ID ---------- */
var lockdb = null, unlockKey = null, curEnv = null;
function lockOpen() {
  return new Promise(function (res, rej) {
    var r = indexedDB.open("myfeed_lock", 1);
    r.onupgradeneeded = function () { r.result.createObjectStore("kv"); };
    r.onsuccess = function () { lockdb = r.result; res(); };
    r.onerror = function () { rej(r.error); };
  });
}
function lockGet(k) { return new Promise(function (res) { try { var q = lockdb.transaction("kv").objectStore("kv").get(k); q.onsuccess = function () { res(q.result); }; q.onerror = function () { res(undefined); }; } catch (e) { res(undefined); } }); }
function lockSet(k, v) { return new Promise(function (res) { try { var t = lockdb.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = function () { res(true); }; t.onerror = function () { res(false); }; } catch (e) { res(false); } }); }
function lockDel(k) { return new Promise(function (res) { try { var t = lockdb.transaction("kv", "readwrite"); t.objectStore("kv").delete(k); t.oncomplete = function () { res(true); }; t.onerror = function () { res(false); }; } catch (e) { res(false); } }); }
function deriveKey(env, pw) {
  var enc = new TextEncoder();
  return crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveKey"]).then(function (km) {
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt: b2u(env.salt), iterations: env.iter, hash: "SHA-256" }, km, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  });
}
function decryptWithKey(env, key) {
  return crypto.subtle.decrypt({ name: "AES-GCM", iv: b2u(env.iv) }, key, b2u(env.ct)).then(function (pt) { return JSON.parse(new TextDecoder().decode(pt)); });
}
function b64u(buf) { var a = new Uint8Array(buf), s = ""; for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function ub64u(s) { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return b2u(s); }
var RP_ID = "yeonsooni.github.io";
function faceAvailable() {
  if (!window.PublicKeyCredential || !navigator.credentials || location.hostname !== RP_ID) return Promise.resolve(false);
  if (!PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable) return Promise.resolve(false);
  return PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(function () { return false; });
}
function faceRegister() {
  return navigator.credentials.create({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { id: RP_ID, name: "MYFEED" },
    user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "myfeed", displayName: "MYFEED" },
    pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "preferred" },
    timeout: 60000, attestation: "none" } }).then(function (c) { return b64u(c.rawId); });
}
function faceVerify(credId) {
  return navigator.credentials.get({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)), rpId: RP_ID, userVerification: "required", timeout: 60000,
    allowCredentials: [{ type: "public-key", id: ub64u(credId) }] } });
}
function showGate(msg, mode) {
  var sp = $("#splash");
  if (sp) { var w = Math.max(0, 850 - (performance.now() - t0)); setTimeout(function () { sp.classList.add("out"); setTimeout(function () { sp.remove(); }, 220); }, w); }
  var g = $("#gate"); g.hidden = false;
  if (msg) $("#gateMsg").textContent = msg;
  var fb = $("#gateFace"); if (fb) fb.hidden = mode !== "face";
  if (mode !== "face") setTimeout(function () { $("#gateInput").focus(); }, 50);
}
function offerFace() {
  return faceAvailable().then(function (ok) {
    if (!ok) return;
    return lockGet("faceCred").then(function (c) {
      if (c) return;
      setTimeout(function () {
        if (!confirm("Face ID로 잠금 해제를 켤까요?\n다음부터 앱을 열 때 Face ID로만 풀립니다. 실패하면 암호를 입력하면 됩니다.")) return;
        faceRegister().then(function (id) { return lockSet("faceCred", id); }).then(function () { toast("Face ID 잠금 해제를 켰어요"); })
          .catch(function () { toast("Face ID를 켜지 못했어요. 다음에도 기억된 상태로 열려요"); });
      }, 1200);
    });
  });
}
function unlocked(f, offer) {
  accept(f); var sp = $("#splash"); if (sp) sp.classList.remove("out"); showApp();
  if (offer) offerFace();
}
function boot() {
  // 2026-12-15: 앱 암호 화면 없음. feed.json 을 바로 읽어 피드를 보여 줍니다. Supabase 로그인은 내 글·리포스트·반응에 필요할 때만.
  store.init().then(function () { if (store.auth) store.auth.onChange(function () { Promise.all([loadOwn(), loadReactions(), loadProfile()]).then(function () { if (!$("#app").hidden) render(); }); }); }).then(loadReactions).then(loadProfile).then(loadOwn).then(function () {
    return fetch("feed.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("feed " + r.status); return r.json(); });
  }).then(function (f) {
    if (!f || !f.items) throw new Error("피드 형식이 올바르지 않아요");
    try { localStorage.removeItem("mf_pc"); } catch (e) {}
    accept(f); showApp();
  }).catch(function (e) { $("#splash").classList.add("out"); var g = $("#gate"); g.hidden = false; g.innerHTML = '<p style="color:var(--mute);text-align:center;padding:0 30px">피드를 불러오지 못했어요.<br>인터넷 연결을 확인하고 다시 열어 주세요.<br><small>' + esc(e.message) + '</small></p>'; });
}
boot();
})();
