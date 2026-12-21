/* Ahmad WebWorks Portal — ANIME SYSTEM additive layer (2026-12-22).
   Presentation only: reads rendered DOM, injects its own nodes outside
   re-rendered mount points, never touches auth/forms/Supabase/session.
   If anything here fails, the portal works untouched. */
(function () {
  "use strict";
  try {
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
    var num = function (el) { if (!el) return 0; var v = el.dataset && el.dataset.awFinal ? el.dataset.awFinal : el.textContent; var n = parseInt(v, 10); return isNaN(n) ? 0 : n; };

    /* ---------- particle aura ---------- */
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      var canvas = document.createElement("canvas");
      canvas.id = "aw-sys-particles";
      document.body.appendChild(canvas);
      var ctx = canvas.getContext("2d"), W, H, parts = [];
      function size() {
        W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight;
      }
      size(); window.addEventListener("resize", size);
      for (var i = 0; i < 70; i++) parts.push({
        x: Math.random(), y: Math.random(), r: Math.random() * 1.9 + .4,
        s: Math.random() * .00045 + .00012, drift: (Math.random() - .5) * .0002,
        hue: Math.random() < .75 ? "87,215,255" : "232,196,118", a: Math.random() * .55 + .15
      });
      (function tick() {
        ctx.clearRect(0, 0, W, H);
        parts.forEach(function (p) {
          p.y -= p.s; p.x += p.drift;
          if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
          ctx.beginPath();
          ctx.arc(p.x * W, p.y * H, p.r, 0, 6.283);
          ctx.fillStyle = "rgba(" + p.hue + "," + p.a + ")";
          ctx.shadowColor = "rgba(" + p.hue + ",.9)"; ctx.shadowBlur = 8;
          ctx.fill(); ctx.shadowBlur = 0;
        });
        requestAnimationFrame(tick);
      })();
    }

    /* ---------- system notifications ---------- */
    var toasts = document.createElement("div");
    toasts.id = "aw-sys-toasts";
    document.body.appendChild(toasts);
    function notify(title, text, gold) {
      var t = document.createElement("div");
      t.className = "aw-toast" + (gold ? " aw-gold" : "");
      var s = document.createElement("small"); s.textContent = "[ " + title + " ]";
      var p = document.createElement("p"); p.textContent = text;
      t.appendChild(s); t.appendChild(p);
      toasts.appendChild(t);
      setTimeout(function () { t.classList.add("aw-out"); setTimeout(function () { t.remove(); }, 420); }, 5200);
      while (toasts.children.length > 3) toasts.firstChild.remove();
    }
    var lastGlobal = "";
    setInterval(function () {
      var g = $("#globalMsg");
      if (g && g.textContent.trim() && g.textContent.trim() !== lastGlobal) {
        lastGlobal = g.textContent.trim();
        notify("SYSTEM", lastGlobal);
      }
    }, 900);

    /* ---------- daily quests (local, per-day) ---------- */
    var QUESTS = [
      { id: "review", label: "Review your active quests and priorities", xp: 20 },
      { id: "progress", label: "Make progress on one assigned quest", xp: 40 },
      { id: "update", label: "Update your profile or portfolio", xp: 30 }
    ];
    function playerScope() {
      var role = (($("#roleText") || {}).textContent || "guest").trim().toLowerCase();
      var name = (($("#welcome") || {}).textContent || "player").trim().toLowerCase();
      var area = $("#admin") && !$("#admin").classList.contains("hidden") ? "founder" :
                 $("#employee") && !$("#employee").classList.contains("hidden") ? "employee" :
                 $("#partnerWorkspace") && !$("#partnerWorkspace").classList.contains("hidden") ? "partner" : "portal";
      return area + ":" + role + ":" + name;
    }
    function todayKey() { var d = new Date(); var local = d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0"); return "awDailyQuests:" + playerScope() + ":" + local; }
    function questState() {
      try { return JSON.parse(localStorage.getItem(todayKey()) || "{}"); } catch (e) { return {}; }
    }

    /* ---------- status window ---------- */
    var statusEl = null, lastLevel = 0;
    function computeProgress() {
      var approved = $$(".portal-status").filter(function (e) {
        return /approved|cleared/i.test(e.textContent);
      }).length;
      var xp = 0, stats = [];
      if ($("#admin") && !$("#admin").classList.contains("hidden")) {
        var apps = num($("#ceoAppKpi")) || num($("#appCount"));
        var team = num($("#ceoEmployeeKpi")) || num($("#empCount"));
        var reviews = num($("#ceoReviewKpi")) || num($("#reviewCount"));
        var open = num($("#ceoWorkKpi"));
        xp = apps * 15 + team * 60 + approved * 80 + Math.max(0, 200 - reviews * 25);
        stats = [["GUILD", team], ["QUESTS OPEN", open], ["JUDGEMENT", reviews], ["APPLICATIONS", apps]];
      } else if ($("#employee") && !$("#employee").classList.contains("hidden")) {
        var projects = num($("#employeeProjectCount"));
        var active = num($("#employeeAssignmentCount"));
        xp = projects * 70 + approved * 100 + active * 25 + 60;
        stats = [["PORTFOLIO", projects], ["ACTIVE QUESTS", active], ["CLEARED", approved],
                 ["PROFILE", /approved|published/i.test(($("#employeeProfileStatus") || {}).textContent || "") ? "✓" : "…"]];
      } else {
        xp = 120 + approved * 80;
        stats = [["QUESTS", $$(".portal-project-card").length], ["CLEARED", approved], ["STATUS", "ACTIVE"], ["ACCESS", "GRANTED"]];
      }
      var done = questState();
      QUESTS.forEach(function (q) { if (done[q.id]) xp += q.xp; });
      var founderPeak = $("#admin") && !$("#admin").classList.contains("hidden") &&
                        $("#paStats") && $("#paStats").classList.contains("hidden");
      var level = Math.max(1, Math.floor(Math.sqrt(xp / 90)) + 1);
      if (founderPeak) { level = 100; xp = 999999; }
      var curBase = Math.pow(level - 1, 2) * 90, nextBase = Math.pow(level, 2) * 90;
      var pct = founderPeak ? 100 : Math.min(100, Math.round(((xp - curBase) / (nextBase - curBase)) * 100));
      if (founderPeak) nextBase = xp;
      var rank = founderPeak ? "SOVEREIGN" : level >= 12 ? "S" : level >= 9 ? "A" : level >= 7 ? "B" : level >= 5 ? "C" : level >= 3 ? "D" : "E";
      var title = founderPeak ? "Shadow Sovereign — Guildmaster" : rank === "S" ? "Shadow Guildmaster" : rank === "A" ? "Elite Hunter" :
                  rank === "B" ? "Seasoned Hunter" : rank === "C" ? "Rising Hunter" :
                  rank === "D" ? "Awakened Hunter" : "Newly Awakened";
      return { xp: xp, level: level, pct: pct, rank: rank, title: title, stats: stats, nextBase: nextBase };
    }
    function buildStatus() {
      var workspace = $("#workspace");
      if (!workspace || workspace.classList.contains("hidden")) return;
      $$("#aw-status-window").forEach(function (el, i) { if (i > 0) el.remove(); });
      statusEl = $("#aw-status-window") || statusEl;
      if (!statusEl || !statusEl.isConnected) {
        statusEl = document.createElement("section");
        statusEl.id = "aw-status-window";
        statusEl.setAttribute("aria-label", "Player status window");
        var header = $("#workspace > div:first-child");
        if (header && header.after) header.after(statusEl); else workspace.prepend(statusEl);
      }
      var name = (($("#welcome") || {}).textContent || "Player").replace(/^welcome,?\s*/i, "").trim() || "Player";
      var role = (($("#roleText") || {}).textContent || "").trim() || "Hunter";
      var pr = computeProgress();
      var done = questState();
      var hour = new Date().getHours();
      var greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
      var isFounder = $("#admin") && !$("#admin").classList.contains("hidden") &&
                      $("#paStats") && $("#paStats").classList.contains("hidden");
      var hunter = isFounder ?
        '<figure class="aw-hunter"><div class="aw-hunter-art" role="img" aria-label="Shadow hunter artwork"></div>' +
        '<div class="aw-hunter-aura"></div><div class="aw-hunter-eyes"></div><div class="aw-hunter-runes"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="aw-hunter-slash"></div>' +
        '<figcaption><small>[ SHADOW MONARCH ]</small><b>ARISE.</b><span>Guildmaster\'s domain</span></figcaption></figure>' : "";
      var html = hunter + '<div class="aw-status-main">' +
        '<div class="aw-sys-head"><span class="aw-sys-title">[ STATUS WINDOW ]</span>' +
        '<span class="aw-sys-clock">' + greet + ' · <span id="aw-clock"></span></span></div>' +
        '<div class="aw-player"><div class="aw-level-badge"><div><small>LEVEL</small><b>' + pr.level + '</b></div></div>' +
        '<div class="aw-player-main"><p class="aw-player-name"></p>' +
        '<p class="aw-player-class"><span class="aw-rank-title">' + (pr.rank === "SOVEREIGN" ? "SOVEREIGN GRADE" : pr.rank + "-RANK") + ' · ' + pr.title + '</span> — <span class="aw-role"></span></p>' +
        '<div class="aw-xp-track"><div class="aw-xp-fill"></div></div>' +
        '<div class="aw-xp-label"><span>EXP ' + pr.xp + '</span><span>' + (pr.level >= 100 ? "MAX LEVEL — PEAK" : "NEXT LEVEL " + pr.nextBase + " EXP") + '</span></div></div></div>' +
        '<div class="aw-stats">' + pr.stats.map(function (s) {
          var v = typeof s[1] === "number" ? s[1] : 0;
          return '<div class="aw-stat"><small>' + s[0] + '</small><b>' + s[1] + '</b>' +
                 '<div class="aw-stat-bar"><i data-w="' + Math.min(100, v * 12 + 8) + '"></i></div></div>';
        }).join("") + '</div>' +
        '<div class="aw-daily"><h3>[ DAILY QUEST ] — PREPARATION TO BECOME STRONGER</h3>' +
        '<p>Complete today\'s quests to earn EXP. Resets at midnight.</p>' +
        QUESTS.map(function (q) {
          return '<label class="' + (done[q.id] ? "done" : "") + '"><input type="checkbox" data-quest="' + q.id + '"' +
                 (done[q.id] ? " checked" : "") + '><span>' + q.label + '</span><span class="aw-xp-tag">+' + q.xp + ' EXP</span></label>';
        }).join("") + '</div></div>';
      if (statusEl.dataset.sig !== html + name + role) {
        statusEl.dataset.sig = html + name + role;
        statusEl.innerHTML = html;
        $(".aw-player-name", statusEl).textContent = name;
        $(".aw-role", statusEl).textContent = role;
        requestAnimationFrame(function () {
          var fill = $(".aw-xp-fill", statusEl);
          if (fill) fill.style.width = pr.pct + "%";
          $$(".aw-stat-bar i", statusEl).forEach(function (b) { b.style.width = b.dataset.w + "%"; });
        });
        $$("[data-quest]", statusEl).forEach(function (box) {
          box.addEventListener("change", function () {
            var st = questState();
            st[box.dataset.quest] = box.checked;
            try { localStorage.setItem(todayKey(), JSON.stringify(st)); } catch (e) {}
            var q = QUESTS.filter(function (x) { return x.id === box.dataset.quest; })[0];
            if (box.checked && q) notify("QUEST COMPLETE", q.label + "  ·  +" + q.xp + " EXP", true);
            statusEl.dataset.sig = "";
            $$("#aw-status-window").forEach(function (el, i) { if (i > 0) el.remove(); });
          buildStatus();
          });
        });
        var hunterEl = $(".aw-hunter", statusEl);
        if (hunterEl) {
          hunterEl.addEventListener("mousemove", function (ev) {
            var r = hunterEl.getBoundingClientRect();
            var x = (ev.clientX - r.left) / r.width - .5, y = (ev.clientY - r.top) / r.height - .5;
            hunterEl.style.transform = "perspective(900px) rotateY(" + (x * 7) + "deg) rotateX(" + (-y * 7) + "deg)";
          });
          hunterEl.addEventListener("mouseleave", function () { hunterEl.style.transform = ""; });
        }
        if (lastLevel && pr.level > lastLevel) notify("LEVEL UP", "You have reached Level " + pr.level + ".", true);
        lastLevel = pr.level;
      }
      var clock = $("#aw-clock", statusEl);
      if (clock) clock.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }

    /* ---------- quest rank badges ---------- */
    var RANKS = { critical: ["S", "aw-rank-s"], high: ["A", "aw-rank-a"], normal: ["C", "aw-rank-c"], low: ["D", "aw-rank-d"] };
    function decorateQuests() {
      $$(".portal-project-card").forEach(function (card) {
        if (card.querySelector(".aw-quest-rank")) return;
        var pri = card.querySelector("[class*='priority-']");
        var key = pri ? (pri.className.match(/priority-(\w+)/) || [])[1] : null;
        if (!key || !RANKS[key]) return;
        var badge = document.createElement("span");
        badge.className = "aw-quest-rank " + RANKS[key][1];
        badge.textContent = RANKS[key][0] + "-RANK";
        badge.title = "Quest rank (" + key + " priority)";
        var title = card.querySelector("h3");
        if (title) title.prepend(badge);
      });
    }

    /* ---------- animated counters ---------- */
    var counted = new WeakSet();
    function animateCounters() {
      $$(".executive-kpi strong,.stat b").forEach(function (el) {
        var target = num(el);
        if (!target || counted.has(el)) return;
        counted.add(el); el.dataset.awFinal = target;
        var start = null;
        function step(ts) {
          if (!start) start = ts;
          var p = Math.min(1, (ts - start) / 900);
          el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
          if (p < 1) requestAnimationFrame(step); else el.textContent = target;
        }
        requestAnimationFrame(step);
      });
    }

    /* ---------- keyboard system menu ---------- */
    $$(".executive-nav .tab").forEach(function (tab, i) {
      if (i < 7 && !tab.querySelector(".aw-key")) {
        var k = document.createElement("span");
        k.className = "aw-key"; k.textContent = i + 1;
        tab.appendChild(k);
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var tag = (document.activeElement || {}).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      var n = parseInt(e.key, 10);
      if (n >= 1 && n <= 7) {
        var tabs = $$(".executive-nav .tab").filter(function (t) { return t.offsetParent !== null; });
        if (tabs[n - 1]) tabs[n - 1].click();
      }
    });
    document.addEventListener("click", function (e) {
      var tab = e.target.closest ? e.target.closest(".executive-nav .tab") : null;
      if (tab) notify("SYSTEM", "Entering: " + tab.textContent.replace(/\d\s*$/, "").trim());
    });

    /* ---------- awakening sequence ---------- */
    function awakening() {
      var old = $("#aw-awakening"); if (old) old.remove();
      var ov = document.createElement("div");
      ov.id = "aw-awakening";
      ov.innerHTML = '<div class="aw-awake-rings"><i></i><i></i><i></i></div>' +
        '<small>[ SYSTEM ]</small><h2>AWAKENING</h2><p>Player authentication complete.<br>Welcome back, " + ((($("#admin") && !$("#admin").classList.contains("hidden") && $("#paStats") && $("#paStats").classList.contains("hidden")) ? "Guildmaster" : "Hunter") + ".</p>' +
        '<span>CLICK TO ENTER</span>';
      document.body.appendChild(ov);
      function close() { ov.classList.add("aw-out"); setTimeout(function () { ov.remove(); }, 650); }
      ov.addEventListener("click", close);
      setTimeout(close, 3000);
    }
    /* login typing readout */
    (function () {
      var visual = $(".aw-system-login-visual");
      if (!visual || $(".aw-typing", visual)) return;
      var line = document.createElement("div");
      line.className = "aw-typing";
      visual.appendChild(line);
      var lines = ["> Scanning player credentials…", "> Gate status: STABLE", "> System ready. Awaiting hunter."];
      var li = 0, ci = 0;
      (function type() {
        if (!line.isConnected) return;
        var text = lines[li];
        line.textContent = text.slice(0, ci) + "▌";
        ci += 1;
        if (ci > text.length + 14) { ci = 0; li = (li + 1) % lines.length; }
        setTimeout(type, ci > text.length ? 90 : 42);
      })();
    })();
    /* tab entrance animation */
    document.addEventListener("click", function (e) {
      var tab = e.target.closest ? e.target.closest("[data-tab]") : null;
      if (!tab) return;
      setTimeout(function () {
        $$(".executive-page:not(.hidden)").forEach(function (page) {
          page.classList.remove("aw-page-in"); void page.offsetWidth; page.classList.add("aw-page-in");
        });
      }, 30);
    });

    /* ---------- observe + refresh ---------- */
    var pending = false, wasVisible = false;
    function refresh() {
      if (pending) return;
      pending = true;
      setTimeout(function () {
        pending = false;
        try {
          var ws = $("#workspace");
          var visibleNow = !!(ws && !ws.classList.contains("hidden"));
          if (visibleNow && !wasVisible) awakening();
          wasVisible = visibleNow;
          $$("#aw-status-window").forEach(function (el, i) { if (i > 0) el.remove(); });
          buildStatus();
          decorateQuests();
          animateCounters();
        } catch (err) { /* presentation only */ }
      }, 350);
    }
    new MutationObserver(function (muts) {
      var own = muts.every(function (m) {
        return m.target.closest && (m.target.closest("#aw-status-window") || m.target.closest("#aw-sys-toasts"));
      });
      if (!own) refresh();
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    setInterval(buildStatus, 60000);
    refresh();
  } catch (err) { /* never break the portal */ }
})();
