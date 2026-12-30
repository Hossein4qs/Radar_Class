
// نسخه‌ی کش رو هر بار که فایل‌ها رو آپدیت می‌کنی عوض کن
var CACHE_NAME = "course-app-v7.8";
var APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./database.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-192-maskable.png",
  "./icons/icon-512-maskable.png"
];

self.addEventListener("install", function(event){
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function(cache){ return cache.addAll(APP_SHELL); })
      .then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function(event){
  event.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(
        keys.filter(function(k){ return k !== CACHE_NAME; })
            .map(function(k){ return caches.delete(k); })
      );
    }).then(function(){ return self.clients.claim(); })
  );
});

function networkFirst(req){
  return fetch(req).then(function(res){
    var copy = res.clone();
    caches.open(CACHE_NAME).then(function(cache){ cache.put(req, copy); });
    return res;
  }).catch(function(){
    return caches.match(req).then(function(cached){
      return cached || caches.match("./index.html");
    });
  });
}

function cacheFirst(req){
  return caches.match(req).then(function(cached){
    return cached || fetch(req).then(function(res){
      var copy = res.clone();
      caches.open(CACHE_NAME).then(function(cache){ cache.put(req, copy); });
      return res;
    });
  });
}

self.addEventListener("fetch", function(event){
  var req = event.request;
  if(req.method !== "GET") return;

  var isPage = req.mode === "navigate" || req.url.indexOf("index.html") > -1;
  var isData = req.url.indexOf("database.js") > -1;

  if(isPage || isData){
    event.respondWith(networkFirst(req));
    return;
  }

  event.respondWith(cacheFirst(req));
});