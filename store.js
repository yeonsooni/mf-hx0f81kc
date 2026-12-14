/* 마이피드 저장소 어댑터 (기기 저장 = IndexedDB).
 * 인터페이스(나중에 Supabase 어댑터가 같은 모양으로 교체 가능):
 *   init()                       -> Promise
 *   posts.list()                 -> [{id, topic, caption, image_ids:[], created_at}]  (최신순)
 *   posts.add(post) / posts.remove(id)
 *   reposts.list()               -> [{id (피드 항목 id), item (카드 스냅샷), created_at}]
 *   reposts.add(item) / reposts.remove(id)
 *   images.put(blob)             -> id ,  images.url(id) -> Promise<string>,  images.remove(id)
 *   exportAll() -> JSON(이미지 포함, dataURL) ,  importAll(obj)
 */
(function () {
  var DB = null;
  function open() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open("myfeed", 1);
      r.onupgradeneeded = function () {
        var d = r.result;
        ["posts", "reposts", "images"].forEach(function (n) { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: "id" }); });
      };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function tx(store, mode, fn) {
    return new Promise(function (res, rej) {
      var t = DB.transaction(store, mode), s = t.objectStore(store), out = fn(s);
      t.oncomplete = function () { res(out && out.result !== undefined ? out.result : undefined); };
      t.onerror = function () { rej(t.error); };
    });
  }
  function all(store) { return tx(store, "readonly", function (s) { return s.getAll(); }); }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function blobToData(b) { return new Promise(function (res) { var f = new FileReader(); f.onload = function () { res(f.result); }; f.readAsDataURL(b); }); }
  function dataToBlob(u) { return fetch(u).then(function (r) { return r.blob(); }); }
  var urls = {};

  var Idb = {
    name: "기기 저장",
    init: function () { return open().then(function (d) { DB = d; }); },
    posts: {
      list: function () { return all("posts").then(function (a) { return a.sort(function (x, y) { return y.created_at < x.created_at ? -1 : 1; }); }); },
      add: function (p) { p.id = p.id || uid("p-"); p.created_at = p.created_at || new Date().toISOString(); return tx("posts", "readwrite", function (s) { s.put(p); }).then(function () { return p; }); },
      remove: function (id) {
        return all("posts").then(function (a) {
          var p = a.filter(function (x) { return x.id === id; })[0];
          return Promise.all((p ? p.image_ids : []).map(function (i) { return Idb.images.remove(i); }));
        }).then(function () { return tx("posts", "readwrite", function (s) { s.delete(id); }); });
      }
    },
    reposts: {
      list: function () { return all("reposts").then(function (a) { return a.sort(function (x, y) { return y.created_at < x.created_at ? -1 : 1; }); }); },
      add: function (item) { return tx("reposts", "readwrite", function (s) { s.put({ id: item.id, item: item, created_at: new Date().toISOString() }); }); },
      remove: function (id) { return tx("reposts", "readwrite", function (s) { s.delete(id); }); }
    },
    images: {
      put: function (blob) { var id = uid("i-"); return tx("images", "readwrite", function (s) { s.put({ id: id, blob: blob, mime: blob.type }); }).then(function () { return id; }); },
      url: function (id) {
        if (urls[id]) return Promise.resolve(urls[id]);
        return tx("images", "readonly", function (s) { return s.get(id); }).then(function (rec) {
          if (!rec) return null; return (urls[id] = URL.createObjectURL(rec.blob));
        });
      },
      remove: function (id) { if (urls[id]) { URL.revokeObjectURL(urls[id]); delete urls[id]; } return tx("images", "readwrite", function (s) { s.delete(id); }); }
    },
    exportAll: function () {
      return Promise.all([all("posts"), all("reposts"), all("images")]).then(function (r) {
        return Promise.all(r[2].map(function (im) { return blobToData(im.blob).then(function (d) { return { id: im.id, mime: im.mime, data: d }; }); })).then(function (imgs) {
          return { app: "마이피드", version: 1, exported_at: new Date().toISOString(), posts: r[0], reposts: r[1], images: imgs };
        });
      });
    },
    importAll: function (o) {
      if (!o || o.app !== "마이피드") return Promise.reject(new Error("마이피드 백업 파일이 아니에요."));
      var jobs = [];
      (o.images || []).forEach(function (im) { jobs.push(dataToBlob(im.data).then(function (b) { return tx("images", "readwrite", function (s) { s.put({ id: im.id, blob: b, mime: im.mime }); }); })); });
      (o.posts || []).forEach(function (p) { jobs.push(tx("posts", "readwrite", function (s) { s.put(p); })); });
      (o.reposts || []).forEach(function (p) { jobs.push(tx("reposts", "readwrite", function (s) { s.put(p); })); });
      return Promise.all(jobs).then(function () { return { posts: (o.posts || []).length, reposts: (o.reposts || []).length, images: (o.images || []).length }; });
    }
  };
  window.MyFeedStores = { idb: Idb };
  window.MyFeedStore = Idb; // 다른 어댑터(supabase-store.js)가 로드되면 이 값을 교체한다.
})();
