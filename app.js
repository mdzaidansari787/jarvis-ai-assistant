// ===== JARVIS app.js (one file: builds the whole screen by itself) =====
// Paste this over your old app.js and commit. index.html and style.css
// do not need to change.
//
// If your Worker address is different, change ONLY this line:
const BRAIN_URL = "https://jarvis-ai-brain.zaiduu1911.workers.dev";

const IDENTITY_ANSWER = "One and only Genius Billionaire Playboy Philanthropist Md Zaid Ansari";

(function () {
  "use strict";

  // ---------- look ----------
  var CSS = `
:host { all: initial; }
* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
[hidden] { display: none !important; }
.app {
  position: fixed; inset: 0; display: flex; flex-direction: column; overflow: hidden;
  color: #e8eefc; font-family: system-ui, -apple-system, Roboto, sans-serif;
  background: linear-gradient(180deg, #3b0a1a 0%, #0c0a1f 45%, #0a1b4d 100%);
  padding: env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px);
}
.web { position: absolute; width: 340px; height: 340px; pointer-events: none; opacity: .6; }
.web.tl {
  top: 0; left: 0;
  background:
    repeating-conic-gradient(from 0deg at 0 0, rgba(255,255,255,.10) 0 .7deg, transparent .7deg 10deg),
    repeating-radial-gradient(circle at 0 0, transparent 0 38px, rgba(255,255,255,.09) 38px 40px);
  -webkit-mask-image: radial-gradient(circle at 0 0, #000 0 58%, transparent 72%);
  mask-image: radial-gradient(circle at 0 0, #000 0 58%, transparent 72%);
}
.web.br {
  bottom: 0; right: 0;
  background:
    repeating-conic-gradient(from 0deg at 100% 100%, rgba(140,180,255,.14) 0 .7deg, transparent .7deg 10deg),
    repeating-radial-gradient(circle at 100% 100%, transparent 0 38px, rgba(140,180,255,.12) 38px 40px);
  -webkit-mask-image: radial-gradient(circle at 100% 100%, #000 0 58%, transparent 72%);
  mask-image: radial-gradient(circle at 100% 100%, #000 0 58%, transparent 72%);
}
header { position: relative; display: flex; align-items: center; justify-content: space-between; padding: 14px 18px 4px; }
.status { display: flex; align-items: center; gap: 8px; font-size: 13px; letter-spacing: .22em; color: #9fb0d6; }
.dot { width: 10px; height: 10px; border-radius: 50%; background: #66708a; }
.dot.ok { background: #3ddc84; }
.dot.bad { background: #ff5d5d; }
.gear { font-size: 24px; line-height: 1; background: none; border: 0; color: #cfe3ff; padding: 6px; cursor: pointer; }
.hero { position: relative; display: flex; justify-content: center; padding: 8px 0 6px; }
.reactor {
  position: relative; width: 124px; height: 124px; padding: 13px; border-radius: 50%;
  background: repeating-conic-gradient(#4fd8ff 0 22deg, #1b2c4a 22deg 36deg);
  box-shadow: 0 0 26px rgba(79,216,255,.35), inset 0 0 0 4px rgba(255,255,255,.18);
}
.reactor::before { content: ""; position: absolute; inset: -9px; border-radius: 50%; border: 1px dashed rgba(79,216,255,.55); }
.core {
  width: 100%; height: 100%; border-radius: 50%; display: grid; place-items: center;
  background: radial-gradient(circle, #04101c 55%, #0a2236 100%);
  border: 2px solid rgba(255,255,255,.25); font-weight: 700; font-size: 13px; letter-spacing: .18em;
}
.reactor.listening, .reactor.speaking { animation: pulse 1.1s ease-in-out infinite; }
@keyframes pulse { 50% { box-shadow: 0 0 46px rgba(79,216,255,.75), inset 0 0 0 4px rgba(255,255,255,.32); } }
@media (prefers-reduced-motion: reduce) { .reactor { animation: none !important; } }
main { position: relative; flex: 1; overflow-y: auto; padding: 10px 18px; display: flex; flex-direction: column; gap: 14px; }
.row { display: flex; gap: 12px; align-items: flex-start; }
.av {
  flex: none; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center;
  border: 1.5px solid #4fd8ff; color: #4fd8ff; font-weight: 700; font-size: 14px;
}
.txt { line-height: 1.5; font-size: 16px; white-space: pre-wrap; word-break: break-word; padding-top: 4px; min-width: 0; }
.user {
  align-self: flex-end; max-width: 82%; padding: 10px 16px; line-height: 1.4; font-size: 16px; word-break: break-word;
  background: linear-gradient(135deg, #d11a42, #8a0f2d); border-radius: 20px 20px 6px 20px;
}
.sys { align-self: center; font-size: 12px; color: #9fb0d6; }
.chips { position: relative; display: flex; gap: 8px; padding: 6px 18px; overflow-x: auto; }
.chips button {
  flex: none; font: inherit; font-size: 13px; color: #dce8ff; cursor: pointer; padding: 8px 14px; border-radius: 999px;
  border: 1px solid rgba(255,255,255,.25); background: rgba(255,255,255,.07);
}
.confirm {
  position: relative; margin: 4px 16px 6px; padding: 12px 14px; border-radius: 14px;
  border: 1px solid #4fd8ff; background: rgba(5,10,30,.88);
}
.confirm p { margin: 0 0 10px; line-height: 1.4; }
.cbtns { display: flex; gap: 8px; }
.cbtns button, .panel button {
  font: inherit; color: #fff; cursor: pointer; padding: 10px 14px; border-radius: 10px; border: 1px solid #4fd8ff; background: #0f3a55;
}
button.ghost { background: transparent; border-color: rgba(255,255,255,.3); color: #cfd8ee; }
form { position: relative; display: flex; gap: 8px; align-items: center; padding: 8px 14px 6px; }
#input {
  flex: 1; min-width: 0; height: 50px; padding: 0 18px; font: inherit; font-size: 16px; color: #fff;
  border-radius: 25px; border: 1px solid #b0173d; background: rgba(10,10,30,.72);
}
#input::placeholder { color: #8d97b5; }
#mic {
  flex: none; width: 50px; height: 50px; border-radius: 50%; border: 0; font-size: 22px; cursor: pointer; color: #fff;
  background: linear-gradient(135deg, #2f6bff, #1b3fb5);
}
#mic.on { box-shadow: 0 0 0 4px rgba(79,216,255,.5); }
#send {
  flex: none; height: 50px; padding: 0 22px; border-radius: 25px; border: 0; font: inherit; font-weight: 700; font-size: 16px;
  color: #fff; cursor: pointer; background: linear-gradient(135deg, #f0284f, #b3123a);
}
#send:disabled { opacity: .5; }
button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid #4fd8ff; outline-offset: 2px; }
footer { position: relative; text-align: center; font-size: 11px; letter-spacing: .08em; line-height: 1.7; color: #8da0cc; padding: 2px 10px 10px; }
.panel { position: absolute; inset: 0; z-index: 5; overflow-y: auto; padding: 18px; background: rgba(4,6,16,.97); }
.phead { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.phead h2 { margin: 0; font-size: 18px; letter-spacing: .12em; }
.panel label { display: flex; flex-direction: column; gap: 6px; margin-bottom: 14px; font-size: 13px; color: #9fb0d6; }
.panel label.check { flex-direction: row; align-items: center; gap: 10px; font-size: 16px; color: #e8eefc; }
.panel select, .panel input[type="password"] {
  font: inherit; font-size: 16px; padding: 10px; border-radius: 10px; color: #fff; border: 1px solid rgba(255,255,255,.25); background: #0d1428;
}
.panel input[type="checkbox"] { width: 20px; height: 20px; }
`;

  var HTML = `
<div class="app">
  <div class="web tl"></div><div class="web br"></div>
  <header>
    <div class="status"><span class="dot" id="dot"></span><span id="statusText">ONLINE</span></div>
    <button class="gear" id="gear" type="button" aria-label="Settings">&#9881;</button>
  </header>
  <div class="hero"><div class="reactor" id="reactor"><div class="core">JARVIS</div></div></div>
  <main id="log" aria-live="polite"></main>
  <div class="chips">
    <button type="button" data-chip="translate">Translate to Hindi</button>
    <button type="button" data-chip="time">Time and date</button>
    <button type="button" data-chip="explain">Explain something</button>
    <button type="button" data-chip="who">Who made you?</button>
  </div>
  <section class="confirm" id="confirm" hidden>
    <p id="confirmText"></p>
    <div class="cbtns">
      <button type="button" id="cYes">Yes, do it</button>
      <button type="button" id="cNo" class="ghost">Cancel</button>
    </div>
  </section>
  <form id="form" autocomplete="off">
    <input id="input" type="text" placeholder="Speak your question" aria-label="Message" enterkeyhint="send">
    <button type="button" id="mic" aria-label="Speak">&#127908;</button>
    <button type="submit" id="send">Ask</button>
  </form>
  <footer>This JARVIS is inspired by Tony Stark's J.A.R.V.I.S.<br><span id="aiState">AI CHECKING...</span></footer>
  <aside class="panel" id="panel" hidden>
    <div class="phead"><h2>SETTINGS</h2><button type="button" id="closePanel" class="ghost">Close</button></div>
    <label class="check"><input type="checkbox" id="sSpeak"> Speak replies</label>
    <label class="check"><input type="checkbox" id="sConvo"> Conversation mode</label>
    <label>Mic language
      <select id="sMic"><option value="en-IN">English (India)</option><option value="hi-IN">Hindi</option></select>
    </label>
    <label>Reply language
      <select id="sReply">
        <option value="auto">Auto</option><option value="english">English</option>
        <option value="hindi">Hindi</option><option value="hinglish">Hinglish</option>
      </select>
    </label>
    <label>Speed
      <select id="sSpeed">
        <option value="slow">Slow</option><option value="normal">Normal</option>
        <option value="fast">Fast</option><option value="vfast">Very fast</option>
      </select>
    </label>
    <label>Voice
      <select id="sVoice"><option value="auto">Automatic (male)</option></select>
    </label>
    <label>Voice tone
      <select id="sTone">
        <option value="deep">Deep</option><option value="low">Low</option>
        <option value="normal">Normal</option><option value="high">High</option>
      </select>
    </label>
    <label>Access key (optional)
      <input type="password" id="sKey" placeholder="Only if you set JARVIS_KEY in the Worker" autocomplete="off">
    </label>
    <button type="button" id="sTest">TEST VOICE</button>
  </aside>
</div>
`;

  var SPEED = { slow: 0.8, normal: 1, fast: 1.25, vfast: 1.5 };
  var TONE = { deep: 0.6, low: 0.8, normal: 1, high: 1.3 };

  function boot() {
    // hide whatever the old index.html drew, then mount our own screen
    Array.prototype.forEach.call(document.body.children, function (el) {
      if (el.tagName !== "SCRIPT") el.style.display = "none";
    });
    document.body.style.margin = "0";
    document.body.style.background = "#05060c";

    var host = document.createElement("div");
    host.id = "jarvis-host";
    document.body.appendChild(host);
    var root = host.attachShadow({ mode: "open" });
    root.innerHTML = "<style>" + CSS + "</style>" + HTML;
    function $(id) { return root.getElementById(id); }

    var log = $("log"), form = $("form"), input = $("input"), micBtn = $("mic"), sendBtn = $("send");
    var reactor = $("reactor"), statusText = $("statusText"), dot = $("dot"), aiState = $("aiState");
    var confirmBox = $("confirm"), confirmText = $("confirmText"), panel = $("panel");

    // ---------- settings ----------
    var settings = { speak: true, convo: false, micLang: "en-IN", replyLang: "auto", speed: "normal", voice: "auto", tone: "deep", key: "" };
    try { Object.assign(settings, JSON.parse(localStorage.getItem("jarvis-settings") || "{}")); } catch (e) { /* ignore */ }
    function save() { try { localStorage.setItem("jarvis-settings", JSON.stringify(settings)); } catch (e) { /* ignore */ } }

    function bind(id, key, isCheck) {
      var el = $(id);
      if (isCheck) el.checked = !!settings[key]; else el.value = settings[key];
      el.addEventListener("change", function () {
        settings[key] = isCheck ? el.checked : el.value;
        save();
      });
    }
    bind("sSpeak", "speak", true);
    bind("sConvo", "convo", true);
    bind("sMic", "micLang");
    bind("sReply", "replyLang");
    bind("sSpeed", "speed");
    bind("sTone", "tone");
    bind("sKey", "key");

    // ---------- voices ----------
    var canSpeak = "speechSynthesis" in window;
    function loadVoices() {
      if (!canSpeak) return;
      var sel = $("sVoice");
      while (sel.options.length > 1) sel.remove(1);
      speechSynthesis.getVoices().forEach(function (v) {
        var o = document.createElement("option");
        o.value = v.voiceURI;
        o.textContent = v.name + " (" + v.lang + ")";
        sel.appendChild(o);
      });
      sel.value = settings.voice;
      if (sel.value !== settings.voice) sel.value = "auto";
    }
    bind("sVoice", "voice");
    if (canSpeak) { speechSynthesis.onvoiceschanged = loadVoices; loadVoices(); }

    function normLang(l) { return String(l || "").toLowerCase().replace("_", "-"); }
    function pickVoice(lang) {
      if (!canSpeak) return null;
      var voices = speechSynthesis.getVoices();
      if (settings.voice !== "auto") {
        var chosen = voices.filter(function (v) { return v.voiceURI === settings.voice; })[0];
        if (chosen) return chosen;
      }
      var base = lang.slice(0, 2);
      var pool = voices.filter(function (v) { return normLang(v.lang).indexOf(base) === 0; });
      var male = pool.filter(function (v) { return /male/i.test(v.name) && !/female/i.test(v.name); })[0];
      var exact = pool.filter(function (v) { return normLang(v.lang) === normLang(lang); })[0];
      return male || exact || pool[0] || null;
    }

    // ---------- state ----------
    var state = "idle", busy = false, listening = false, brainOk = false, pending = null, rec = null;
    var chat = [];

    function clock() {
      var d = new Date();
      return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
    }
    function setState(s) {
      state = s;
      reactor.classList.toggle("listening", s === "listening");
      reactor.classList.toggle("speaking", s === "speaking");
      micBtn.classList.toggle("on", s === "listening");
      var labels = { listening: "LISTENING...", thinking: "THINKING...", speaking: "SPEAKING..." };
      statusText.textContent = labels[s] || ("ONLINE \u00b7 " + clock());
    }
    setState("idle");
    setInterval(function () { if (state === "idle") setState("idle"); }, 20000);

    // ---------- messages ----------
    function scrollDown() { log.scrollTop = log.scrollHeight; }
    function addUser(text) {
      var el = document.createElement("div");
      el.className = "user";
      el.textContent = text;
      log.appendChild(el);
      scrollDown();
    }
    function addJarvis() {
      var row = document.createElement("div");
      row.className = "row";
      var av = document.createElement("div");
      av.className = "av";
      av.textContent = "J";
      var txt = document.createElement("div");
      txt.className = "txt";
      row.appendChild(av);
      row.appendChild(txt);
      log.appendChild(row);
      scrollDown();
      return txt;
    }
    function reveal(el, text) {
      return new Promise(function (resolve) {
        var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reduce) { el.textContent = text; scrollDown(); resolve(); return; }
        var parts = text.split(/(\s+)/);
        var i = 0;
        el.textContent = "";
        var timer = setInterval(function () {
          if (i >= parts.length) { clearInterval(timer); resolve(); return; }
          el.textContent += parts[i++];
          scrollDown();
        }, 30);
      });
    }

    // ---------- speaking ----------
    function stopSpeaking() { if (canSpeak) speechSynthesis.cancel(); }
    function speak(text, force) {
      return new Promise(function (resolve) {
        if ((!settings.speak && !force) || !canSpeak) { resolve(); return; }
        var clean = text.replace(/[*_#`~>]/g, "").replace(/\s+/g, " ").trim();
        if (!clean) { resolve(); return; }
        speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(clean);
        var lang = /[\u0900-\u097F]/.test(clean) ? "hi-IN" : "en-IN";
        u.lang = lang;
        var v = pickVoice(lang);
        if (v) { u.voice = v; u.lang = v.lang; }
        u.rate = SPEED[settings.speed] || 1;
        u.pitch = TONE[settings.tone] || 1;
        var done = false, guard = null;
        function finish() {
          if (done) return;
          done = true;
          clearTimeout(guard);
          if (state === "speaking") setState("idle");
          resolve();
        }
        guard = setTimeout(finish, clean.length * 110 + 3000);
        u.onstart = function () { setState("speaking"); };
        u.onend = finish;
        u.onerror = finish;
        speechSynthesis.speak(u);
      });
    }

    // Jarvis talks: text is revealed while the voice speaks
    function say(text, noListen) {
      var el = addJarvis();
      return Promise.all([reveal(el, text), speak(text)]).then(function () {
        if (settings.convo && !noListen) setTimeout(startListening, 450);
      });
    }

    // ---------- Worker calls ----------
    function api(path, body) {
      var headers = { "Content-Type": "application/json" };
      if (settings.key) headers["x-jarvis-key"] = settings.key;
      var ctrl = new AbortController();
      var t = setTimeout(function () { ctrl.abort(); }, 30000);
      return fetch(BRAIN_URL + path, {
        method: body ? "POST" : "GET",
        headers: headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: ctrl.signal
      }).then(function (r) {
        clearTimeout(t);
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok) {
            var msg = d.error || ("HTTP " + r.status);
            if (r.status === 401) msg += " (open Settings and enter the Access key)";
            throw new Error(msg);
          }
          return d;
        });
      }, function (err) { clearTimeout(t); throw err; });
    }
    function whyText(e) { return e && e.name === "AbortError" ? "Timed out" : (e && e.message) || "Unknown error"; }

    function checkBrain() {
      return fetch(BRAIN_URL + "/health", { cache: "no-store" })
        .then(function (r) { return r.json(); })
        .then(function (d) { brainOk = !!(d && d.ok); })
        .catch(function () { brainOk = false; })
        .then(function () {
          aiState.textContent = brainOk ? "AI ONLINE \u00b7 TAP THE MIC TO SPEAK" : "AI OFFLINE \u00b7 CHECK THE WORKER";
          dot.className = "dot " + (brainOk ? "ok" : "bad");
        });
    }

    function askAI(text) {
      chat.push({ role: "user", content: text });
      busy = true;
      sendBtn.disabled = true;
      setState("thinking");
      return api("/chat", { messages: chat.slice(-12), lang: settings.replyLang }).then(function (d) {
        busy = false; sendBtn.disabled = false; setState("idle");
        var reply = d.reply || "I have no answer for that.";
        chat.push({ role: "assistant", content: reply });
        return say(reply);
      }, function (e) {
        busy = false; sendBtn.disabled = false; setState("idle");
        chat.pop();
        checkBrain();
        return say("I could not reach my AI brain just now. [Reason: " + whyText(e) + "]", true);
      });
    }

    // ---------- confirm card (phone actions, forgetting) ----------
    function askConfirm(label, run) {
      pending = { label: label, run: run };
      confirmText.textContent = "Do this? " + label;
      confirmBox.hidden = false;
    }
    function closeConfirm() { pending = null; confirmBox.hidden = true; }
    function confirmYes() {
      if (!pending) return;
      var p = pending;
      closeConfirm();
      p.run();
    }
    function confirmNo() {
      if (!pending) return;
      closeConfirm();
      say("Cancelled.", true);
    }
    $("cYes").addEventListener("click", confirmYes);
    $("cNo").addEventListener("click", confirmNo);

    // A web app cannot start arbitrary Android intents. tel:, sms:, wa.me,
    // YouTube and Maps links are handed to the installed app by Android.
    function openUrl(url) {
      say("Opening.", true);
      if (/^(tel|sms):/.test(url)) { window.location.href = url; return; }
      var w = window.open(url, "_blank", "noopener");
      if (!w) window.location.href = url;
    }

    // ---------- commands (English + Hinglish) ----------
    function plainNumber(s) { return s.replace(/[^\d+]/g, ""); }
    function waNumber(s) {
      var d = s.replace(/\D/g, "");
      return d.length === 10 ? "91" + d : d;
    }

    function parseCommand(t) {
      var m;
      m = t.match(/^(?:remember|yaad rakho)\s+(?:that\s+|ki\s+)?(.+)$/i);
      if (m) return { type: "remember", value: m[1] };

      if (/^(?:what do you remember|show (?:my )?(?:memories|notes)|meri yaad|tumhe kya yaad hai|mujhe kya yaad hai)/i.test(t)) {
        return { type: "memories" };
      }

      m = t.match(/^(?:forget|bhool ja|bhul ja)\s+(.+)$/i);
      if (m && m[1].length >= 3 && !/^(it|that|this|about it)$/i.test(m[1])) return { type: "forget", value: m[1] };

      m = t.match(/^(?:call|call karo|phone karo)\s+([\d+\s-]{5,})$/i);
      if (m) {
        var num = plainNumber(m[1]);
        return { type: "action", label: "Call " + num, url: "tel:" + num };
      }

      m = t.match(/^(?:sms|text)\s+([\d+\s-]{8,})\s+(.+)$/i);
      if (m) {
        return { type: "action", label: 'SMS to ' + plainNumber(m[1]) + ': "' + m[2] + '"', url: "sms:" + plainNumber(m[1]) + "?body=" + encodeURIComponent(m[2]) };
      }

      m = t.match(/^whatsapp\s+([\d+\s-]{8,})\s+(.+)$/i);
      if (m) {
        var wa = waNumber(m[1]);
        return { type: "action", label: 'WhatsApp to ' + wa + ': "' + m[2] + '"', url: "https://wa.me/" + wa + "?text=" + encodeURIComponent(m[2]) };
      }

      m = t.match(/^(?:play|search)\s+(.+?)\s+on youtube$/i) || t.match(/^youtube\s+(.+)$/i);
      if (m) {
        return { type: "action", label: 'Search YouTube for "' + m[1] + '"', url: "https://www.youtube.com/results?search_query=" + encodeURIComponent(m[1]) };
      }

      m = t.match(/^(?:navigate to|directions to|maps?)\s+(.+)$/i);
      if (m) {
        return { type: "action", label: 'Open Maps for "' + m[1] + '"', url: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(m[1]) };
      }
      return null;
    }

    function timeAnswer() {
      var d = new Date();
      var time = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
      var date = d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      return "It is " + time + " on " + date + ".";
    }

    function handle(raw) {
      var text = String(raw || "").trim();
      if (!text) return Promise.resolve();
      stopSpeaking();
      addUser(text);

      if (pending) {
        if (/^(yes|yeah|haan|han|ha|ok|okay|kar do|karo)$/i.test(text)) { confirmYes(); return Promise.resolve(); }
        if (/^(no|nahi|nahin|cancel|ruko)$/i.test(text)) { confirmNo(); return Promise.resolve(); }
      }

      if (/(who (made|created|built) you|who is your (creator|maker|owner)|tumhe kisne|tumhara (creator|malik)|kisne banaya)/i.test(text)) {
        return say(IDENTITY_ANSWER);
      }

      var words = text.split(/\s+/).length;
      if (words <= 7 && /\b(time|date|samay|tarikh|taareekh|kitne baje)\b/i.test(text)) {
        return say(timeAnswer());
      }

      var cmd = parseCommand(text);
      if (!cmd) {
        if (busy) return Promise.resolve();
        return askAI(text);
      }

      if (cmd.type === "remember") {
        return api("/remember", { text: cmd.value }).then(
          function () { return say("Saved: " + cmd.value); },
          function (e) { return say("I could not save that. [Reason: " + whyText(e) + "]", true); }
        );
      }
      if (cmd.type === "memories") {
        return api("/memories").then(function (d) {
          var list = d.memories || [];
          if (!list.length) return say("Nothing saved yet. Say: remember that ...");
          return say(list.map(function (m) { return "- " + m.text; }).join("\n"));
        }, function (e) { return say("I could not load your notes. [Reason: " + whyText(e) + "]", true); });
      }
      if (cmd.type === "forget") {
        askConfirm('Forget all saved notes containing "' + cmd.value + '"', function () {
          api("/forget", { text: cmd.value }).then(
            function (d) { say("Done. Removed " + (d.deleted || 0) + " note(s).", true); },
            function (e) { say("I could not do that. [Reason: " + whyText(e) + "]", true); }
          );
        });
        return Promise.resolve();
      }
      if (cmd.type === "action") {
        askConfirm(cmd.label, function () { openUrl(cmd.url); });
        return Promise.resolve();
      }
      return Promise.resolve();
    }

    // ---------- voice input ----------
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;

    function startListening() {
      if (!SR) { say("Voice input needs Chrome on Android.", true); return; }
      if (listening || busy) return;
      stopSpeaking();
      var heard = "";
      rec = new SR();
      rec.lang = settings.micLang;
      rec.interimResults = true;
      rec.continuous = false;
      rec.onstart = function () { listening = true; setState("listening"); };
      rec.onresult = function (e) {
        var interim = "";
        for (var i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) heard += e.results[i][0].transcript;
          else interim += e.results[i][0].transcript;
        }
        input.value = (heard + interim).trim();
      };
      rec.onerror = function (e) {
        listening = false;
        setState("idle");
        if (e.error !== "no-speech" && e.error !== "aborted") {
          say("Mic error: " + e.error + ". Check the microphone permission.", true);
        }
      };
      rec.onend = function () {
        listening = false;
        if (state === "listening") setState("idle");
        var t = (heard || input.value).trim();
        input.value = "";
        if (t) handle(t);
      };
      try { rec.start(); } catch (e) { listening = false; setState("idle"); }
    }

    micBtn.addEventListener("click", function () {
      if (listening && rec) { rec.stop(); return; }
      startListening();
    });
    if (!SR) micBtn.title = "Voice input needs Chrome on Android";

    // ---------- buttons ----------
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var t = input.value.trim();
      if (!t) return;
      input.value = "";
      handle(t);
    });

    Array.prototype.forEach.call(root.querySelectorAll("[data-chip]"), function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-chip");
        if (k === "translate") { input.value = "Translate to Hindi: "; input.focus(); }
        else if (k === "explain") { input.value = "Explain "; input.focus(); }
        else if (k === "time") { handle("What is the time and date?"); }
        else if (k === "who") { handle("Who made you?"); }
      });
    });

    $("gear").addEventListener("click", function () { panel.hidden = false; });
    $("closePanel").addEventListener("click", function () { panel.hidden = true; });
    $("sTest").addEventListener("click", function () {
      speak("Systems online. This is how I sound.", true);
    });

    // ---------- start ----------
    reveal(addJarvis(), "Systems online. Hello! I am JARVIS. How may I assist you?");
    checkBrain();
    setInterval(function () { if (!document.hidden) checkBrain(); }, 60000);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
