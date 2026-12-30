/* ================= نصب اپ (Add to Home Screen) ================= */
(function(){
  var installBtn = document.getElementById("installBtn");
  var iosHint = document.getElementById("iosHint");
  var deferredPrompt = null, celebrated = false;
  var isStandalone = function(){
    return window.matchMedia("(display-mode: standalone)").matches || window.matchMedia("(display-mode: fullscreen)").matches
        || window.matchMedia("(display-mode: minimal-ui)").matches || window.navigator.standalone === true;
  };
  // وضعیت «نصب شده» رو یادمون نگه می‌داریم تا بعد از رفرش دوباره دکمه‌ی نصب نیاد
  var KEY = "usc_installed";
  function wasInstalled(){ try{ return localStorage.getItem(KEY) === "1"; }catch(e){ return false; } }
  function markInstalled(){ try{ localStorage.setItem(KEY, "1"); }catch(e){} }
  function clearInstalled(){ try{ localStorage.removeItem(KEY); }catch(e){} }
  // کاربر نصب رو لغو کرده → دیگه دکمه رو نشون نمی‌دیم
  var NO_KEY = "usc_install_dismissed";
  function wasDismissed(){ try{ return localStorage.getItem(NO_KEY) === "1"; }catch(e){ return false; } }
  function dismiss(){
    try{ localStorage.setItem(NO_KEY, "1"); }catch(e){}
    installBtn.classList.add("cancel");
    installBtn.querySelector(".lbl").textContent = "لغو شد";
    setTimeout(function(){
      installBtn.style.maxWidth = installBtn.offsetWidth + "px";
      void installBtn.offsetWidth;
      installBtn.classList.add("leaving");
      installBtn.style.maxWidth = "0px";
      setTimeout(function(){ installBtn.hidden = true; }, 600);
    }, 900);
  }
  if(isStandalone()) markInstalled();          // اپ از روی صفحه‌ی اصلی باز شده
  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
              (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  // کروم/اج می‌تونن بگن اپ همین سایت نصبه یا نه (related_applications توی manifest.json)
  function checkInstalled(){
    if(!navigator.getInstalledRelatedApps) return Promise.resolve(false);
    return navigator.getInstalledRelatedApps()
      .then(function(apps){ return apps.length > 0; })
      .catch(function(){ return false; });
  }

  // بعد از نصب موفق: دکمه پاپ می‌زنه، فلش تیک می‌شه، بعد محو و جمع می‌شه
  function celebrate(){
    if(celebrated) return;
    celebrated = true;
    markInstalled();
    deferredPrompt = null;
    iosHint.hidden = true;
    installBtn.hidden = false;
    installBtn.classList.remove("cancel", "leaving");
    installBtn.style.maxWidth = "";
    installBtn.classList.add("done");
    installBtn.querySelector(".lbl").textContent = "نصب شد";
    setTimeout(function(){
      installBtn.style.maxWidth = installBtn.offsetWidth + "px";
      void installBtn.offsetWidth;
      installBtn.classList.add("leaving");
      installBtn.style.maxWidth = "0px";
      setTimeout(function(){ installBtn.hidden = true; }, 600);
    }, 1500);
  }

  // اندروید/دسکتاپ (کروم/اج): مرورگر وقتی اپ قابل نصب باشه این رویداد رو می‌فرسته
  window.addEventListener("beforeinstallprompt", function(e){
    e.preventDefault();
    deferredPrompt = e;
    // اگه مرورگر خودش میگه قابل نصبه، یعنی نصب نیست (مثلاً بعد از حذف اپ) → نشانه‌ی قبلی پاک می‌شه
    // ولی قبلش می‌پرسیم اپ روی دستگاه نصب هست یا نه (برای وقتی که از لینک وارد سایت می‌شن)
    checkInstalled().then(function(installed){
      if(isStandalone() || celebrated || wasDismissed()) return;
      if(installed){ markInstalled(); installBtn.hidden = true; }
      else { clearInstalled(); installBtn.hidden = false; }
    });
  });
  // iOS رویداد نصب نداره → دکمه رو نشون می‌دیم و راهنما باز می‌شه
  if(isIOS && !isStandalone() && !wasInstalled() && !wasDismissed()) installBtn.hidden = false;

  installBtn.addEventListener("click", function(){
    if(celebrated || installBtn.classList.contains("cancel")) return;
    if(deferredPrompt){
      var p = deferredPrompt;
      deferredPrompt = null;
      p.prompt();
      p.userChoice.then(function(choice){
        if(choice && choice.outcome === "accepted") celebrate();
        else dismiss();
      });
    } else if(isIOS){
      iosHint.hidden = false;
    }
  });
  // iOS نصب رو به صفحه خبر نمی‌ده؛ بعد از دیدن راهنما فرض می‌کنیم نصب شده و دکمه جمع می‌شه
  document.getElementById("iosClose").addEventListener("click", function(){
    iosHint.hidden = true;
    dismiss();
  });
  window.addEventListener("appinstalled", celebrate);

  // راه نصب دائمی از پنجره‌ی اطلاعات (حتی بعد از لغو)
  var infoInstall = document.getElementById("infoInstall");
  if(isStandalone()) infoInstall.hidden = true;
  infoInstall.addEventListener("click", function(){
    var lbl = document.getElementById("infoInstallLbl");
    if(deferredPrompt){
      var p = deferredPrompt; deferredPrompt = null;
      p.prompt();
      p.userChoice.then(function(c){ if(c && c.outcome === "accepted") celebrate(); });
    } else if(isIOS){
      document.getElementById("infoClose").click();
      iosHint.hidden = false;
    } else {
      lbl.textContent = "از منوی مرورگر «نصب برنامه» یا «افزودن به صفحه‌ی اصلی» را بزن";
    }
  });
})();

