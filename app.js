(function(){
"use strict";

/* ================= نرمال‌سازی متن فارسی ================= */
var FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹", AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
function normalizePersian(str){
  if(!str) return "";
  str = String(str);
  var out = "";
  for(var i=0;i<str.length;i++){
    var ch = str[i];
    var fi = FA_DIGITS.indexOf(ch), ai = AR_DIGITS.indexOf(ch);
    if(fi>-1) out += fi;
    else if(ai>-1) out += ai;
    else out += ch;
  }
  out = out
    .replace(/\u064A/g,"\u06CC")   // ي -> ی
    .replace(/[\u064A\u0649\u0626]/g,"\u06CC") // ي ى ئ -> ی
    .replace(/\u0643/g,"\u06A9")   // ك -> ک
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g,"") // اعراب
    .replace(/\u0640/g,"")         // کشیده
    .replace(/[\s\u200c]+/g," ")
    .trim()
    .toLowerCase();
  return out;
}
function normalizeSearch(str){
  return normalizePersian(str).replace(/[\s\u200c]+/g,"");
}

/* ================= روزهای هفته ================= */
var DAY_KEYS   = ["شنبه","یکشنبه","دوشنبه","سهشنبه","چهارشنبه","پنجشنبه","جمعه"];
var DAY_LABEL  = {"شنبه":"شنبه","یکشنبه":"یک‌شنبه","دوشنبه":"دوشنبه","سهشنبه":"سه‌شنبه","چهارشنبه":"چهارشنبه","پنجشنبه":"پنج‌شنبه","جمعه":"جمعه"};
var DAY_SHORT  = {"شنبه":"ش","یکشنبه":"ی","دوشنبه":"د","سهشنبه":"س","چهارشنبه":"چ","پنجشنبه":"پ","جمعه":"ج"};
function canonDay(raw){
  var n = normalizeSearch(raw);
  for(var i=0;i<DAY_KEYS.length;i++){ if(n === DAY_KEYS[i]) return DAY_KEYS[i]; }
  // چند حالت رایج نگارشی دیگه
  if(n.indexOf("یك") === 0) n = "یک" + n.slice(2);
  for(var j=0;j<DAY_KEYS.length;j++){ if(n === DAY_KEYS[j]) return DAY_KEYS[j]; }
  return null;
}
function toMin(t){
  if(!t) return null;
  var p = t.split(":"); if(p.length<2) return null;
  var h = parseInt(p[0],10), m = parseInt(p[1],10);
  if(isNaN(h)||isNaN(m)) return null;
  return h*60+m;
}
function fmtMin(m){
  var h = Math.floor(m/60), mm = m%60;
  return (h<10?"0":"")+h+":"+(mm<10?"0":"")+mm;
}

/* ================= آماده‌سازی دیتا ================= */
var COURSES = (window.COURSES || []);
var SESSIONS = [];
var placeSet = {};

COURSES.forEach(function(course, idx){
  // فاصله‌ها رو نگه می‌داریم (بر خلاف normalizeSearch) چون قراره کلمه‌به‌کلمه چک کنیم
  // تا «رضایی احمد» و «احمد رضایی» هر دو پیدا بشن
  course.__search = normalizePersian((course["نام درس"]||"") + " " + (course["نام استاد"]||""));
  var sessions = course["زمان و مكان ارائه"] || [];
  sessions.forEach(function(s){
    var day = canonDay(s["روز"]);
    var start = toMin(s["ساعت شروع"]), end = toMin(s["ساعت پایان"]);
    if(day===null || start===null || end===null) return;
    var place = (s["مکان"]||"").trim();
    if(place) placeSet[place] = true;
    SESSIONS.push({
      courseIdx: idx, day: day, start:start, end:end,
      place: place, roomNum: s["شماره_کلاس"] || null, type: s["نوع"]||""
    });
  });
});

var ALL_PLACES = Object.keys(placeSet).sort(function(a,b){
  var na = a.match(/\d+/), nb = b.match(/\d+/);
  if(na && nb) return parseInt(na[0],10) - parseInt(nb[0],10);
  if(na) return -1; if(nb) return 1;
  return a.localeCompare(b,"fa");
});

// کلاس‌های مجازی توی تب «کلاس خالی» نمایش داده نمی‌شن (بقیه‌ی تب‌ها تغییری نمی‌کنن)
var FREE_PLACES = ALL_PLACES.filter(function(p){ return normalizeSearch(p).indexOf("مجازی") === -1; });

var TIME_SET = {};
SESSIONS.forEach(function(s){ TIME_SET[s.start]=1; TIME_SET[s.end]=1; });
var TIME_MARKS = Object.keys(TIME_SET).map(Number).sort(function(a,b){return a-b;});
if(TIME_MARKS.length===0){ for(var h=8; h<=20; h++) TIME_MARKS.push(h*60); }

/* ================= سوییچ تب‌ها ================= */
var tabs = document.querySelectorAll(".tab");
var views = { search: document.getElementById("view-search"), free: document.getElementById("view-free") };
var TAB_ORDER = ["search","free"];
var tabIndicator = document.getElementById("tabIndicator");
if(tabIndicator) tabIndicator.style.width = "calc(100% / " + TAB_ORDER.length + ")";
function moveTabIndicator(name){
  var idx = TAB_ORDER.indexOf(name);
  if(idx === -1 || !tabIndicator) return;
  tabIndicator.style.insetInlineStart = "calc(" + idx + " * (100% / " + TAB_ORDER.length + "))";
}
function activateTab(name){
  tabs.forEach(function(b){ b.classList.toggle("sel", b.dataset.view === name); });
  Object.keys(views).forEach(function(k){ views[k].classList.toggle("active", k === name); });
  moveTabIndicator(name);
}
moveTabIndicator("search");
tabs.forEach(function(btn){
  btn.addEventListener("click", function(){
    if(btn.dataset.view === "search" && btn.classList.contains("sel")) searchHome();
  }, true);
  btn.addEventListener("click", function(){ activateTab(btn.dataset.view); });
});

/* سوایپ چپ/راست روی صفحه برای رفتن بین تب‌ها (RTL: کشیدن به راست = تب بعدی)
   روی جدول برنامه، فیلدهای ورودی، بات‌شیت و هر ناحیه‌ی افقی‌اسکرول کار نمی‌کنه */
var swipeStart = null;
function swipeBlocked(el){
  if(!el || el.nodeType !== 1) return true;
  if(el.closest("input,select,textarea,.grid-wrap,.sched,.sheet,.sheet-backdrop,.ios-hint,.suggest-list,.tabbar")) return true;
  if(sheet.classList.contains("show")) return true;
  while(el && el !== document.body){
    var cs = getComputedStyle(el);
    if(/(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1) return true;
    el = el.parentElement;
  }
  return false;
}
document.addEventListener("touchstart", function(e){
  swipeStart = null;
  if(e.touches.length !== 1) return;
  var t = e.touches[0];
  if(t.clientX < 24 || t.clientX > window.innerWidth - 24) return; // لبه‌ها برای ژست برگشت سیستم
  if(swipeBlocked(e.target)) return;
  swipeStart = { x:t.clientX, y:t.clientY };
}, {passive:true});
document.addEventListener("touchend", function(e){
  if(!swipeStart) return;
  var t = e.changedTouches[0];
  var dx = t.clientX - swipeStart.x, dy = t.clientY - swipeStart.y;
  swipeStart = null;
  if(Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
  var selTab = document.querySelector(".tab.sel");
  var cur = selTab ? TAB_ORDER.indexOf(selTab.dataset.view) : -1;
  if(cur === -1) return;
  var next = cur + (dx > 0 ? 1 : -1);
  if(next < 0 || next >= TAB_ORDER.length) return;
  activateTab(TAB_ORDER[next]);
  window.scrollTo(0,0);
}, {passive:true});
document.addEventListener("touchcancel", function(){ swipeStart = null; }, {passive:true});

/* ================= تم روشن/تیره ================= */
var themeBtn = document.getElementById("themeBtn");
var themeBusy = false;
function syncThemeIcon(){
  var cur = document.documentElement.getAttribute("data-theme");
  var dark = cur ? cur==="dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  themeBtn.classList.toggle("is-dark", dark);
}
try{
  var savedTheme = localStorage.getItem("theme");
  if(savedTheme) document.documentElement.setAttribute("data-theme", savedTheme);
}catch(e){}
syncThemeIcon();
try{ window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", syncThemeIcon); }catch(e){}
themeBtn.addEventListener("click", function(){
  var root = document.documentElement;
  var cur = root.getAttribute("data-theme");
  var isDark = cur ? cur==="dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  var next = isDark ? "light" : "dark";
  function apply(){
    root.setAttribute("data-theme", next);
    try{ localStorage.setItem("theme", next); }catch(e){}
    syncThemeIcon();
  }
  if(themeBusy) { apply(); return; }
  if(document.startViewTransition){
    themeBusy = true;
    var r = themeBtn.getBoundingClientRect();
    var x = r.left + r.width/2, y = r.top + r.height/2;
    var endR = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    root.classList.add("theme-vt");
    var vt = document.startViewTransition(apply);
    vt.ready.then(function(){
      root.animate(
        { clipPath:["circle(0px at "+x+"px "+y+"px)", "circle("+endR+"px at "+x+"px "+y+"px)"] },
        { duration:700, easing:"cubic-bezier(.4,0,.2,1)", pseudoElement:"::view-transition-new(root)" }
      );
    }).catch(function(){});
    vt.finished.finally(function(){ root.classList.remove("theme-vt"); themeBusy = false; });
  } else {
    root.classList.add("theme-fade");
    apply();
    setTimeout(function(){ root.classList.remove("theme-fade"); }, 550);
  }
});

/* ================= بات‌شیت جزئیات ================= */
var sheet = document.getElementById("sheet"), backdrop = document.getElementById("sheetBackdrop"), sheetContent = document.getElementById("sheetContent");
var mergedState = null; // { idxs:[...], pos:0 } وقتی چند درس هم‌زمان با کشو نمایش داده می‌شن
// هر کشو یه خونه توی تاریخچه داره تا دکمه‌ی برگشت گوشی ببنددش
var modal = window.modal = {
  close:null, ignore:false,
  open:function(closeFn){
    modal.close = closeFn;
    if(!(history.state && history.state.sheet)) history.pushState(Object.assign({}, history.state, {sheet:1}), "");
  },
  gone:function(keep){
    modal.close = null;
    if(!keep && history.state && history.state.sheet){ modal.ignore = true; history.back(); }
  }
};
function showSheetEl(){ sheet.classList.add("show"); backdrop.classList.add("show"); modal.open(closeSheet); }
function openSheet(html){
  mergedState = null;
  sheetContent.innerHTML = html;
  showSheetEl();
}
function closeSheet(keep){ sheet.classList.remove("show"); backdrop.classList.remove("show"); mergedState = null; modal.gone(keep === true); }
/* قفل اسکرول: تا وقتی کشو بازه، فقط خودِ کشو اسکرول می‌شه نه صفحه‌ی پشتش */
var infoSheetEl = document.getElementById("infoSheet");
function openedSheet(){
  return sheet.classList.contains("show") ? sheet : (infoSheetEl && infoSheetEl.classList.contains("show") ? infoSheetEl : null);
}
function syncScrollLock(){ document.documentElement.classList.toggle("sheet-open", !!openedSheet()); }
if(window.MutationObserver){
  var lockObs = new MutationObserver(syncScrollLock);
  lockObs.observe(sheet, { attributes:true, attributeFilter:["class"] });
  if(infoSheetEl) lockObs.observe(infoSheetEl, { attributes:true, attributeFilter:["class"] });
}
// iOS گاهی overflow:hidden رو نادیده می‌گیره؛ لمس بیرون از کشو یا روی کشویی که اسکرول نداره رو می‌بندیم
document.addEventListener("touchmove", function(e){
  var o = openedSheet(); if(!o) return;
  if(!o.contains(e.target) || o.scrollHeight <= o.clientHeight + 1) e.preventDefault();
}, {passive:false});
document.getElementById("sheetClose").addEventListener("click", closeSheetTransition);
backdrop.addEventListener("click", closeSheetTransition);

/* ================= اشتراک‌گذاری ================= */
function shareBtn(kind, name){
  if(!name) return "";
  return "<button class='share-btn' type='button' data-kind='"+kind+"' data-name='"+escapeHTML(name)+"'>"
    + "<svg viewBox='0 0 24 24' aria-hidden='true'><circle cx='18' cy='5' r='3'/><circle cx='6' cy='12' r='3'/><circle cx='18' cy='19' r='3'/><path d='m8.6 10.5 6.8-4M8.6 13.5l6.8 4'/></svg>اشتراک‌گذاری" + "</button>";
}
function slug(x){ return String(x).replace(/[\s\u200c()\[\].,،:#%_]+/g,"_").replace(/^_+|_+$/g,""); }
function findCourse(code){ return COURSES.filter(function(c){ return c["شماره و گروه درس"] === code; })[0]; }
function toast(msg){
  var t = document.createElement("div"); t.className = "toast"; t.setAttribute("role","status"); t.textContent = msg;
  document.body.appendChild(t); setTimeout(function(){ t.remove(); }, 2200);
}
document.addEventListener("click", function(e){
  var b = e.target.closest(".share-btn"); if(!b) return;
  var kind = b.dataset.kind, name = b.dataset.name;
  // اسم فارسی همون‌طور خوانا توی لینک می‌مونه (فاصله و پرانتز → خط زیر)
  var url = location.href.split("#")[0] + "#" + kind + "=" + (kind === "class" ? name : slug(name));
  var text = "برنامه‌ی هفتگی " + KIND[kind] + ": " + name;
  if(kind === "class"){
    var c = findCourse(name);
    text = [c["نام درس"], "استاد: " + (c["نام استاد"]||"—"), "کد درس: " + name.replace(/_/g,"-"), c["زمان و مكان ارائه متن"]].filter(Boolean).join("\n");
  }
  function copy(){
    var p = navigator.clipboard ? navigator.clipboard.writeText(text + "\n" + url) : Promise.reject();
    p.then(function(){ toast("متن و لینک کپی شد"); }, function(){ toast("اشتراک‌گذاری در این مرورگر ممکن نشد"); });
  }
  if(navigator.share) navigator.share({ title:"USC Radar", text:text + "\n" + url }).catch(function(err){ if(err.name !== "AbortError") copy(); });
  else copy();
});
// باز کردن لینکی که به اشتراک گذاشته شده
function openShared(){
  var m = location.hash.match(/^#(prof|course|room|class)=(.+)$/); if(!m) return;
  var name; try{ name = decodeURIComponent(m[2]); }catch(e){ return; }
  history.replaceState(null, "", location.pathname + location.search);
  closeSheet();
  if(m[1] === "class"){ var c = findCourse(name); if(c) openSheet(courseDetailHTML(c)); return; }
  var key = slug(name), en = m[1] === "room"
    ? ALL_PLACES.filter(function(p){ return slug(p) === key; }).map(function(p){ return { kind:"room", name:p }; })[0]
    : PROF_ENTRIES.filter(function(x){ return x.kind === m[1] && slug(x.name) === key; })[0];
  if(en){ activateTab("search"); openEntry(en); }
}
window.addEventListener("hashchange", openShared);
setTimeout(openShared, 0);

function courseLinksHTML(course){
  var idx = COURSES.indexOf(course), seen = {};
  function row(kind, label, name){
    if(seen[kind+name]) return "";
    seen[kind+name] = true;
    return "<button class='entry go-link' type='button' data-kind='"+kind+"' data-name='"+escapeHTML(name).replace(/'/g,"&#39;")+"'>"
      + "<span class='kind k-"+kind+"'>"+label+"</span><span class='en-name'>"+escapeHTML(name)+"</span><span class='en-go'>برنامه‌ی هفتگی ‹</span></button>";
  }
  var rows = splitProfs(course["نام استاد"]).map(function(n){
    var en = PROF_MAP[normalizePersian(n)];
    return en ? row("prof", "استاد", en.name) : "";
  }).join("") + SESSIONS.map(function(x){
    return x.courseIdx === idx && x.place ? row("room", "کلاس", x.place) : "";
  }).join("");
  return rows ? "<div class='entry-strip'>" + rows + "</div>" : "";
}
function courseDetailHTML(course){
  var cap = course["ظرفیت"], reg = course["ثبت نام شده"];
  var pct = cap ? Math.min(100, Math.round((reg/cap)*100)) : 0;
  var full = cap!=null && reg!=null && reg>=cap;
  var html = "";
  html += "<h2>"+escapeHTML(course["نام درس"]||"")+"</h2>";
  html += shareBtn("class", course["شماره و گروه درس"]);
  html += courseLinksHTML(course);
  html += "<div class='info-grid'>";
  html += ["دانشكده","گروه آموزشي"].map(function(k){
    var v = val(course,k), isFac = k === "دانشكده";
    return "<button type='button' class='info-box facet-link' data-k='"+(isFac?"f":"d")+"' data-v='"+escapeHTML(v)+"' data-f='"+escapeHTML(val(course,"دانشكده"))+"'"+(v?"":" disabled")+">"
      + "<div class='k'>"+(isFac?"دانشکده":"گروه آموزشی")+"</div><div class='v'>"+escapeHTML(v||"—")+(v?" ‹":"")+"</div></button>";
  }).join("");
  html += infoBox("ظرفیت / ثبت‌نام", (reg!=null?reg:"—")+" از "+(cap!=null?cap:"—"));
  html += infoBox("کد درس", String(course["شماره و گروه درس"] || "—").replace(/_/g,"-"), true);
  html += infoBox("واحد", (course["کل"]!=null?course["کل"]:"—")+(course["ع"]?(" ("+course["ع"]+" عملی)"):""));
  html += infoBox("جنسیت", course["جنسيت"]||"—");
  html += "</div>";
  html += "<div class='block-title'>زمان و مکان ارائه</div><pre>"+escapeHTML(course["زمان و مكان ارائه متن"]||"—")+"</pre>";
  if(course["زمان و مكان امتحان متن"]){
    html += "<div class='block-title'>زمان و مکان امتحان</div><pre>"+escapeHTML(course["زمان و مكان امتحان متن"])+"</pre>";
  }
  if(course["توضيحات متن"]){
    html += "<div class='block-title'>توضیحات</div><pre>"+escapeHTML(course["توضيحات متن"])+"</pre>";
  }
  return html;
}
function infoBox(k,v,ltr){ return "<div class='info-box'><div class='k'>"+k+"</div><div class='v'"+(ltr?" dir='ltr' style='text-align:right'":"")+">"+escapeHTML(String(v))+"</div></div>"; }
function escapeHTML(s){ return String(s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }

// چند درس که سر یه ساعت و یه کلاس هستن (معمولاً چون برای رشته‌های مختلف با
// ظرفیت/نام جدا توی دیتابیس ثبت شدن) رو به‌صورت کشویی (سوایپ یا دکمه) نشون می‌ده
function openMergedSheet(idxs){
  mergedState = { idxs: idxs, pos: 0 };
  renderMergedCourse();
  showSheetEl();
}
// فلش‌ها با SVG کشیده می‌شن (نه کاراکتر متنی) تا توی راست‌به‌چپ آینه نشن:
// دکمه‌ی سمت راست = درس قبلی و فلشش به راست؛ دکمه‌ی سمت چپ = درس بعدی و فلشش به چپ
var CAR_ICON_R = "<svg viewBox='0 0 24 24'><path d='m9 6 6 6-6 6'/></svg>";
var CAR_ICON_L = "<svg viewBox='0 0 24 24'><path d='m15 6-6 6 6 6'/></svg>";
var carBusy = null;   // تابعی که انیمیشن در حال اجرا رو سریع تموم می‌کنه
function carCountText(){ return (mergedState.pos+1)+" از "+mergedState.idxs.length+" درس هم‌زمان"; }
function updateCarNav(){
  var prevBtn = document.getElementById("carPrev"), nextBtn = document.getElementById("carNext"), cnt = document.getElementById("carCount");
  if(prevBtn) prevBtn.disabled = mergedState.pos === 0;
  if(nextBtn) nextBtn.disabled = mergedState.pos === mergedState.idxs.length-1;
  if(cnt) cnt.textContent = carCountText();
}
function renderMergedCourse(){
  if(!mergedState) return;
  carBusy = null;
  var c = COURSES[mergedState.idxs[mergedState.pos]];
  sheetContent.innerHTML = "<div class='carousel-nav'>"
    + "<button class='car-btn' id='carPrev' aria-label='درس قبلی'>"+CAR_ICON_R+"</button>"
    + "<span class='car-count' id='carCount'></span>"
    + "<button class='car-btn' id='carNext' aria-label='درس بعدی'>"+CAR_ICON_L+"</button>"
    + "</div>"
    + "<div class='car-flip-stage' id='carStage'><div class='car-slide' id='carSlide'>"+courseDetailHTML(c)+"</div></div>";
  document.getElementById("carPrev").addEventListener("click", function(){ moveMerged(-1); });
  document.getElementById("carNext").addEventListener("click", function(){ moveMerged(1); });
  updateCarNav();
}
function moveMerged(delta){
  if(!mergedState) return;
  if(carBusy) carBusy();                       // کلیک پشت‌سرهم: اول انیمیشن قبلی تموم می‌شه، بعد این یکی
  var next = mergedState.pos + delta;
  if(next<0 || next>=mergedState.idxs.length) return;
  mergedState.pos = next;
  updateCarNav();
  var stage = document.getElementById("carStage"), old = document.getElementById("carSlide");
  var fresh = document.createElement("div");
  fresh.className = "car-slide"; fresh.id = "carSlide";
  fresh.innerHTML = courseDetailHTML(COURSES[mergedState.idxs[next]]);
  if(!stage || !old || !stage.animate){ renderMergedCourse(); return; }
  // RTL: «بعدی» = درس فعلی به چپ می‌ره و درس جدید از راست میاد
  var dir = delta > 0 ? -1 : 1, travel = 28;
  var fromH = stage.offsetHeight;
  old.removeAttribute("id"); old.classList.add("leaving");
  stage.appendChild(fresh);
  var toH = fresh.offsetHeight;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var dur = reduce ? 0 : 280, ease = "cubic-bezier(.25,.8,.25,1)", anims = [];
  stage.style.height = fromH+"px";
  anims.push(old.animate([{ transform:"translateX(0)", opacity:1 }, { transform:"translateX("+(dir*travel)+"%)", opacity:0 }], { duration:dur*0.8, easing:ease, fill:"forwards" }));
  anims.push(fresh.animate([{ transform:"translateX("+(-dir*travel)+"%)", opacity:0 }, { transform:"translateX(0)", opacity:1 }], { duration:dur, easing:ease, fill:"backwards" }));
  anims.push(stage.animate([{ height:fromH+"px" }, { height:toH+"px" }], { duration:dur, easing:ease }));
  var done = false;
  function finish(){
    if(done) return; done = true; carBusy = null;
    anims.forEach(function(a){ try{ a.cancel(); }catch(e){} });
    if(old.parentNode) old.parentNode.removeChild(old);
    stage.style.height = "";
  }
  carBusy = finish;
  anims[2].onfinish = finish;
  setTimeout(finish, dur + 120);               // پشتیبان
}
/* ================= Shared Element Transition (کارت ↔ کشوی جزئیات) ================= */
// از View Transitions API استفاده می‌کنیم: به کارت/بلاکی که کلیک شده و به بات‌شیت
// یه view-transition-name مشترک می‌دیم تا مرورگر خودش انیمیشن مورف بین‌شون رو بسازه.
// اگه مرورگر ازش پشتیبانی نکنه، به همون باز/بسته شدن سادهٔ قبلی برمی‌گردیم.
var lastSheetTrigger = null;
var SHARED_NAME = "course-detail";
function clearSharedNames(){
  document.querySelectorAll(".vt-shared").forEach(function(el){
    el.style.viewTransitionName = "";
    el.classList.remove("vt-shared");
  });
}
function withSharedTransition(trigger, mutate){
  if(!document.startViewTransition || !trigger){
    mutate();
    lastSheetTrigger = trigger || null;
    return;
  }
  clearSharedNames();
  trigger.style.viewTransitionName = SHARED_NAME;
  trigger.classList.add("vt-shared");
  sheet.classList.add("vt-active");
  var vt = document.startViewTransition(function(){
    trigger.style.viewTransitionName = "";
    trigger.classList.remove("vt-shared");
    mutate();
    sheet.style.viewTransitionName = SHARED_NAME;
    sheet.classList.add("vt-shared");
  });
  lastSheetTrigger = trigger;
  vt.finished.finally(function(){
    sheet.style.viewTransitionName = "";
    sheet.classList.remove("vt-shared", "vt-active");
  });
}
function openSheetTransition(trigger, html){
  withSharedTransition(trigger, function(){ openSheet(html); });
}
function openMergedSheetTransition(trigger, idxs){
  withSharedTransition(trigger, function(){ openMergedSheet(idxs); });
}
function closeSheetTransition(){
  var trig = lastSheetTrigger;
  lastSheetTrigger = null;
  if(!document.startViewTransition || !trig || !document.body.contains(trig)){
    closeSheet();
    return;
  }
  clearSharedNames();
  sheet.style.viewTransitionName = SHARED_NAME;
  sheet.classList.add("vt-shared", "vt-active");
  var vt = document.startViewTransition(function(){
    sheet.style.viewTransitionName = "";
    sheet.classList.remove("vt-shared");
    closeSheet();
    trig.style.viewTransitionName = SHARED_NAME;
    trig.classList.add("vt-shared");
  });
  vt.finished.finally(function(){
    trig.style.viewTransitionName = "";
    trig.classList.remove("vt-shared");
    sheet.classList.remove("vt-active");
  });
}

// سوایپ روی بات‌شیت برای رفتن به درس هم‌زمان بعدی/قبلی
var touchStartX = null, touchStartY = null;
sheet.addEventListener("touchstart", function(e){
  if(e.touches.length !== 1){ touchStartX = null; return; }
  touchStartX = e.touches[0].clientX; touchStartY = e.touches[0].clientY;
}, {passive:true});
sheet.addEventListener("touchend", function(e){
  if(touchStartX===null || !mergedState){ touchStartX=null; return; }
  var dx = e.changedTouches[0].clientX - touchStartX, dy = e.changedTouches[0].clientY - touchStartY;
  touchStartX = null;
  if(Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)*1.5) return;   // اسکرول عمودی با سوایپ اشتباه گرفته نشه
  if(dx < 0) moveMerged(1); else moveMerged(-1);
}, {passive:true});
// کلیک روی کارت‌های داخل خودِ بات‌شیت (مثلاً از نتایج جستجو که داخل شیت باز شدن) هم جزئیات کامل رو باز کنه
sheetContent.addEventListener("click", function(e){
  var fl = e.target.closest(".facet-link");
  if(fl){ showList(fl.dataset.f, fl.dataset.k === "d" ? fl.dataset.v : ""); return; }
  var link = e.target.closest(".go-link");
  if(link){
    var en = findEntry({ kind:link.dataset.kind, name:link.dataset.name });
    if(en){ closeSheet(true); activateTab("search"); openEntry(en); }
    return;
  }
  var btn = e.target.closest(".course-card"); if(!btn) return;
  openSheetTransition(btn, courseDetailHTML(COURSES[Number(btn.dataset.idx)]));
});

/* ================= تب جستجو ================= */
var searchInput = document.getElementById("searchInput"), searchResults = document.getElementById("searchResults"), searchCount = document.getElementById("searchCount");
var searchTimer = null;
var searchFilter = "all", entryList = [];
var searchView = document.getElementById("view-search"), entryStrip = document.getElementById("entryStrip");
var searchEmpty = document.getElementById("searchEmpty"), profResult = document.getElementById("profResult");
document.getElementById("searchChips").addEventListener("click", function(e){
  var b = e.target.closest(".fchip"); if(!b) return;
  searchFilter = b.dataset.f;
  this.querySelectorAll(".fchip").forEach(function(c){ c.classList.toggle("sel", c === b); });
  this.style.setProperty("--f", Array.prototype.indexOf.call(this.querySelectorAll(".fchip"), b));
  runSearch();
  [entryStrip, searchCount, searchResults].forEach(function(el){
    if(el.animate) el.animate([{opacity:0, transform:"translateY(4px)"}, {opacity:1, transform:"none"}], {duration:180, easing:"ease"});
  });
});
/* ================= جستجوی هوشمند (غلط تایپی) ================= */
function fold(x){ return normalizePersian(x).replace(/[آأإ]/g,"ا").replace(/ؤ/g,"و").replace(/ة/g,"ه").replace(/[_\-()\[\].,،:]+/g," ").replace(/ +/g," ").trim(); }
function phon(x){ return x.replace(/[ذضظ]/g,"ز").replace(/[صث]/g,"س").replace(/ط/g,"ت").replace(/ح/g,"ه").replace(/غ/g,"ق").replace(/ع/g,"ا"); }
var DOCS = {};
function doc(text){
  if(DOCS[text]) return DOCS[text];
  var f = fold(text);
  return (DOCS[text] = { c:f.replace(/ /g,""), w:f.split(" "), pw:phon(f).split(" ") });
}
// 3 = اول یک کلمه، 2 = وسط کلمه یا چند کلمه‌ی چسبیده (مثل «کلاس606»)
function hit(words, t){
  var best = 0;
  for(var i=0;i<words.length;i++){
    var at = words[i].indexOf(t);
    if(at === 0) return 3;
    if(at > 0) best = 2;
    var joined = words[i], j = i+1, before = 0;
    while(joined.length < t.length && j < words.length){ before = joined.length; joined += words[j++]; }
    if(before && joined.indexOf(t) === 0 && (joined.length === t.length || t.length - before >= 2)) best = 2;
  }
  return best;
}
function queryTokens(raw){
  var t = fold(raw).split(" ").filter(Boolean);
  var u = t.filter(function(x){ return x !== "استاد" && x !== "دکتر"; });
  return u.length ? u : t;
}
// فاصله‌ی ویرایشی (با جابه‌جایی دو حرف) بین عبارت و ابتدای کلمه
function prefixDist(a, b){
  var prev2, prev = [], cur, i, j, m = Math.min(b.length, a.length+2);
  for(j=0;j<=m;j++) prev[j] = j;
  for(i=1;i<=a.length;i++){
    cur = [i];
    for(j=1;j<=m;j++){
      cur[j] = Math.min(prev[j]+1, cur[j-1]+1, prev[j-1] + (a[i-1]===b[j-1]?0:1));
      if(i>1 && j>1 && a[i-1]===b[j-2] && a[i-2]===b[j-1]) cur[j] = Math.min(cur[j], prev2[j-2]+1);
    }
    prev2 = prev; prev = cur;
  }
  return Math.min.apply(null, prev);
}
// امتیاز: دقیق >= 100 ، مشابه < 100 ، بی‌ربط = 0
function score(d, tokens){
  var total = 0, fuzzy = false;
  for(var i=0;i<tokens.length;i++){
    var t = tokens[i], pt = phon(t);
    var exact = hit(d.w, t), near = exact ? 0 : /\d/.test(t) ? -1 : hit(d.pw, pt);
    if(exact) total += exact;
    else if(near < 0) return 0;
    else if(near) total += near / 2;
    else {
      var max = t.length >= 6 ? 2 : t.length >= 3 ? 1 : 0, best = 9;
      for(var w=0; max && w<d.pw.length; w++) best = Math.min(best, prefixDist(pt, d.pw[w]));
      if(best > max) return 0;
      fuzzy = true; total += 1/(1+best);
    }
  }
  if(phon(d.c).indexOf(phon(tokens.join(""))) === 0) total += 3;
  return (fuzzy ? 0 : 100) + total;
}
// مرتب‌سازی بر اساس امتیاز؛ اگه نتیجه‌ی دقیق باشه، مشابه‌ها حذف می‌شن
function rank(list, textOf, tokens){
  var r = [];
  list.forEach(function(item, i){ var sc = score(doc(textOf(item)), tokens); if(sc) r.push({ item:item, sc:sc, i:i }); });
  r.sort(function(a,b){ return b.sc - a.sc || a.i - b.i; });
  if(r.length && r[0].sc >= 100) r = r.filter(function(x){ return x.sc >= 100; });
  var out = r.map(function(x){ return x.item; });
  out.fuzzy = r.length > 0 && r[0].sc < 100;
  return out;
}
var fac = "", dep = "", limit = 60, lastKey = "";
function val(c, k){ return String(c[k]||"").trim(); }
function inScope(i){ var c = COURSES[i]; return (!fac || val(c,"دانشكده")===fac) && (!dep || val(c,"گروه آموزشي")===dep); }
/* ----- کادرهای دانشکده و گروه: تایپ سمت راست، فلش سمت چپ کل فهرست ----- */
var facetsEl = document.querySelector(".facets"), combo = {}, pop = null;
function facetValues(key){
  var seen = {};
  COURSES.forEach(function(c){
    var v = val(c,key);
    if(v && (key === "دانشكده" || !fac || val(c,"دانشكده") === fac)) seen[v] = (seen[v]||0) + 1;
  });
  return { names:Object.keys(seen).sort(function(a,b){ return a.localeCompare(b,"fa"); }), count:seen };
}
function fillFacets(){
  ["fac","dep"].forEach(function(k){
    var v = k === "fac" ? fac : dep;
    combo[k].input.value = v;
    combo[k].box.classList.toggle("on", !!v);
  });
}
function closePop(){
  if(!pop) return;
  var old = pop; pop = null;
  old.el.classList.add("closing");
  setTimeout(function(){ old.el.remove(); }, 160);
  combo[old.k].box.classList.remove("open");
  combo[old.k].input.setAttribute("aria-expanded","false");
}
function pickFacet(k, v){
  if(k === "fac"){ if(v !== fac) dep = ""; fac = v; } else dep = v;
  closePop(); combo[k].input.blur(); fillFacets(); runSearch();
  [searchCount, searchResults].forEach(function(el){
    if(el.animate) el.animate([{opacity:0, transform:"translateY(6px)"}, {opacity:1, transform:"none"}], {duration:220, easing:"ease"});
  });
}
function showPop(k, query){
  if(pop && pop.k !== k) closePop();
  if(!pop){
    pop = { k:k, el:document.createElement("div") };
    pop.el.className = "combo-list"; pop.el.setAttribute("role","listbox");
    pop.el.style.top = (combo[k].box.offsetTop + combo[k].box.offsetHeight + 6) + "px";
    facetsEl.appendChild(pop.el);
    combo[k].box.classList.add("open");
    combo[k].input.setAttribute("aria-expanded","true");
  }
  var data = facetValues(k === "fac" ? "دانشكده" : "گروه آموزشي"), current = k === "fac" ? fac : dep;
  var tokens = fold(query).split(" ").filter(Boolean);
  var names = tokens.length ? rank(data.names, String, tokens) : data.names;
  function row(v, label, n, i){
    return "<button type='button' role='option' class='" + (v === current ? "sel" : "") + "' data-v='" + escapeHTML(v) + "' style='--i:" + Math.min(i,8) + "'><span>" + escapeHTML(label) + "</span><small>" + n + "</small></button>";
  }
  var html = tokens.length ? "" : row("", k === "fac" ? "همه‌ی دانشکده‌ها" : "همه‌ی گروه‌ها", "", 0);
  html += names.map(function(v,i){ return row(v, v, data.count[v] + " درس", i+1); }).join("");
  pop.el.innerHTML = html || "<div class='empty-state'>موردی پیدا نشد.</div>";
}
["fac","dep"].forEach(function(k){
  var box = document.getElementById(k+"Box"), input = box.querySelector("input"), arrow = box.querySelector("button");
  combo[k] = { box:box, input:input };
  input.addEventListener("focus", function(){ if(pop && pop.k !== k) closePop(); input.select(); });
  input.addEventListener("input", function(){
    if(input.value.trim()) showPop(k, input.value); else closePop();
  });
  input.addEventListener("keydown", function(e){
    if(e.key === "Escape"){ closePop(); fillFacets(); }
    if(e.key === "Enter" && pop){ var first = pop.el.querySelector("button"); if(first) pickFacet(k, first.dataset.v); }
  });
  arrow.addEventListener("click", function(){
    var wasOpen = pop && pop.k === k;
    closePop(); fillFacets();
    if(!wasOpen){ if(document.activeElement) document.activeElement.blur(); showPop(k, ""); }
  });
});
facetsEl.addEventListener("click", function(e){
  var b = e.target.closest(".combo-list button");
  if(b && pop) pickFacet(pop.k, b.dataset.v);
});
document.addEventListener("click", function(e){
  if(pop && !facetsEl.contains(e.target)){ closePop(); fillFacets(); }
});
setTimeout(fillFacets, 0);
// از کارت درس: لیست درس‌های یک دانشکده یا گروه
function showList(f, d){
  if(history.state && history.state.d){ closeSheet(true); history.replaceState(null, ""); } else closeSheet();
  searchInput.value = ""; fac = f; dep = d; fillFacets();
  searchView.classList.remove("sched-mode"); profResult.innerHTML = "";
  activateTab("search");
  document.querySelector('#searchChips [data-f="all"]').click();
  window.scrollTo(0,0);
}
function renderEntryStrip(tokens){
  entryList = [];
  var scoped = !!(fac || dep), places = {};
  if(scoped) SESSIONS.forEach(function(x){ if(inScope(x.courseIdx)) places[x.place] = 1; });
  if(tokens.length || (scoped && searchFilter === "room")){
    var pool = PROF_ENTRIES.filter(function(en){ return (searchFilter === "all" || en.kind === searchFilter) && (!scoped || en.idxs.some(inScope)); });
    entryList = rank(pool, function(en){ return en.name; }, tokens).slice(0,3);
    // کلاس‌ها: توی «همه» حداکثر ۳ تا، با فیلتر «کلاس» حداکثر ۲۵ تا
    if(searchFilter === "all" || searchFilter === "room"){
      var rooms = rank(ALL_PLACES.filter(function(p){ return !scoped || places[p]; }), String, tokens);
      entryList = entryList.concat(rooms.slice(0, searchFilter === "room" ? 25 : 3)
        .map(function(p){ return { kind:"room", name:p }; }));
    }
  }
  entryStrip.innerHTML = (entryList.length ? "<div class='entry-head'>برنامه‌ی هفتگی</div>" : "") + entryList.map(function(en, i){
    return "<button class='entry' type='button' data-i='"+i+"'><span class='kind k-"+en.kind+"'>"+(en.kind==="prof"?"استاد":en.kind==="room"?"کلاس":"درس")+"</span>"
      + "<span class='en-name'>"+escapeHTML(en.name)+"</span><span class='en-go' aria-hidden='true'>‹</span></button>";
  }).join("");
}
entryStrip.addEventListener("click", function(e){
  var b = e.target.closest(".entry"); if(!b) return;
  var en = entryList[Number(b.dataset.i)]; if(!en) return;
  openEntry(en);
});
function openEntry(en){
  remember(en);
  var cur = history.state && history.state.sched;
  var fromSheet = history.state && history.state.sheet;
  if(!cur || cur.kind !== en.kind || cur.name !== en.name){
    // اگه از داخل کشو اومدیم، خونه‌ی کشو با برنامه‌ی جدید جایگزین می‌شه
    history[fromSheet ? "replaceState" : "pushState"]({sched:{kind:en.kind, name:en.name}, d:((history.state && history.state.d) || 0) + 1}, "");
  } else if(fromSheet){ modal.ignore = true; history.back(); }
  showEntry(en);
}
function showEntry(en){
  renderEntry(en);
  var t = profResult.querySelector(".room-title");
  if(t) t.insertAdjacentHTML("afterend", shareBtn(en.kind, en.name));
}
function renderEntry(en){
  if(en.kind === "room") selectRoom(en.name); else pickProfEntry(en);
  searchView.classList.add("sched-mode");
  window.scrollTo(0,0);
}
// اینتر = باز کردن اولین پیشنهاد
searchInput.addEventListener("keydown", function(e){
  if(e.key !== "Enter") return;
  e.preventDefault();
  clearTimeout(searchTimer);
  runSearch();
  if(entryList.length){ openEntry(entryList[0]); searchInput.blur(); }
});
profResult.addEventListener("click", function(e){
  if(e.target.closest(".back-btn")) history.back();
});
window.addEventListener("popstate", function(e){
  if(modal.ignore){ modal.ignore = false; return; }
  if(modal.close){ var f = modal.close; modal.close = null; f(); return; }
  var r = e.state && e.state.sched, en = r && findEntry(r);
  if(en){ activateTab("search"); showEntry(en); return; }
  searchView.classList.remove("sched-mode");
  profResult.innerHTML = "";
  renderHome();
});
var RECENT_KEY = "usc_recent", searchClear = document.getElementById("searchClear");
searchResults.addEventListener("click", function(e){
  if(e.target.closest(".more-btn")){ limit += 60; runSearch(); }
});
function searchHome(){
  fac = dep = ""; fillFacets();
  var depth = history.state && history.state.d;
  searchInput.value = "";
  searchView.classList.remove("sched-mode"); profResult.innerHTML = "";
  document.querySelector('#searchChips [data-f="all"]').click();
  if(depth) history.go(-depth);
  window.scrollTo({ top:0, behavior:"smooth" });
}
function recents(){ try{ return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; }catch(e){ return []; } }
function remember(en){
  var list = recents().filter(function(r){ return r.kind !== en.kind || r.name !== en.name; });
  list.unshift({ kind:en.kind, name:en.name });
  try{ localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0,6))); }catch(e){}
}
function findEntry(r){
  if(r.kind === "room") return ALL_PLACES.indexOf(r.name) > -1 ? r : null;
  return PROF_ENTRIES.filter(function(en){ return en.kind === r.kind && en.name === r.name; })[0];
}
var KIND = { prof:"استاد", course:"درس", room:"کلاس" };
var homeList = [];
function renderHome(){
  if(searchInput.value.trim()) return;
  homeList = recents().map(findEntry).filter(Boolean);
  searchEmpty.innerHTML = homeList.length
    ? "<h2>اخیراً دیده‌ای<button type='button' data-clear>پاک کردن</button></h2><div class='entry-strip'>" + homeList.map(function(en,i){
        return "<button class='entry' type='button' data-i='"+i+"'><span class='kind k-"+en.kind+"'>"+KIND[en.kind]+"</span><span class='en-name'>"+escapeHTML(en.name)+"</span><span class='en-go'>‹</span></button>";
      }).join("") + "</div>"
    : "<div class='empty-state'>نام درس، استاد یا شماره‌ی کلاس را بنویس تا برنامه‌ی هفتگی‌اش را ببینی.</div>";
}
searchEmpty.addEventListener("click", function(e){
  if(e.target.closest("[data-clear]")){ try{ localStorage.removeItem(RECENT_KEY); }catch(x){} renderHome(); return; }
  var b = e.target.closest(".entry"); if(b) openEntry(homeList[Number(b.dataset.i)]);
});
searchClear.addEventListener("click", function(){
  searchInput.value = ""; runSearch(); renderHome(); searchInput.focus();
});
searchInput.addEventListener("input", function(){
  searchView.classList.remove("sched-mode");
  clearTimeout(searchTimer);
  searchTimer = setTimeout(runSearch, 150);
});
var BY_COURSE = null;
function sessionsOf(idx){
  if(!BY_COURSE){ BY_COURSE = {}; SESSIONS.forEach(function(x){ (BY_COURSE[x.courseIdx] = BY_COURSE[x.courseIdx] || []).push(x); }); }
  return BY_COURSE[idx] || [];
}
function courseText(i, filter){
  var c = COURSES[i], name = c["نام درس"]||"", prof = c["نام استاد"]||"";
  return filter==="course" ? name : filter==="prof" ? prof : name+" | "+prof+" | "+(c["شماره و گروه درس"]||"");
}
// متن درس‌ها رو توی وقت بیکاری آماده می‌کنیم تا اولین جستجو کند نباشه
var warmAt = 0;
function warm(){
  for(var end = Math.min(warmAt+150, COURSES.length); warmAt < end; warmAt++) doc(courseText(warmAt, "all"));
  if(warmAt < COURSES.length) setTimeout(warm, 30);
}
setTimeout(warm, 600);
function runSearch(){
  searchClear.hidden = !searchInput.value;
  if(!searchInput.value.trim()) renderHome();
  var tokens = queryTokens(searchInput.value);
  var scoped = !!(fac || dep), key = [searchInput.value, searchFilter, fac, dep].join("|");
  if(key !== lastKey){ lastKey = key; limit = 60; }
  searchEmpty.hidden = tokens.length > 0 || scoped;
  renderEntryStrip(tokens);
  if(tokens.length===0 && !scoped){ searchResults.innerHTML=""; searchCount.textContent=""; return; }
  if(searchFilter === "room"){
    searchCount.textContent = "";
    searchResults.innerHTML = entryList.length ? "" : "<div class='empty-state'>کلاسی با این شماره یا نام پیدا نشد.</div>";
    return;
  }
  var all = rank(COURSES.map(function(c,i){ return i; }).filter(inScope), function(i){ return courseText(i, searchFilter); }, tokens);
  var matches = all.slice(0,limit);
  searchCount.textContent = !matches.length ? "" : (all.fuzzy ? "نتیجه‌ی دقیق نبود؛ موارد مشابه: " : "") + matches.length+" نتیجه"+(all.length>limit?" از "+all.length:"");
  if(matches.length===0){
    searchResults.innerHTML = entryList.length ? "" : "<div class='empty-state'>چیزی پیدا نشد — نام درس، استاد یا کلاس دیگه‌ای رو امتحان کن.</div>";
    return;
  }
  var html = "";
  matches.forEach(function(idx, n){
    var c = COURSES[idx];
    var cap = c["ظرفیت"], reg = c["ثبت نام شده"];
    var full = cap!=null && reg!=null && reg>=cap;
    var seen = {}, ses = sessionsOf(idx).filter(function(x){
      var k = x.day+x.start+x.end+x.place;
      if(seen[k]) return false;
      return (seen[k] = true);
    });
    var lines = ses.slice(0,2).map(function(x){
      return "<div class='c-ses'><b>"+DAY_LABEL[x.day]+"</b><span>"+fmtMin(x.start)+" تا "+fmtMin(x.end)+"</span><span class='pl'>"+escapeHTML(x.place||"")+"</span></div>";
    }).join("") || "<div class='c-ses'>زمان کلاس ثبت نشده</div>";
    if(ses.length > 2) lines += "<div class='c-ses'>و "+(ses.length-2)+" جلسه‌ی دیگر</div>";
    // فقط ۱۰ کارت اول تأخیر پله‌ای می‌گیرن تا لیست‌های بلند کند نشن
    html += "<button class='course-card' data-idx='"+idx+"' style='--i:"+Math.min(n,10)+"'>"
      + "<div class='c-top'><div class='title'>"+escapeHTML(c["نام درس"]||"")+"</div>"
      + "</div>"
      + "<div class='meta'>"+escapeHTML(c["نام استاد"]||"")+"</div>" + lines + "</button>";
  });
  if(all.length > limit) html += "<button class='more-btn' type='button'>نمایش بیشتر</button>";
  searchResults.innerHTML = html;
}
searchResults.addEventListener("click", function(e){
  var btn = e.target.closest(".course-card"); if(!btn) return;
  openSheetTransition(btn, courseDetailHTML(COURSES[Number(btn.dataset.idx)]));
});

/* ================= برنامه‌ی هفتگی کلاس ================= */
function selectRoom(place){
  var sessions = SESSIONS.filter(function(s){ return s.place === place; });
  var back = "<button class='back-btn' type='button'>› بازگشت</button>";
  if(sessions.length===0){
    profResult.innerHTML = back + "<div class='empty-state'>برنامه‌ای برای «"+escapeHTML(place)+"» پیدا نشد.</div>";
    return;
  }
  // هر ردیف = یه روز هفته (شنبه تا پنج‌شنبه؛ جمعه فقط اگه کلاسی داشته باشه)
  // همیشه شنبه تا پنج‌شنبه (حتی بدون کلاس)؛ جمعه فقط اگه کلاسی داشته باشه
  var daysShown = DAY_KEYS.filter(function(d){
    return d !== "جمعه" || sessions.some(function(s){ return s.day === d; });
  });

  // هر ستون = یه ساعت
  // همیشه از ۸:۰۰ تا ۱۹:۰۰؛ فقط اگه جلسه‌ای بیرون این بازه باشه، به‌اندازه‌ی همون بزرگ‌تر می‌شه
  var minStart = Math.min.apply(null, [8*60].concat(sessions.map(function(s){return s.start;})));
  var maxEnd   = Math.max.apply(null, [19*60].concat(sessions.map(function(s){return s.end;})));
  minStart = Math.max(0, Math.floor(minStart/60)*60);
  maxEnd   = Math.ceil(maxEnd/60)*60;
  var span = maxEnd - minStart;
  var hrs = Math.max(1, Math.round(span/60));
  var pxPerHour = 78;
  var trackW = hrs * pxPerHour;
  function pct(min){ return (min/span*100).toFixed(4) + "%"; }

  var html = back + "<div class='room-title'>"+escapeHTML(place)+"</div>";
  html += "<div class='room-sub'>"+sessions.length+" جلسه در هفته</div>";
  html += "<div class='legend'><span><i class='busy'></i>پر</span><span><i class='free'></i>خالی</span></div>";
  html += "<div class='grid-wrap' id='gridWrap'><div class='sched' style='--track-w:"+trackW+"px; --hrs:"+hrs+";'>";

  // سطر ساعت‌ها
  html += "<div class='sched-row sched-head'><div class='day-lbl'></div><div class='track'>";
  for(var h=minStart; h<maxEnd; h+=60){
    html += "<div class='hour-lbl' style='right:"+pct(h-minStart)+";'>"+fmtMin(h)+"</div>";
  }
  html += "</div></div>";

  // یه ردیف برای هر روز؛ کلاس‌های هم‌پوشان (مثلاً ۱۰ تا ۱۲ و ۱۰ تا ۱۳) زیر هم توی «لاین» جدا می‌افتن
  var ROW_H = 78, EMPTY_H = 46;
  daysShown.forEach(function(d){
    // جلسه‌هایی که دقیقاً هم‌روز و هم‌ساعت‌ان رو یکی می‌کنیم (اغلب یه کلاس که چون
    // ظرفیت/نامش برای چند رشته فرق داره، چندبار توی دیتابیس ثبت شده)
    var groups = {}, order = [];
    sessions.filter(function(s){return s.day===d;}).forEach(function(s){
      var key = s.start+"-"+s.end;
      if(!groups[key]){ groups[key] = []; order.push(key); }
      groups[key].push(s);
    });
    var list = order.map(function(k){ return groups[k]; });
    list.sort(function(a,b){ return (a[0].start-b[0].start) || (a[0].end-b[0].end); });
    var laneEnds = [];
    list.forEach(function(g){
      var lane = -1;
      for(var i=0;i<laneEnds.length;i++){ if(laneEnds[i] <= g[0].start){ lane = i; break; } }
      if(lane === -1){ lane = laneEnds.length; laneEnds.push(0); }
      laneEnds[lane] = g[0].end;
      g.lane = lane;
    });
    var rowH = laneEnds.length ? laneEnds.length*ROW_H : EMPTY_H;
    html += "<div class='sched-row'><div class='day-lbl' style='height:"+rowH+"px'>"+DAY_LABEL[d]+"</div><div class='track' style='height:"+rowH+"px'>";
    list.forEach(function(group){
      var s0 = group[0];
      var pos = "right:calc("+pct(s0.start-minStart)+" + 1px); width:calc("+pct(s0.end-s0.start)+" - 2px);"
              + "top:"+(group.lane*ROW_H+5)+"px; height:"+(ROW_H-10)+"px; bottom:auto;";
      var idxs = uniq(group.map(function(s){return String(s.courseIdx);})).join(",");
      var time = fmtMin(s0.start)+"–"+fmtMin(s0.end);
      var titles = uniq(group.map(function(s){ return COURSES[s.courseIdx]["نام درس"]||""; })).join(" / ");
      html += "<button class='block' style='"+pos+"' data-idxs='"+idxs+"'>"
            + (group.length>1 ? "<span class='b-count'>"+group.length+"</span>" : "")
            + "<div class='b-title'>"+escapeHTML(titles)+"</div>"
            + "<div class='b-sub'>"+time+"</div>"
            + "</button>";
    });
    html += "</div></div>";
  });
  html += "</div></div>";
  profResult.innerHTML = html;
  profResult.querySelectorAll(".block").forEach(function(b){
    b.addEventListener("click", function(){
      var idxs = b.dataset.idxs.split(",").map(Number);
      if(idxs.length === 1) openSheetTransition(b, courseDetailHTML(COURSES[idxs[0]]));
      else openMergedSheetTransition(b, idxs);
    });
  });
}

/* ================= تب وضعیت درس/استاد ================= */

// اگه چند استاد توی یه فیلد باشن (با ، ؛ / یا خط جدید) جداشون می‌کنیم
function splitProfs(raw){
  return String(raw||"").split(/[،؛;\n\/]+/).map(function(x){ return x.trim(); }).filter(Boolean);
}
var PROF_MAP = {}, COURSE_MAP = {};
COURSES.forEach(function(c, idx){
  splitProfs(c["نام استاد"]).forEach(function(name){
    var key = normalizePersian(name);
    if(!key) return;
    if(!PROF_MAP[key]) PROF_MAP[key] = { kind:"prof", name:name, hay:key, idxs:[] };
    PROF_MAP[key].idxs.push(idx);
  });
  var cname = (c["نام درس"]||"").trim();
  var ckey = normalizePersian(cname);
  if(ckey){
    if(!COURSE_MAP[ckey]) COURSE_MAP[ckey] = { kind:"course", name:cname, hay:ckey, idxs:[] };
    COURSE_MAP[ckey].idxs.push(idx);
  }
});
var PROF_ENTRIES = Object.keys(PROF_MAP).map(function(k){ return PROF_MAP[k]; })
  .concat(Object.keys(COURSE_MAP).map(function(k){ return COURSE_MAP[k]; }));
PROF_ENTRIES.sort(function(a,b){ return a.name.localeCompare(b.name,"fa"); });
renderHome();


function uniq(arr){ var seen = {}, out = []; arr.forEach(function(x){ if(x && !seen[x]){ seen[x]=1; out.push(x); } }); return out; }

// جدول هفتگیِ مشترک برای استاد/درس. اگه چند جلسه هم‌روز هم‌پوشانی داشته باشن
// (مثلاً چند گروه یه درس سر یه ساعت توی کلاس‌های مختلف) زیر هم (در چند «لاین») نشون داده می‌شن
function buildScheduleHTML(sessions, mode){
  var ROW_H = 78, EMPTY_H = 46;
  // همیشه شنبه تا پنج‌شنبه (حتی بدون کلاس)؛ جمعه فقط اگه کلاسی داشته باشه
  var daysShown = DAY_KEYS.filter(function(d){
    return d !== "جمعه" || sessions.some(function(s){ return s.day === d; });
  });
  // همیشه از ۸:۰۰ تا ۱۹:۰۰؛ فقط اگه جلسه‌ای بیرون این بازه باشه، به‌اندازه‌ی همون بزرگ‌تر می‌شه
  var minStart = Math.min.apply(null, [8*60].concat(sessions.map(function(s){return s.start;})));
  var maxEnd   = Math.max.apply(null, [19*60].concat(sessions.map(function(s){return s.end;})));
  minStart = Math.max(0, Math.floor(minStart/60)*60);
  maxEnd   = Math.ceil(maxEnd/60)*60;
  var span = maxEnd - minStart;
  var hrs = Math.max(1, Math.round(span/60));
  var trackW = hrs * 78;
  function pct(min){ return (min/span*100).toFixed(4) + "%"; }

  var html = "<div class='grid-wrap'><div class='sched' style='--track-w:"+trackW+"px; --hrs:"+hrs+";'>";
  html += "<div class='sched-row sched-head'><div class='day-lbl'></div><div class='track'>";
  for(var h=minStart; h<maxEnd; h+=60){
    html += "<div class='hour-lbl' style='right:"+pct(h-minStart)+";'>"+fmtMin(h)+"</div>";
  }
  html += "</div></div>";

  daysShown.forEach(function(d){
    // هم‌روز + هم‌ساعت + هم‌مکان = یه کلاس که چندبار ثبت شده (برای رشته‌های مختلف) → یکی می‌شه
    var groups = {}, order = [];
    sessions.filter(function(s){ return s.day===d; }).forEach(function(s){
      var key = s.start+"-"+s.end+"|"+s.place;
      if(!groups[key]){ groups[key] = []; order.push(key); }
      groups[key].push(s);
    });
    var list = order.map(function(k){ return groups[k]; });
    list.sort(function(a,b){ return (a[0].start-b[0].start) || (a[0].end-b[0].end); });
    var laneEnds = [];
    list.forEach(function(g){
      var lane = -1;
      for(var i=0;i<laneEnds.length;i++){ if(laneEnds[i] <= g[0].start){ lane = i; break; } }
      if(lane === -1){ lane = laneEnds.length; laneEnds.push(0); }
      laneEnds[lane] = g[0].end;
      g.lane = lane;
    });
    var rowH = laneEnds.length ? laneEnds.length*ROW_H : EMPTY_H;
    html += "<div class='sched-row'><div class='day-lbl' style='height:"+rowH+"px'>"+DAY_LABEL[d]+"</div>"
          + "<div class='track' style='height:"+rowH+"px'>";
    list.forEach(function(g){
      var s0 = g[0];
      var pos = "right:calc("+pct(s0.start-minStart)+" + 1px); width:calc("+pct(s0.end-s0.start)+" - 2px);"
              + "top:"+(g.lane*ROW_H+5)+"px; height:"+(ROW_H-10)+"px; bottom:auto;";
      var idxs = uniq(g.map(function(s){ return String(s.courseIdx); })).join(",");
      var titles = uniq(g.map(function(s){
        var c = COURSES[s.courseIdx];
        return mode==="prof" ? (c["نام درس"]||"") : (c["نام استاد"]||"");
      })).join(" / ");
      var time = fmtMin(s0.start)+"–"+fmtMin(s0.end);
      html += "<button class='block' style='"+pos+"' data-idxs='"+idxs+"'>"
            + (g.length>1 ? "<span class='b-count'>"+g.length+"</span>" : "")
            + "<div class='b-title'>"+escapeHTML(titles)+"</div>"
            + (s0.place ? "<div class='b-sub place'>"+escapeHTML(s0.place)+"</div>" : "")
            + "<div class='b-sub'>"+time+"</div>"
            + "</button>";
    });
    html += "</div></div>";
  });
  html += "</div></div>";
  return html;
}

function pickProfEntry(en){
  var idxSet = {};
  en.idxs.forEach(function(i){ idxSet[i] = true; });
  var sessions = SESSIONS.filter(function(s){ return idxSet[s.courseIdx]; });
  var mode = en.kind;
  var title = "<button class='back-btn' type='button'>› بازگشت</button><div class='room-title'>"+escapeHTML(en.name)+"</div>";
  if(sessions.length === 0){
    profResult.innerHTML = title + "<div class='empty-state'>برای این "+(mode==="prof"?"استاد":"درس")+" زمان‌بندی‌ای ثبت نشده.</div>";
    return;
  }
  // تعداد جلسه‌های واقعی (ثبت‌های تکراریِ هم‌ساعت/هم‌مکان یکی حساب می‌شن)
  var slotSet = {};
  sessions.forEach(function(s){ slotSet[s.day+"|"+s.start+"|"+s.end+"|"+s.place] = 1; });
  var slots = Object.keys(slotSet).length;
  var sub;
  if(mode === "prof"){
    var nCourses = uniq(en.idxs.map(function(i){ return normalizePersian(COURSES[i]["نام درس"]||""); })).length;
    sub = nCourses+" درس · "+slots+" جلسه در هفته";
  } else {
    var nProfs = uniq([].concat.apply([], en.idxs.map(function(i){ return splitProfs(COURSES[i]["نام استاد"]).map(normalizePersian); }))).length;
    sub = (nProfs ? nProfs+" استاد · " : "")+slots+" جلسه در هفته";
  }
  profResult.innerHTML = title
    + "<div class='room-sub'>"+sub+"</div>"
    + buildScheduleHTML(sessions, mode);
  profResult.querySelectorAll(".block").forEach(function(b){
    b.addEventListener("click", function(){
      var idxs = b.dataset.idxs.split(",").map(Number);
      if(idxs.length === 1) openSheetTransition(b, courseDetailHTML(COURSES[idxs[0]]));
      else openMergedSheetTransition(b, idxs);
    });
  });
}

/* ================= تب کلاس خالی ================= */
var freeDayChips = document.getElementById("freeDayChips");
var selectedFreeDay = DAY_KEYS[0];
/* بازه‌ی روز: از اولین ساعت داده‌ها تا ۱۹:۰۰ (حداکثر) */
var F_DAY0 = TIME_MARKS.length ? Math.floor(TIME_MARKS[0]/60)*60 : 480;
var F_DAY1 = 19*60;
if(F_DAY0 >= F_DAY1) F_DAY0 = F_DAY1 - 60;
var F_SOON = 30;                       // «به‌زودی خالی» = حداکثر ۳۰ دقیقه مونده
var fStart = F_DAY0, fEnd = F_DAY0 + 60, fAnchor = null;
var fLive = false;                     // حالت «همین الان» (پیش‌فرض)
var freeStrip = document.getElementById("freeStrip"), freeNote = document.getElementById("freeNote"), freeStatus = document.getElementById("freeStatus");
// انیمیشن ورود رو از اول اجرا می‌کنه
function popEl(el){ el.style.animation = "none"; void el.offsetWidth; el.style.animation = ""; }
// همیشه وقت تهران، مستقل از منطقه‌ی زمانی دستگاه (ایران از ۱۴۰۱ ساعت تابستانی نداره: UTC+3:30)
// تاریخی برمی‌گردونه که getHours و getDay و getDate‌اش مقدارهای تهران هستن
// ساعت از سرور خودِ سایت گرفته می‌شه تا ساعت دستکاری‌شده‌ی گوشی اثری نداشته باشه
var clockOffset = 0;   // اختلاف ساعت سرور و دستگاه (میلی‌ثانیه)
function syncClock(){
  var sent = Date.now();
  // آدرس یکتا تا پاسخ از کش نیاد؛ service worker هم به درخواست HEAD دست نمی‌زنه
  fetch("./__time?" + sent, { method:"HEAD", cache:"no-store" }).then(function(res){
    var server = Date.parse(res.headers.get("Date"));
    if(!server) return;
    server += (Number(res.headers.get("Age")) || 0) * 1000;
    var got = Date.now(), diff = server - (sent + got) / 2;
    var next = Math.abs(diff) > 30000 ? diff : 0;
    if(Math.abs(next - clockOffset) < 30000) return;
    clockOffset = next;
    refreshClockUI();
  }).catch(function(){});   // آفلاین: همون ساعت دستگاه
}
function tehranNow(){
  var t = new Date(Date.now() + clockOffset + 210*60000);
  return new Date(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), t.getUTCHours(), t.getUTCMinutes(), t.getUTCSeconds());
}
function nowFloat(){ var d = tehranNow(); return d.getHours()*60 + d.getMinutes() + d.getSeconds()/60; }
function nowMinutes(){ return Math.floor(nowFloat()); }
function todayKey(){ return DAY_KEYS[(tehranNow().getDay()+1)%7]; }   // ممکنه «جمعه» باشه
function clampWindow(st, len){
  st = Math.max(F_DAY0, Math.min(F_DAY1 - 30, st));
  return [st, Math.min(F_DAY1, st + len)];
}
// ورود به حالت «همین الان»؛ اگه خارج از ساعت کاری باشیم هشدار می‌ده و می‌ره سراغ اولین ساعت کاری بعدی
function enterLive(){
  var key = todayKey(), idx = DAY_KEYS.indexOf(key), nm = nowFloat();
  var working = idx < 6;
  if(working && nm >= F_DAY0 && nm < F_DAY1){
    fLive = true; selectedFreeDay = key; freeStatus.hidden = true;
    var w = clampWindow(Math.floor(nm/30)*30, 60); fStart = w[0]; fEnd = w[1];
    return;
  }
  fLive = false;
  var target, msg;
  if(working && nm < F_DAY0){ target = key; msg = "هنوز ساعت کلاس‌ها شروع نشده (از "+fmtMin(F_DAY0)+")"; }
  else { target = DAY_KEYS[(idx+1)%7 === 6 ? 0 : (idx+1)%7]; msg = key==="جمعه" ? "امروز جمعه‌ست و کلاسی نیست" : "الان بعد از ساعت کلاس‌هاست (تا "+fmtMin(F_DAY1)+")"; }
  selectedFreeDay = target; fStart = F_DAY0; fEnd = F_DAY0 + 60;
  freeStatus.className = "t-note warn"; freeStatus.hidden = false;
  freeStatus.textContent = "⚠️ " + msg + " — اولین ساعت کاری بعدی نشون داده می‌شه: " + DAY_LABEL[target] + " " + fmtMin(F_DAY0) + ".";
  popEl(freeStatus);
}
// هر تغییر دستی کاربر، حالت «همین الان» و هشدار رو کنار می‌ذاره
function leaveLive(){ fLive = false; freeStatus.hidden = true; }
selectedFreeDay = DAY_KEYS[0];
enterLive();

// روزهای هفته
function setFreeDay(d){ leaveLive(); fAnchor = null; selectedFreeDay = d; showFreeRooms(); }
function buildDayChips(){
  freeDayChips.innerHTML = "";
  DAY_KEYS.slice(0,6).forEach(function(d){
  var b = document.createElement("button");
  b.className = "day-chip";
  // تاریخِ نزدیک‌ترین همین روز
  var dt = tehranNow(), off = (DAY_KEYS.indexOf(d) - (dt.getDay()+1)%7 + 7) % 7;
  dt.setDate(dt.getDate() + off);
  b.type = "button";
  b.innerHTML = "<span>"+DAY_LABEL[d]+"</span><b>"+dt.toLocaleDateString("fa-IR-u-ca-persian",{day:"numeric"})+"</b><small>"+(off===0?"امروز":"")+"</small>";
  b.dataset.day = d;
  b.addEventListener("click", function(){ setFreeDay(d); });
  freeDayChips.appendChild(b);
  });
}
buildDayChips();
// بعد از اصلاح ساعت: تاریخ‌ها و (اگه کاربر دستی چیزی انتخاب نکرده) بازه‌ی فعلی دوباره حساب می‌شن
function refreshClockUI(){
  buildDayChips();
  if(fLive || !freeStatus.hidden) enterLive();
  showFreeRooms();
}

// نوار ساعتی: دو لمس = یه بازه ؛ لمس اول یه ساعت کامل رو انتخاب می‌کنه
for(var fh = F_DAY0/60; fh < F_DAY1/60; fh++){
  (function(h){
    var c = document.createElement("button"); c.type = "button"; c.className = "cell";
    c.innerHTML = "<span>"+h+"</span>";
    c.addEventListener("click", function(){
      var t = h*60;
      leaveLive();
      if(fAnchor === null){ fStart = t; fEnd = t + 60; fAnchor = t; }
      else { fStart = Math.min(fAnchor, t); fEnd = Math.max(fAnchor, t) + 60; fAnchor = null; }
      showFreeRooms();
    });
    freeStrip.appendChild(c);
  })(fh);
}
var fRange = document.createElement("div"); fRange.className = "t-range"; freeStrip.appendChild(fRange);
var fNowLine = document.createElement("div"); fNowLine.className = "t-now"; freeStrip.appendChild(fNowLine);
function fPct(m){ return (m - F_DAY0) / (F_DAY1 - F_DAY0) * 100; }

function moveFree(which, delta){
  leaveLive(); fAnchor = null;
  if(which === "s") fStart = Math.max(F_DAY0, Math.min(fEnd-30, fStart+delta));
  else fEnd = Math.min(F_DAY1, Math.max(fStart+30, fEnd+delta));
  showFreeRooms();
}
// تنظیم دقیق ساعت با ساعت‌انتخاب خود گوشی (با دقت یک دقیقه)
var fSIn = document.getElementById("fSIn"), fEIn = document.getElementById("fEIn");
fSIn.min = fEIn.min = fmtMin(F_DAY0); fSIn.max = fEIn.max = fmtMin(F_DAY1);
function setExact(which, val){
  var m = toMin(val); if(m === null) return;
  leaveLive(); fAnchor = null;
  m = Math.max(F_DAY0, Math.min(F_DAY1, m));
  if(which === "s"){
    if(m >= fEnd){ fEnd = Math.min(F_DAY1, m + 30); if(m >= fEnd) m = fEnd - 30; }
    fStart = m;
  } else {
    if(m <= fStart){ fStart = Math.max(F_DAY0, m - 30); if(m <= fStart) m = fStart + 30; }
    fEnd = m;
  }
  showFreeRooms();
}
[[fSIn,"s"],[fEIn,"e"]].forEach(function(p){
  p[0].addEventListener("change", function(){ setExact(p[1], p[0].value); });
  p[0].addEventListener("click", function(){        // دسکتاپ: باز کردن صریح ساعت‌انتخاب (موبایل خودش باز می‌کنه)
    if(window.matchMedia("(pointer:fine)").matches && p[0].showPicker){ try{ p[0].showPicker(); }catch(err){} }
  });
});
document.getElementById("fSMinus").addEventListener("click", function(){ moveFree("s",-30); });
document.getElementById("fSPlus").addEventListener("click", function(){ moveFree("s",30); });
document.getElementById("fEMinus").addEventListener("click", function(){ moveFree("e",-30); });
document.getElementById("fEPlus").addEventListener("click", function(){ moveFree("e",30); });

// عدد کلاس رو استخراج می‌کنه (بدون علامت)
function roomNumber(place){
  var m = place.match(/\d+/);
  return m ? parseInt(m[0],10) : null;
}
// کلاس‌های «منفی» (زیرزمین) توی دیتا با یه خط تیره درست قبل از پرانتز/کروشه‌ی
// بسته مشخص می‌شن، مثلاً «(كلاس 504-)» — با «504» معمولی اشتباه گرفته نشه
function isNegativeRoom(place){
  var trimmed = place.trim().replace(/[)\]]+$/,"").trim();
  return /-$/.test(trimmed);
}

// untilMin: ساعت شروع کلاس بعدی همون مکان (یا null اگه تا آخر روز کلاسی نداره)
function placeItemHTML(p, untilMin){
  var until = (untilMin===null || untilMin===undefined) ? "تا آخر روز" : "تا: "+fmtMin(untilMin);
  return "<button type='button' class='place-item' data-place='"+escapeHTML(p)+"'><span class='name'>"+escapeHTML(p)+"</span>"
    + "<span class='side'><span class='until'>"+until+"</span><span class='dot'></span></span></button>";
}
// کلاسی که تا ≤۳۰ دقیقه دیگه خالی می‌شه: دایره‌ی نارنجی + مدت باقی‌مونده + بازه‌ی خالی بعدش
function soonItemHTML(o){
  return "<button type='button' class='place-item soon' data-place='"+escapeHTML(o.place)+"'><span class='name'>"+escapeHTML(o.place)+"</span>"
    + "<span class='side col'><span class='l1 w'><span class='until'>"+o.rem+" دقیقه تا خالی شدن</span><span class='dot warn'></span></span>"
    + "<span class='l2'>خالی از "+fmtMin(o.from)+(o.until===null ? " تا آخر روز" : " تا "+fmtMin(o.until))+"</span></span></button>";
}
// کلیک روی یه کلاس خالی → برنامه‌ی همون کلاس توی تب جستجو
document.getElementById("freeResultWrap").addEventListener("click", function(e){
  var btn = e.target.closest(".place-item"); if(!btn) return;
  var place = btn.dataset.place;
  clearTimeout(searchTimer);
  searchInput.value = place;
  runSearch();
  activateTab("search");
  openEntry({ kind:"room", name:place });
});

// جلسه‌های هر مکان در هر روز (یه بار ساخته می‌شه)
var FREE_INDEX = null;
function freeIndex(){
  if(FREE_INDEX) return FREE_INDEX;
  FREE_INDEX = {};
  SESSIONS.forEach(function(x){
    var d = FREE_INDEX[x.day] || (FREE_INDEX[x.day] = {});
    (d[x.place] || (d[x.place] = [])).push(x);
  });
  return FREE_INDEX;
}

var lastFreeSig = null;
function showFreeRooms(){
  // حالت «همین الان»: بازه با گذشت زمان جلو می‌ره؛ اگه ساعت کاری تموم شد، هشدار + ساعت کاری بعدی
  if(fLive){
    var key0 = todayKey();
    if(DAY_KEYS.indexOf(key0) > 5 || nowFloat() >= F_DAY1 || nowFloat() < F_DAY0 || key0 !== selectedFreeDay) enterLive();
    else { var w0 = clampWindow(Math.floor(nowFloat()/30)*30, 60); fStart = w0[0]; fEnd = w0[1]; }
  }
  var s = fStart, e = fEnd, nowF = nowFloat(), now = Math.floor(nowF);

  // کنترل‌ها
  freeDayChips.style.setProperty("--d", DAY_KEYS.indexOf(selectedFreeDay));
  freeDayChips.querySelectorAll(".day-chip").forEach(function(c){ c.classList.toggle("sel", c.dataset.day===selectedFreeDay); });
  fRange.style.right = fPct(s)+"%"; fRange.style.width = ((e-s)/(F_DAY1-F_DAY0)*100)+"%";
  document.getElementById("fSVal").textContent = fmtMin(s);
  document.getElementById("fEVal").textContent = fmtMin(e);
  fSIn.value = fmtMin(s); fEIn.value = fmtMin(e);
  document.getElementById("fSMinus").disabled = s <= F_DAY0;
  document.getElementById("fSPlus").disabled = s+30 >= e;
  document.getElementById("fEMinus").disabled = e-30 <= s;
  document.getElementById("fEPlus").disabled = e >= F_DAY1;
  freeNote.hidden = fAnchor === null;
  var isToday = selectedFreeDay === todayKey();
  var showNow = isToday && nowF >= F_DAY0 && nowF <= F_DAY1;
  fNowLine.style.display = showNow ? "" : "none";
  if(showNow) fNowLine.style.right = fPct(nowF)+"%";
  if(fLive){
    var liveTxt = "🕐 کلاس‌های خالی همین الان · ساعت " + fmtMin(now);
    var liveNew = freeStatus.hidden || freeStatus.className.indexOf("live") < 0;
    freeStatus.className = "t-note live"; freeStatus.hidden = false;
    freeStatus.textContent = liveTxt;
    if(liveNew) popEl(freeStatus);
  }

  var dayMap = freeIndex()[selectedFreeDay] || {};
  var items = [];                       // {place, soon, until|rem/from}
  FREE_PLACES.forEach(function(p){
    var list = dayMap[p] || [];
    function nextAfter(t){ var nx = null; list.forEach(function(x){ if(x.start >= t && (nx===null || x.start < nx)) nx = x.start; }); return nx; }
    if(fLive){
      // فقط بر اساس لحظه‌ی فعلی ساعت دستگاه
      var cur = list.filter(function(x){ return x.start <= nowF && x.end > nowF; });
      if(!cur.length){ items.push({ place:p, until:nextAfter(nowF) }); return; }
      // کلاس‌های پشت‌سرهم یکی حساب می‌شن
      var curEnd = Math.max.apply(null, cur.map(function(x){ return x.end; })), grew = true;
      while(grew){ grew = false; list.forEach(function(x){ if(x.start <= curEnd && x.end > curEnd){ curEnd = x.end; grew = true; } }); }
      var remF = curEnd - nowF;
      if(remF <= F_SOON) items.push({ place:p, soon:true, rem:Math.max(1, Math.ceil(remF)), from:curEnd, until:nextAfter(curEnd) });
    } else {
      var ov = list.filter(function(x){ return x.start < e && x.end > s; });
      if(!ov.length){ items.push({ place:p, until:nextAfter(e) }); return; }
      // کلاسی که سر ساعت مرجع (امروز: الان یا شروع بازه، روزهای دیگه: شروع بازه) داره تموم می‌شه
      var ref = isToday ? Math.max(s, nowF) : s;
      var cur2 = list.filter(function(x){ return x.start <= ref && x.end > ref; });
      if(!cur2.length) return;
      var ce = Math.max.apply(null, cur2.map(function(x){ return x.end; })), gr = true;
      while(gr){ gr = false; list.forEach(function(x){ if(x.start <= ce && x.end > ce){ ce = x.end; gr = true; } }); }
      var after = list.some(function(x){ return x.start < e && x.end > ce; });   // بعد از خالی شدن، دوباره توی بازه کلاس نداشته باشه
      if(!after && ce < e && ce - ref <= F_SOON) items.push({ place:p, soon:true, rem:Math.max(1, Math.ceil(ce-ref)), from:ce, until:nextAfter(ce) });
    }
  });
  var wrap = document.getElementById("freeResultWrap");
  // انیمیشن فقط وقتی اجرا می‌شه که نتیجه واقعاً عوض شده باشه (نه با به‌روزرسانی ۱۵ثانیه‌ای)
  var sig = selectedFreeDay+"|"+s+"|"+e+"|"+fLive+"|"+items.map(function(o){ return o.place+(o.soon?"*":""); }).join(",");
  wrap.classList.toggle("static", sig === lastFreeSig);
  lastFreeSig = sig;
  if(items.length===0){
    wrap.innerHTML = "<div class='empty-state'>"+(fLive ? "الان هیچ کلاسی خالی نیست." : "توی این بازه هیچ کلاسی خالی نیست.")+"</div>";
    return;
  }
  var freeN = items.filter(function(o){ return !o.soon; }).length, soonN = items.length - freeN;
  var buckets = {}, order = [], negativeList = [];
  items.forEach(function(o){
    var p = o.place;
    if(isNegativeRoom(p)){ negativeList.push(o); return; }
    var num = roomNumber(p);
    var key = num===null ? "other" : String(Math.floor(num/100)*100);
    if(!buckets[key]){ buckets[key]=[]; order.push(key); }
    buckets[key].push(o);
  });
  // داخل هر طبقه: اول کلاس‌های خالی، بعد «به‌زودی خالی»ها؛ هر گروه از شماره‌ی بزرگ به کوچیک
  function byNum(a,b){ return (a.soon?1:0)-(b.soon?1:0) || (roomNumber(b.place)||0)-(roomNumber(a.place)||0); }
  // از بزرگ به کوچیک: هم ترتیب دسته‌ها، هم مکان‌ها داخل هر دسته
  order.forEach(function(key){ buckets[key].sort(byNum); });
  negativeList.sort(byNum);
  order.sort(function(a,b){
    if(a==="other") return 1; if(b==="other") return -1;
    return Number(b)-Number(a);
  });
  function itemHTML(o){ return o.soon ? soonItemHTML(o) : placeItemHTML(o.place, o.until); }
  var html = "<div class='result-count'>"+freeN+" کلاس خالی از "+FREE_PLACES.length+" مورد"
    + (soonN ? " · <span class='soon-count'>"+soonN+" کلاس تا ۳۰ دقیقه دیگه خالی می‌شه</span>" : "") + "</div>";
  order.forEach(function(key){
    var title = key==="other" ? "سایر مکان‌ها" : "کلاس‌های "+key+" تا "+(Number(key)+99);
    html += "<div class='place-group'><div class='place-group-title'>"+title+"</div><div class='place-list'>";
    buckets[key].forEach(function(o){ html += itemHTML(o); });
    html += "</div></div>";
  });
  if(negativeList.length){
    html += "<div class='place-group'>"
      + "<button type='button' class='place-group-title neg-toggle' id='negToggle'>کلاس‌های منفی ("+negativeList.length+")<span class='neg-chevron'>▾</span></button>"
      + "<div class='place-list' id='negList' style='display:none;'>";
    negativeList.forEach(function(o){ html += itemHTML(o); });
    html += "</div></div>";
  }
  wrap.innerHTML = html;
  wrap.querySelectorAll(".place-item").forEach(function(el, i){ el.style.animationDelay = Math.min(i, 24)*28 + "ms"; });
  var negToggle = document.getElementById("negToggle");
  if(negToggle){
    negToggle.addEventListener("click", function(){
      var list = document.getElementById("negList");
      var isOpen = list.style.display !== "none";
      list.style.display = isOpen ? "none" : "flex";
      negToggle.querySelector(".neg-chevron").textContent = isOpen ? "▾" : "▴";
    });
  }
}

// به‌روزرسانی خودکار: دقیقه‌شمار و خط «الان» با ساعت دستگاه هماهنگ می‌مونن
showFreeRooms();
setInterval(function(){ if(document.getElementById("view-free").classList.contains("active")) showFreeRooms(); }, 15000);
document.addEventListener("visibilitychange", function(){ if(!document.hidden){ showFreeRooms(); syncClock(); } });
window.addEventListener("online", syncClock);
syncClock();

/* ================= دکمه‌ی اطلاعات (i) ================= */
(function(){
  var INFO = {
    repo: "hossein4qs/Radar_Class",     // مسیر ریپوی گیت‌هاب
    dbFile: "database.js",              // فایل دیتابیس
    dbUpdated: ""                       // اختیاری: تاریخ دستی (مثلاً "2026-11-10"). خالی = خودکار از آخرین کامیت فایل دیتابیس
  };
  var btn = document.getElementById("infoBtn"), sheet = document.getElementById("infoSheet"),
      backdrop = document.getElementById("infoBackdrop"), closeBtn = document.getElementById("infoClose");
  var dateEl = document.getElementById("infoDbDate"), netEl = document.getElementById("infoNet");
  var CACHE_KEY = "usc_db_date", CACHE_TTL = 6*3600*1000, loaded = false;

  function faNum(n){ try{ return Number(n).toLocaleString("fa-IR"); }catch(e){ return String(n); } }
  function fmtDate(d){
    try{ return d.toLocaleDateString("fa-IR-u-ca-persian", {year:"numeric", month:"long", day:"numeric"}); }
    catch(e){ return d.toISOString().slice(0,10); }
  }
  function setDate(d){
    if(!(d instanceof Date) || isNaN(d)) return false;
    dateEl.textContent = fmtDate(d);
    return true;
  }
  function readCache(){ try{ return JSON.parse(localStorage.getItem(CACHE_KEY) || "null"); }catch(e){ return null; } }
  function writeCache(iso){ try{ localStorage.setItem(CACHE_KEY, JSON.stringify({t:Date.now(), iso:iso})); }catch(e){} }

  function loadDbDate(){
    if(INFO.dbUpdated && setDate(new Date(INFO.dbUpdated))) return;
    var c = readCache();
    if(c && c.iso && setDate(new Date(c.iso)) && Date.now() - c.t < CACHE_TTL) return;
    if(!(c && c.iso)) dateEl.textContent = "در حال دریافت…";
    fetch("https://api.github.com/repos/"+INFO.repo+"/commits?path="+encodeURIComponent(INFO.dbFile)+"&per_page=1")
      .then(function(r){ if(!r.ok) throw 0; return r.json(); })
      .then(function(j){
        var iso = j && j[0] && j[0].commit && (j[0].commit.committer || j[0].commit.author).date;
        if(!iso || !setDate(new Date(iso))) throw 0;
        writeCache(iso);
      })
      .catch(function(){ if(!(c && c.iso)) dateEl.textContent = "نامشخص"; });
  }

  function fillStats(){
    var profs = {};
    COURSES.forEach(function(c){ var n = (c["نام استاد"]||"").trim(); if(n) profs[n] = true; });
    document.getElementById("infoCourses").textContent = faNum(COURSES.length);
    document.getElementById("infoPlaces").textContent = faNum(ALL_PLACES.length);
    document.getElementById("infoProfs").textContent = faNum(Object.keys(profs).length);
    netEl.textContent = navigator.onLine ? "آنلاین" : "آفلاین";
  }

  var lastFocus = null;
  function openInfo(){
    lastFocus = document.activeElement;
    fillStats();
    if(!loaded){ loaded = true; loadDbDate(); }
    sheet.classList.add("show"); backdrop.classList.add("show");
    closeBtn.focus({preventScroll:true});
    window.modal.open(closeInfo);
  }
  function closeInfo(){
    window.modal.gone();
    sheet.classList.remove("show"); backdrop.classList.remove("show");
    if(lastFocus && lastFocus.focus) lastFocus.focus({preventScroll:true});
  }
  btn.addEventListener("click", openInfo);
  closeBtn.addEventListener("click", closeInfo);
  backdrop.addEventListener("click", closeInfo);
  document.addEventListener("keydown", function(e){ if(e.key === "Escape" && sheet.classList.contains("show")) closeInfo(); });
  window.addEventListener("online", function(){ if(sheet.classList.contains("show")) fillStats(); });
  window.addEventListener("offline", function(){ if(sheet.classList.contains("show")) fillStats(); });

  // اشتراک‌گذاری سایت
  var shareBtn = document.getElementById("infoShare"), shareLbl = document.getElementById("infoShareLbl");
  shareBtn.addEventListener("click", function(){
    var url = location.origin + location.pathname;
    if(navigator.share){
      navigator.share({title:"USC Radar", text:"جستجوی دروس و پیدا کردن کلاس خالی", url:url}).catch(function(){});
      return;
    }
    function done(){ shareLbl.textContent = "لینک کپی شد ✓"; setTimeout(function(){ shareLbl.textContent = "اشتراک‌گذاری سایت"; }, 1800); }
    if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done).catch(function(){});
  });
})();

/* ================= سرویس‌ورکر ================= */
if("serviceWorker" in navigator){
  window.addEventListener("load", function(){
    navigator.serviceWorker.register("service-worker.js").catch(function(){});
  });

  var refreshing = false;
  navigator.serviceWorker.addEventListener("controllerchange", function(){
    if(refreshing) return;
    refreshing = true;
    window.location.reload();
  });
}

})();
