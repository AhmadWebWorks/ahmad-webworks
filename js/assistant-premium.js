/* Ahmad WebWorks Assistant — additive premium enhancements (2026-12-22).
   Separate from assistant-widget.js on purpose: if anything here fails,
   the original assistant keeps working untouched. It only uses the
   widget's public DOM surface (input + form submit). */
(function () {
  "use strict";
  try {
    var FOLLOW_UPS = [
      "How long does a website take?",
      "How much does a website cost?",
      "Show me your work"
    ];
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

      /* Auto-growing input */
      function resize() {
        input.style.height = "auto";
        input.style.height = Math.min(input.scrollHeight, 120) + "px";
      }
      input.addEventListener("input", resize);

      /* Follow-up chips after each bot answer (not after lead cards) */
      var lastChipRow = null;
      function addChips() {
        if (lastChipRow && lastChipRow.isConnected) lastChipRow.remove();
        var row = document.createElement("div");
        row.className = "aw-chat-chips aw-premium-chips";
        FOLLOW_UPS.forEach(function (text) {
          var chip = document.createElement("button");
          chip.type = "button";
          chip.className = "aw-chat-chip";
          chip.textContent = text;
          chip.addEventListener("click", function () {
            var send = root.querySelector(".aw-chat-send");
            if (send && send.disabled) return;
            input.value = text;
            resize();
            if (typeof form.requestSubmit === "function") form.requestSubmit();
          });
          row.appendChild(chip);
        });
        messages.appendChild(row);
        lastChipRow = row;
        messages.scrollTop = messages.scrollHeight;
      }

      var observer = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var nodes = mutations[i].addedNodes;
          for (var j = 0; j < nodes.length; j++) {
            var node = nodes[j];
            if (node.nodeType !== 1) continue;
            if (node.classList && node.classList.contains("aw-chat-message") &&
                !node.classList.contains("is-user") &&
                !node.classList.contains("is-pending") &&
                !node.classList.contains("aw-lead-card")) {
              /* Wait a beat so the answer renders first */
              setTimeout(addChips, 350);
              return;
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
