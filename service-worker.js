// فایل‌ها فوراً از حافظه باز می‌شن و نسخه‌ی تازه در پس‌زمینه دانلود می‌شه (دفعه‌ی بعد دیده می‌شه)
var CACHE_NAME = "course-app-v8.0";
var SHELL = ["./index.html", "./styles.css", "./app.js", "./install.js", "./database.js", "./manifest.json"];
var ICONS = ["./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-192-maskable.png", "./icons/icon-512-maskable.png"];

// همه‌ی فایل‌ها با هم عوض می‌شن تا HTML و JS از دو نسخه‌ی مختلف قاطی نشن
function refresh(){
  return Promise.all(SHELL.map(function(url){
    return fetch(url, {cache:"no-cache"}).then(function(res){
      if(!res.ok) throw new Error(url);
      return [url, res];
    });
  })).then(function(list){
    return caches.open(CACHE_NAME).then(function(cache){
      return Promise.all(list.map(function(x){ return cache.put(x[0], x[1]); }));
    });
  });
}

self.addEventListener("install", function(event){
  event.waitUntil(
    refresh()
      .then(function(){ return caches.open(CACHE_NAME); })
      .then(function(cache){ return cache.addAll(ICONS); })
      .then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function(event){
  event.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== CACHE_NAME; }).map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function(event){
  var req = event.request;
  // درخواست به سایت‌های دیگه (مثل تاریخ آپدیت از گیت‌هاب) همیشه از شبکه
  if(req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  var page = req.mode === "navigate";
  event.respondWith(
    caches.open(CACHE_NAME).then(function(cache){
      return cache.match(page ? "./index.html" : req, {ignoreSearch:true});
    }).then(function(cached){ return cached || fetch(req); })
  );
  // چند ثانیه صبر می‌کنیم تا صفحه‌ی فعلی کامل از نسخه‌ی قبلی لود بشه
  if(page) event.waitUntil(new Promise(function(done){ setTimeout(done, 4000); }).then(refresh).catch(function(){}));
});
