/* Ahmad WebWorks Assistant — additive premium enhancements (v2, 2026-12-22).
   Separate from assistant-widget.js on purpose: if anything here fails,
   the original assistant keeps working untouched. Only uses the widget's
   public DOM surface (input + form submit).
   v2 fixes "mixed up" thread order: chips are inserted synchronously
   right after the answer node (no timer), never repeat the question just
   asked, original top chips hide once the conversation starts, input
   height resets after sending, no forced scroll, no chips over lead form. */
(function () {
  "use strict";
  try {
    var POOL = [
      "How much does a website cost?",
      "How long does a website take?",
      "Show me your work",
      "What services do you offer?",
      "Where are you based?",
      "Can you improve my existing website?"
    ];
    /* Answer guards: three intents the server knowledge retrieval mixed
       up live (timeline -> Privacy+pricing, work -> Join Team, location
       -> outdated wording). Answer them correctly here; every other
       question goes to the server untouched. Same guards are in both
       engine copies for when the Edge Function is redeployed. */
    var GUARDS = [
      { re: /\b(how long|timeline|deadline|delivery time|turnaround|duration|when can you deliver|when will you deliver|when is it ready)\b/i,
        not: /\bmerivo\b/i,
        answer: "There is no standard delivery time I can quote honestly. Your timeline is agreed before work begins, after the pages, content and features are understood. Share your project details and Ahmad will confirm a realistic schedule: https://ahmadwebworks.dev/contact.html" },
      { re: /\b(show|see|view|share)\b[^.?!]*\b(work|portfolio|projects|examples)\b/i,
        answer: "Our live work includes Dua Boutique, an e-commerce website with WhatsApp ordering, and Merivo, a business operations platform. You can see both, plus labelled design concepts, here: https://ahmadwebworks.dev/portfolio.html" },
      { re: /\b(where are you based|where is .* based|your location|based in|located)\b/i,
        answer: "Ahmad WebWorks is a founder-led independent studio serving clients in Pakistan & worldwide, working remotely. You deal directly with the founder throughout your project." }
    ];
    if (window.fetch && !window.__awPremiumFetchGuard) {
      window.__awPremiumFetchGuard = true;
      var originalFetch = window.fetch.bind(window);
      window.fetch = function (url, options) {
        try {
          if (typeof url === "string" && url.indexOf("aw-assistant") !== -1 &&
              options && typeof options.body === "string") {
            var payload = JSON.parse(options.body);
            if (payload && payload.action === "chat" && payload.message) {
              for (var i = 0; i < GUARDS.length; i++) {
                var g = GUARDS[i];
                if (g.re.test(payload.message) && !(g.not && g.not.test(payload.message))) {
                  return Promise.resolve(new Response(
                    JSON.stringify({ ok: true, answer: g.answer }),
                    { status: 200, headers: { "Content-Type": "application/json" } }
                  ));
                }
              }
            }
          }
        } catch (err) { /* fall through to real fetch */ }
        return originalFetch(url, options);
      };
    }
    var tries = 0;
    var timer = setInterval(function () {
      tries += 1;
      var root = document.querySelector(".aw-assistant");
      if (!root) {
        if (tries > 40) clearInterval(timer);
        return;
      }
      clearInterval(timer);
      enhance(root);
    }, 250);

    function enhance(root) {
      var input = root.querySelector(".aw-chat-input");
      var form = root.querySelector(".aw-chat-form");
      var messages = root.querySelector(".aw-chat-messages");
      if (!input || !form || !messages) return;
      var lastQuestion = "";
      var asked = {};
      var chipRow = null;

      function resize() {
        input.style.height = "auto";
        input.style.height = Math.min(input.scrollHeight, 120) + "px";
      }
      input.addEventListener("input", resize);
      input.addEventListener("input", function () { lastQuestion = input.value.trim(); });
      root.addEventListener("click", function (event) {
        var chip = event.target.closest ? event.target.closest(".aw-chat-chip") : null;
        if (chip) lastQuestion = chip.textContent.trim();
      }, true);
      form.addEventListener("submit", function () {
        if (input.value.trim()) lastQuestion = input.value.trim();
        if (lastQuestion) asked[lastQuestion.toLowerCase()] = true;
        hideOriginalChips();
        removeChips();
        setTimeout(function () { input.style.height = ""; }, 0);
      });

      function hideOriginalChips() {
        var original = messages.querySelector(".aw-chat-chips:not(.aw-premium-chips)");
        if (original) original.style.display = "none";
      }
      function removeChips() {
        if (chipRow && chipRow.isConnected) chipRow.remove();
        chipRow = null;
      }
      function nearBottom() {
        return messages.scrollHeight - messages.scrollTop - messages.clientHeight < 160;
      }
      function send(text) {
        var sendBtn = root.querySelector(".aw-chat-send");
        if (sendBtn && sendBtn.disabled) return;
        if (input.value.trim() && input.value.trim() !== text) return; /* keep draft */
        input.value = text;
        if (typeof form.requestSubmit === "function") form.requestSubmit();
      }
      function addChipsAfter(answerNode) {
        if (messages.querySelector(".aw-lead-card")) return;
        removeChips();
        var wasNearBottom = nearBottom();
        var row = document.createElement("div");
        row.className = "aw-chat-chips aw-premium-chips";
        var shown = 0;
        POOL.forEach(function (text) {
          if (shown >= 3) return;
          if (asked[text.toLowerCase()] || text.toLowerCase() === lastQuestion.toLowerCase()) return;
          shown += 1;
          var chip = document.createElement("button");
          chip.type = "button";
          chip.className = "aw-chat-chip";
          chip.textContent = text;
          chip.addEventListener("click", function () { send(text); });
          row.appendChild(chip);
        });
        answerNode.after(row);
        chipRow = row;
        if (wasNearBottom) messages.scrollTop = messages.scrollHeight;
      }

      /* Guard original chips: never overwrite input while a reply is pending */
      root.addEventListener("click", function (event) {
        var chip = event.target.closest ? event.target.closest(".aw-chat-chip") : null;
        if (!chip || chip.closest(".aw-premium-chips")) return;
        var sendBtn = root.querySelector(".aw-chat-send");
        if (sendBtn && sendBtn.disabled) {
          event.preventDefault();
          event.stopPropagation();
        }
      }, true);

      var observer = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var nodes = mutations[i].addedNodes;
          for (var j = 0; j < nodes.length; j++) {
            var node = nodes[j];
            if (node.nodeType !== 1 || !node.classList) continue;
            if (node.classList.contains("aw-lead-card")) { removeChips(); continue; }
            if (node.classList.contains("aw-chat-message") &&
                !node.classList.contains("is-user") &&
                !node.classList.contains("is-pending") &&
                !node.classList.contains("aw-lead-card")) {
              addChipsAfter(node);
            }
          }
        }
      });
      observer.observe(messages, { childList: true });
    }
  } catch (err) {
    /* Enhancement only — never break the assistant. */
  }
})();
