/* 마이피드 Supabase 어댑터 (store.js 와 같은 인터페이스).
 * 로그인하면 게시물·리포스트·사진이 서버(Supabase)에 자동 저장되고, 로그인 전/오프라인에서는 기기 저장(IndexedDB)을 씁니다.
 * anon(publishable) 키는 공개용 키이며 RLS 로 보호됩니다. service_role 키는 절대 넣지 않습니다. */
(function () {
  var CFG = { url: "https://mtcisbjmpbflhiniauyh.supabase.co", key: "sb_publishable_-JGkvGoQdMSh_t29KdQ_Xg_rDVJcyei" };
  var Idb = window.MyFeedStores.idb;
  if (!window.supabase || !window.supabase.createClient) { return; } // 라이브러리 로드 실패 → 기기 저장만 사용
  var sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: window.localStorage } });
  var session = null, listeners = [], signed = {};
  function korErr(e) {
    var m = String((e && e.message) || e || "");
    if (/invalid login credentials/i.test(m)) return "이메일 또는 비밀번호가 맞지 않아요.";
    if (/already registered|already exists|user already/i.test(m)) return "이미 가입된 이메일이에요. 로그인해 주세요.";
    if (/database error saving new user|signups are closed|signups not allowed|signup.*disabled/i.test(m)) return "가입할 수 없는 이메일이에요. 목사님 계정으로 등록된 이메일인지 확인해 주세요.";
    if (/password.*(at least|short|weak|characters)/i.test(m)) return "비밀번호는 6자 이상으로 정해 주세요.";
    if (/invalid.*email|unable to validate email|email.*invalid/i.test(m)) return "이메일 형식을 확인해 주세요.";
    if (/rate limit|too many/i.test(m)) return "시도가 너무 많아요. 잠시 뒤 다시 해 주세요.";
    if (/failed to fetch|network/i.test(m)) return "인터넷 연결을 확인해 주세요.";
    return m || "알 수 없는 오류가 났어요.";
  }

  function uuid() { return crypto.randomUUID(); }
  function on() { return !!session; }
  function uid() { return session.user.id; }
  function cacheGet(k) { try { return JSON.parse(localStorage.getItem("mf_cache_" + k) || "null"); } catch (e) { return null; } }
  function cacheSet(k, v) { try { localStorage.setItem("mf_cache_" + k, JSON.stringify(v)); } catch (e) {} }
  function must(r) { if (r.error) throw new Error(r.error.message || "서버 오류"); return r.data; }
  function blobToData(b) { return new Promise(function (res) { var f = new FileReader(); f.onload = function () { res(f.result); }; f.readAsDataURL(b); }); }
  function dataToBlob(u) { return fetch(u).then(function (r) { return r.blob(); }); }

  var Srv = {
    posts: {
      list: function () {
        return sb.from("posts").select("id,topic,caption,image_paths,created_at").order("created_at", { ascending: false }).limit(500).then(function (r) {
          var rows = must(r).map(function (p) { return { id: p.id, topic: p.topic, caption: p.caption, image_ids: p.image_paths || [], created_at: p.created_at }; });
          cacheSet("posts_" + uid(), rows); return rows;
        }).catch(function () { return cacheGet("posts_" + uid()) || []; });
      },
      add: function (p) {
        var row = { id: uuid(), topic: p.topic || "", caption: p.caption || "", image_paths: p.image_ids || [] };
        return sb.from("posts").insert(row).select("id,created_at").single().then(function (r) { var d = must(r); row.created_at = d.created_at; return { id: row.id, topic: row.topic, caption: row.caption, image_ids: row.image_paths, created_at: row.created_at }; });
      },
      remove: function (id) {
        return sb.from("posts").select("image_paths").eq("id", id).maybeSingle().then(function (r) {
          var d = must(r), paths = d ? d.image_paths || [] : [];
          return (paths.length ? sb.storage.from("media").remove(paths) : Promise.resolve()).then(function () { return sb.from("posts").delete().eq("id", id); }).then(must);
        });
      }
    },
    reposts: {
      list: function () {
        return sb.from("reposts").select("feed_item_id,item,created_at").order("created_at", { ascending: false }).limit(1000).then(function (r) {
          var rows = must(r).map(function (x) { return { id: x.feed_item_id, item: x.item, created_at: x.created_at }; });
          cacheSet("reposts_" + uid(), rows); return rows;
        }).catch(function () { return cacheGet("reposts_" + uid()) || []; });
      },
      add: function (item) { return sb.from("reposts").upsert({ feed_item_id: item.id, item: item }, { onConflict: "user_id,feed_item_id" }).then(must); },
      remove: function (id) { return sb.from("reposts").delete().eq("feed_item_id", id).then(must); }
    },
    images: {
      put: function (blob) {
        var path = uid() + "/" + uuid() + ".jpg";
        return sb.storage.from("media").upload(path, blob, { contentType: blob.type || "image/jpeg", upsert: false }).then(function (r) { must(r); return path; });
      },
      url: function (path) {
        var c = signed[path]; if (c && c.exp > Date.now()) return Promise.resolve(c.url);
        return sb.storage.from("media").createSignedUrl(path, 3600).then(function (r) { var d = must(r); signed[path] = { url: d.signedUrl, exp: Date.now() + 50 * 60e3 }; return d.signedUrl; }).catch(function () { return null; });
      },
      remove: function (path) { return sb.storage.from("media").remove([path]).then(must); }
    },
    exportAll: function () {
      return Promise.all([Srv.posts.list(), Srv.reposts.list()]).then(function (r) {
        var paths = []; r[0].forEach(function (p) { (p.image_ids || []).forEach(function (i) { paths.push(i); }); });
        return Promise.all(paths.map(function (p) { return sb.storage.from("media").download(p).then(function (x) { return blobToData(must(x)).then(function (d) { return { id: p, mime: "image/jpeg", data: d }; }); }); })).then(function (imgs) {
          return { app: "마이피드", version: 1, exported_at: new Date().toISOString(), source: "server", posts: r[0], reposts: r[1], images: imgs };
        });
      });
    },
    importAll: function (o) {
      if (!o || o.app !== "마이피드") return Promise.reject(new Error("마이피드 백업 파일이 아니에요."));
      return Srv.posts.list().then(function (have) {
        var keys = {}; have.forEach(function (p) { keys[p.created_at.slice(0, 19) + "|" + p.caption] = 1; });
        var imgs = {}; (o.images || []).forEach(function (i) { imgs[i.id] = i; });
        var np = 0, chain = Promise.resolve();
        (o.posts || []).forEach(function (p) {
          if (keys[String(p.created_at).slice(0, 19) + "|" + p.caption]) return;
          chain = chain.then(function () {
            return Promise.all((p.image_ids || []).map(function (id) { return imgs[id] ? dataToBlob(imgs[id].data).then(function (b) { return Srv.images.put(b); }) : null; })).then(function (ps) {
              ps = ps.filter(Boolean);
              return sb.from("posts").insert({ id: uuid(), topic: p.topic || "", caption: p.caption || "", image_paths: ps, created_at: p.created_at }).then(must);
            }).then(function () { np++; });
          });
        });
        var nr = 0;
        return chain.then(function () {
          var rows = (o.reposts || []).map(function (x) { return { feed_item_id: x.id, item: x.item, created_at: x.created_at }; });
          nr = rows.length; return rows.length ? sb.from("reposts").upsert(rows, { onConflict: "user_id,feed_item_id" }).then(must) : null;
        }).then(function () { return { posts: np, reposts: nr, images: (o.images || []).length }; });
      });
    }
  };

  function pick(area, fn) { return function () { var a = arguments; return (on() ? Srv : Idb)[area][fn].apply((on() ? Srv : Idb)[area], a); }; }
  var Hybrid = {
    get name() { return on() ? "서버(Supabase) · " + session.user.email : "기기 저장"; },
    init: function () {
      return Idb.init().then(function () { return sb.auth.getSession(); }).then(function (r) { session = r.data && r.data.session || null; }).catch(function () {});
    },
    posts: { list: pick("posts", "list"), add: pick("posts", "add"), remove: pick("posts", "remove") },
    reposts: { list: pick("reposts", "list"), add: pick("reposts", "add"), remove: pick("reposts", "remove") },
    images: { put: pick("images", "put"), url: pick("images", "url"), remove: pick("images", "remove") },
    reactions: {
      /* 로그인 상태에서만 서버에 저장. [{item_id, source, topic, value}] */
      list: function () {
        if (!on()) return Promise.resolve(null);
        return sb.from("reactions").select("item_id,source,topic,value").limit(5000).then(must).catch(function () { return null; });
      },
      set: function (item, value) {
        if (!on()) return Promise.reject(new Error("로그인하면 좋아요·싫어요가 저장돼요."));
        return sb.from("reactions").upsert({ item_id: item.id, source: item.source || "", topic: item.topic || "", value: value, updated_at: new Date().toISOString() }, { onConflict: "user_id,item_id" }).then(must);
      },
      remove: function (id) {
        if (!on()) return Promise.reject(new Error("로그인하면 좋아요·싫어요가 저장돼요."));
        return sb.from("reactions").delete().eq("item_id", id).then(must);
      }
    },
    profile: {
      /* {display_name, bio, avatar_path} — 로그인 시 서버 profiles, 아니면 이 기기 */
      get: function () {
        var local = function () { try { return JSON.parse(localStorage.getItem("mf_profile") || "null"); } catch (e) { return null; } };
        if (!on()) return Promise.resolve(local());
        return sb.from("profiles").select("display_name,bio,avatar_path,tray").eq("user_id", uid()).maybeSingle().then(function (r) {
          var d = must(r); if (d) { try { localStorage.setItem("mf_profile", JSON.stringify(d)); } catch (e) {} } return d || local();
        }).catch(function () { return local(); });
      },
      save: function (p) {
        var row = { display_name: (p.display_name || "").slice(0, 40), bio: (p.bio || "").slice(0, 300), avatar_path: p.avatar_path || null };
        if (p.tray) row.tray = p.tray;
        try { localStorage.setItem("mf_profile", JSON.stringify(row)); } catch (e) {}
        if (!on()) return Promise.resolve(row);
        return sb.from("profiles").upsert(Object.assign({ user_id: uid(), updated_at: new Date().toISOString() }, row), { onConflict: "user_id" }).then(must).then(function () { return row; });
      }
    },
    exportAll: function () { return (on() ? Srv : Idb).exportAll(); },
    importAll: function (o) { return (on() ? Srv : Idb).importAll(o); },
    auth: {
      available: true,
      user: function () { return on() ? session.user : null; },
      signIn: function (email, password) {
        return sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: password }).then(must).catch(function (e) { throw new Error(korErr(e)); });
      },
      signOut: function () { return sb.auth.signOut().then(function () { session = null; }); },
      onChange: function (cb) { listeners.push(cb); },
      /* 이 기기(IndexedDB)에 있던 게시물·리포스트·사진을 서버로 옮김 */
      syncLocal: function () {
        if (!on()) return Promise.reject(new Error("먼저 로그인해 주세요."));
        return Idb.exportAll().then(function (o) { return Srv.importAll(o); });
      },
      localCounts: function () { return Promise.all([Idb.posts.list(), Idb.reposts.list()]).then(function (r) { return { posts: r[0].length, reposts: r[1].length }; }); }
    }
  };
  sb.auth.onAuthStateChange(function (ev, s) {
    var before = session && session.user.id; session = s || null; var after = session && session.user.id;
    if (before !== after) listeners.forEach(function (cb) { try { cb(ev); } catch (e) {} });
  });
  window.MyFeedStore = Hybrid;
})();
