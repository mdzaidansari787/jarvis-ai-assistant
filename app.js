// ===== JARVIS app.js (voice + reveal + language + male voice + phone actions) =====

// If your Worker address is different, change ONLY this line:
const BRAIN_URL = "https://jarvis-ai-brain. zaiduu1911.workers.dev";

const IDENTITY_ANSWER = "One and only Genius Billionaire Playboy Philanthropist Md Zaid Ansari";

// ---------- Page elements ----------
const $ = (id) => document.getElementById(id);
const chatForm = $("chatForm");
const messageInput = $("messageInput");
const chatWindow = $("chatWindow");
const toast = $("toast");
const micBtn = $("micBtn");
const stopBtn = $("stopBtn");
const voiceStatus = $("voiceStatus");
const wave = $("wave");
const coreWrap = $("coreWrap");
const voiceSettings = $("voiceSettings");
const optSpeak = $("optSpeak");
const optConversation = $("optConversation");
const optLang = $("optLang");
const optReplyLang = $("optReplyLang");
const optSpeed = $("optSpeed");
const optVoice = $("optVoice");
const optPitch = $("optPitch");
const testVoiceBtn = $("testVoiceBtn");
const clock = $("clock");

// ---------- Settings (saved on this phone only) ----------
const SETTINGS_KEY = "jarvis-settings-v1";
const settings = {
  speak: true,
  conversation: false,
  lang: "en-IN", // microphone language
  replyLang: "auto", // auto | english | hindi | hinglish
  speed: "1",
  pitch: "0.85",
  voice: "",
};

function loadSettings() {
  try {
    // Older versions saved these two separately
    const oldPitch = localStorage.getItem("jarvis-pitch");
    const oldLang = localStorage.getItem("jarvis-lang");
    if (["0.7", "0.85", "1", "1.2"].includes(oldPitch)) settings.pitch = oldPitch;
    if (["english", "hindi", "hinglish"].includes(oldLang)) settings.replyLang = oldLang;

    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (typeof saved.speak === "boolean") settings.speak = saved.speak;
    if (typeof saved.conversation === "boolean") settings.conversation = saved.conversation;
    if (saved.lang === "en-IN" || saved.lang === "hi-IN") settings.lang = saved.lang;
    if (["auto", "english", "hindi", "hinglish"].includes(saved.replyLang)) settings.replyLang = saved.replyLang;
    if (["0.8", "1", "1.2", "1.5"].includes(saved.speed)) settings.speed = saved.speed;
    if (["0.7", "0.85", "1", "1.2"].includes(saved.pitch)) settings.pitch = saved.pitch;
    if (typeof saved.voice === "string") settings.voice = saved.voice;
  } catch (e) {
    // Storage not available: keep defaults
  }
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (e) {
    // Ignore: settings just will not be remembered
  }
}

// ---------- State ----------
let history = []; // short memory of this conversation (cleared when you close the app)
let waiting = false; // waiting for the AI brain
let listening = false; // microphone is listening
let speaking = false; // JARVIS is speaking
let speakToken = 0; // used to cancel old speech
let activeRecognition = null;
let recognitionCancelled = false;

const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
const synth = window.speechSynthesis;

// ---------- Small helpers ----------
function showToast(text, ms) {
  if (!toast) return;
  toast.textContent = text;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), ms || 4000);
}

function addMessage(text, sender) {
  const message = document.createElement("div");
  message.className = `message ${sender}`;

  if (sender === "assistant") {
    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = "J";
    message.appendChild(avatar);
  }

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;

  message.appendChild(bubble);
  chatWindow.appendChild(message);
  chatWindow.scrollTop = chatWindow.scrollHeight;
  return bubble;
}

function updateUI() {
  let text = "AI ONLINE · TAP THE MIC TO SPEAK";
  if (!SpeechRecognitionAPI) text = "AI ONLINE · VOICE INPUT NEEDS CHROME ON ANDROID";
  if (listening) text = "LISTENING...";
  else if (waiting) text = "THINKING...";
  else if (speaking) text = "SPEAKING...";

  voiceStatus.textContent = text;
  coreWrap.classList.toggle("thinking", waiting);
  coreWrap.classList.toggle("listening", listening);
  coreWrap.classList.toggle("speaking", speaking);
  micBtn.classList.toggle("active", listening);
  stopBtn.hidden = !(listening || speaking);
  wave.classList.toggle("on", listening || speaking);
}

function tickClock() {
  clock.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// ---------- Commands that never need the AI ----------
const IDENTITY_QUESTION =
  /who (has )?(created|made|built|developed|designed) (you|u|jarvis)\b|who('s| is) your (creator|maker|developer|owner)|(tumhe|tumko|tujhe|aapko|apko) (kisne|kis ne) banaya|(kisne|kis ne) banaya (hai )?(tumhe|tumko|tujhe|aapko|apko)|(तुम्हें|तुमको|आपको) किसने बनाया/i;

// Exact answers the AI cannot know (your phone's real time and date) and fixed answers
function getLocalReply(text) {
  if (IDENTITY_QUESTION.test(text)) return IDENTITY_ANSWER;

  const msg = text.toLowerCase();
  const shortMessage = msg.split(/\s+/).length <= 6;

  if (shortMessage && /\btime\b/.test(msg)) {
    const now = new Date();
    return "The current time is " + now.toLocaleTimeString() + ", and today's date is " + now.toLocaleDateString() + ".";
  }
  if (shortMessage && /\bdate\b/.test(msg))
    return "Today's date is " + new Date().toLocaleDateString();

  return null;
}

// ---------- Phone actions (YouTube, Google, alarm) ----------
// Decides if a fixed reply should be Hinglish or English
const HINGLISH_WORDS =
  /\b(kholo|khol|chalao|chala|karo|kro|lagao|laga|mujhe|baje|bje|subah|shaam|raat|dopahar|kal|aaj|kya|hai|mein|par|bajao|dikhao|batao)\b/;

function useHinglish(text) {
  if (settings.replyLang === "hinglish" || settings.replyLang === "hindi") return true;
  if (settings.replyLang === "english") return false;
  return HINGLISH_WORDS.test(text.toLowerCase()) || /[\u0900-\u097F]/.test(text);
}

// Picks the English or Hinglish version of a fixed reply
function tr(text, en, hi) {
  return useHinglish(text) ? hi : en;
}

const FILLER =
  /\b(youtube|yt|google|kholo|khol|do|open|play|chalao|chala|search|karo|kro|kar|par|pe|on|me|mein|se|ke|liye|for|mujhe|please|plz|jarvis)\b/g;

function getPhoneAction(text) {
  const low = text.toLowerCase();

  // Alarm: "set alarm for 7:30 am", "subah 6 baje alarm lagao"
  if (/\balarm\b/.test(low)) {
    const m = low.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|baje|bje)?/);
    if (!m)
      return {
        reply: tr(
          text,
          "What time should I set the alarm for? For example: alarm 7:30 am.",
          "Alarm kis time ka lagana hai? Jaise: alarm 7:30 am."
        ),
      };
    let h = parseInt(m[1], 10);
    const min = m[2] ? parseInt(m[2], 10) : 0;
    const pm = m[3] === "pm" || /shaam|raat|evening|night|dopahar|afternoon/.test(low);
    if (pm && h < 12) h += 12;
    if (m[3] === "am" && h === 12) h = 0;
    if (h > 23 || min > 59)
      return {
        reply: tr(text, "That time doesn't look right. Please try again.", "Ye time sahi nahi lag raha. Dobara batao."),
      };
    const hh = String(h).padStart(2, "0");
    const mm = String(min).padStart(2, "0");
    return {
      reply: tr(
        text,
        "Alarm for " + hh + ":" + mm + " is ready. Tap the button below.",
        "Alarm " + hh + ":" + mm + " ke liye ready hai. Neeche button dabao."
      ),
      label: "SET ALARM " + hh + ":" + mm,
      url:
        "intent:#Intent;action=android.intent.action.SET_ALARM;i.android.intent.extra.alarm.HOUR=" +
        h + ";i.android.intent.extra.alarm.MINUTES=" + min +
        ";S.android.intent.extra.alarm.MESSAGE=JARVIS;end",
    };
  }

  // YouTube
  if (/\b(youtube|yt)\b/.test(low)) {
    const q = low.replace(FILLER, " ").replace(/\s+/g, " ").trim();
    return {
      reply: q
        ? tr(text, "YouTube search for '" + q + "' is ready.", "YouTube par '" + q + "' search ready hai.")
        : tr(text, "YouTube is ready.", "YouTube ready hai."),
      label: q ? "OPEN YOUTUBE: " + q : "OPEN YOUTUBE",
      url: q
        ? "https://www.youtube.com/results?search_query=" + encodeURIComponent(q)
        : "https://www.youtube.com",
    };
  }

  // Google search
  if (/\bgoogle\b/.test(low) || /^(search|google)\b/.test(low)) {
    const q = low.replace(FILLER, " ").replace(/\s+/g, " ").trim();
    if (!q) return { reply: tr(text, "What would you like to search for?", "Kya search karna hai?") };
    return {
      reply: tr(text, "Google search for '" + q + "' is ready.", "Google par '" + q + "' search ready hai."),
      label: "SEARCH GOOGLE: " + q,
      url: "https://www.google.com/search?q=" + encodeURIComponent(q),
    };
  }

  return null;
}

// Adds a tappable button under a message
function addActionButton(bubble, label, url) {
  const a = document.createElement("a");
  a.href = url;
    if (url.indexOf("http") === 0) {
    a.target = "_blank";
    a.rel = "noopener";
  }
  a.textContent = label;
  a.style.cssText =
    "display:block;margin-top:10px;padding:10px 16px;border-radius:20px;" +
    "border:1px solid #6fe8ff;color:#6fe8ff;text-decoration:none;font-size:13px;" +
    "font-weight:700;letter-spacing:1px;text-align:center;word-break:break-word";
  bubble.appendChild(a);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

// Old offline replies, used only if the AI brain is unreachable
function getFallbackReply(text) {
  const msg = text.toLowerCase();

  if (/\b(hello|hi)\b/.test(msg)) return "Hello! I am JARVIS. How can I assist you?";
  if (msg.includes("your name")) return "I am JARVIS, your personal AI assistant.";
  if (msg.includes("who are you")) return "I am JARVIS, designed to assist you.";
  if (/\bhelp\b/.test(msg)) return "Certainly. Tell me what you need help with.";

  return "I could not reach my AI brain just now.";
}

// "reply in Hindi", "hinglish me jawab do", "auto language" ...
const LANG_NAMES = {
  english: "english",
  eng: "english",
  hindi: "hindi",
  hinglish: "hinglish",
  "अंग्रेज़ी": "english",
  "अंग्रेजी": "english",
  "हिंदी": "hindi",
  "हिन्दी": "hindi",
  "हिंग्लिश": "hinglish",
};

function detectLanguageCommand(text) {
  const t = text.toLowerCase();
  if (/auto language|language auto|jis language me/.test(t)) return "auto";
  const m =
    t.match(/\b(english|eng|hindi|hinglish)\s*(?:me|mein|mei|m)?\s*(?:hi\s+)?(?:reply|rply|jawab|answer|bolo|bolna|baat karo|baat kro|bat kro)/) ||
    t.match(/\b(?:reply|answer|talk|speak)(?: to me)?(?: only)? in (english|hindi|hinglish)/) ||
    text.match(/(अंग्रेज़ी|अंग्रेजी|हिंदी|हिन्दी|हिंग्लिश) में (?:ही )?(?:जवाब|बात करो|बोलो)/);
  return m ? LANG_NAMES[m[1]] || null : null;
}

// ---------- AI brain ----------
async function askBrain(text) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  try {
    const response = await fetch(BRAIN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: text,
        history: history,
        language: settings.replyLang === "auto" ? "" : settings.replyLang,
      }),
      signal: controller.signal,
    });

    let data = {};
    try {
      data = await response.json();
    } catch (e) {
      throw new Error("Brain sent an unreadable answer (status " + response.status + ")");
    }

    if (!response.ok || !data.reply) {
      throw new Error(data.error || "Brain error (status " + response.status + ")");
    }
    return data.reply;
  } finally {
    clearTimeout(timer);
  }
}

// ---------- Voice output (JARVIS speaks) ----------
let voices = [];

const NOT_MALE = /female|woman|zira|samantha|susan|hazel|heera|kalpana|neerja|swara|lekha|priya|veena|karen|moira|tessa|fiona|victoria/i;
const MALE = /\bmale\b|daniel|george|arthur|ryan|guy|david|mark|alex|oliver|rishi|prabhat|hemant|ravi|madhur|-x-(rjs|gbd|gbb|iom|iol|tpd|end|ene|hid|hie)/i;

function normLang(v) {
  return v.lang.replace("_", "-").toLowerCase();
}

function loadVoices() {
  if (!synth) return;
  voices = synth.getVoices().filter((v) => /^(en|hi)/i.test(v.lang));
  optVoice.innerHTML = "";

  const auto = document.createElement("option");
  auto.value = "";
  auto.textContent = "Automatic (male)";
  optVoice.appendChild(auto);

  voices.forEach((v) => {
    const o = document.createElement("option");
    o.value = v.voiceURI;
    o.textContent = v.name + " (" + v.lang + ")";
    optVoice.appendChild(o);
  });

  optVoice.value = voices.some((v) => v.voiceURI === settings.voice) ? settings.voice : "";
}

function pickMaleVoice(code) {
  const same = voices.filter((v) => normLang(v).startsWith(code));
  const males = same.filter((v) => {
    const label = v.name + " " + v.voiceURI;
    return !NOT_MALE.test(label) && MALE.test(label);
  });
  const british = males.filter((v) => normLang(v).startsWith("en-gb"));
  return (code === "en" && british[0]) || males[0] || null;
}

function pickVoice(lang) {
  const code = lang.slice(0, 2).toLowerCase();
  const chosen = voices.find((v) => v.voiceURI === settings.voice);
  if (chosen && normLang(chosen).startsWith(code)) return chosen;
  return (
    pickMaleVoice(code) ||
    voices.find((v) => normLang(v) === lang.toLowerCase()) ||
    voices.find((v) => normLang(v).startsWith(code)) ||
    null
  );
}

function cleanForSpeech(text) {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[*_#`>~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Long text is split into short pieces: phones often cut off long speech
function splitChunks(text) {
  const sentences = text.match(/[^.!?।\n]+[.!?।]*\s*/g) || [text];
  const chunks = [];
  let current = "";
  for (const s of sentences) {
    if ((current + s).length > 180 && current) {
      chunks.push(current.trim());
      current = s;
    } else {
      current += s;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

function stopSpeaking() {
  speakToken++;
  if (synth) synth.cancel();
  speaking = false;
  updateUI();
}

function speak(text, onDone, force) {
  if (!synth || (!settings.speak && !force)) {
    if (onDone) onDone();
    return;
  }

  stopSpeaking();
  const clean = cleanForSpeech(text);
  if (!clean) {
    if (onDone) onDone();
    return;
  }

  const lang = /[\u0900-\u097F]/.test(clean) ? "hi-IN" : "en-IN";
  const chunks = splitChunks(clean);
  const token = ++speakToken;
  let index = 0;

  speaking = true;
  updateUI();

  const next = () => {
    if (token !== speakToken) return;
    if (index >= chunks.length) {
      speaking = false;
      updateUI();
      if (onDone) onDone();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(chunks[index++]);
    utterance.lang = lang;
    utterance.rate = parseFloat(settings.speed) || 1;
    utterance.pitch = parseFloat(settings.pitch) || 1;
    const voice = pickVoice(lang);
    if (voice) utterance.voice = voice;
    utterance.onend = next;
    utterance.onerror = (event) => {
      if (token !== speakToken) return;
      speaking = false;
      updateUI();
      if (event.error && event.error !== "interrupted" && event.error !== "canceled") {
        showToast("Voice output problem: " + event.error);
      }
    };
    synth.speak(utterance);
  };

  next();
}

// ===== END OF PART 1 (now paste Part 2 right below this line) =====
// ---------- Voice input (you speak) ----------
const VOICE_ERRORS = {
  "not-allowed":
    "Microphone permission is blocked. Allow the microphone for this site in Chrome settings, then try again.",
  "service-not-allowed":
    "Microphone permission is blocked. Allow the microphone for this site in Chrome settings, then try again.",
  "no-speech": "I did not hear anything. Tap the mic and try again.",
  "audio-capture": "No microphone was found on this device.",
  network: "Voice recognition needs an internet connection.",
  "language-not-supported": "This language is not supported for voice input on your phone.",
};

function startListening() {
  if (!SpeechRecognitionAPI) {
    showToast("Voice input is not supported in this browser. Please use Chrome on Android.", 6000);
    return;
  }
  if (listening || waiting) return;

  stopSpeaking();

  let finalText = "";
  let interimText = "";
  let failed = false;
  recognitionCancelled = false;

  const rec = new SpeechRecognitionAPI();
  activeRecognition = rec;
  rec.lang = settings.lang;
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 1;

  rec.onstart = () => {
    listening = true;
    updateUI();
  };

  rec.onresult = (event) => {
    interimText = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (result.isFinal) finalText += result[0].transcript;
      else interimText += result[0].transcript;
    }
    messageInput.value = (finalText + interimText).trim();
  };

  rec.onerror = (event) => {
    failed = true;
    if (event.error === "aborted") return;
    showToast(VOICE_ERRORS[event.error] || "Voice input problem: " + event.error, 6000);
  };

  rec.onend = () => {
    listening = false;
    activeRecognition = null;
    updateUI();

    const text = (finalText || interimText).trim();
    if (recognitionCancelled || failed) {
      messageInput.value = "";
      return;
    }
    if (text) {
      handleUserText(text);
    } else {
      showToast("I did not hear anything. Tap the mic and try again.");
    }
  };

  try {
    rec.start();
  } catch (e) {
    activeRecognition = null;
    showToast("Could not start the microphone. Please try again.");
  }
}

function stopEverything() {
  if (activeRecognition) {
    recognitionCancelled = true;
    try {
      activeRecognition.abort();
    } catch (e) {
      // ignore
    }
  }
  stopSpeaking();
  finishReveal();
}

// ---------- Word-by-word text reveal ----------
let revealTimer = null;
let revealState = null; // { bubble, text } while a reveal is running

// Show the full text immediately and stop the reveal
function finishReveal() {
  if (revealTimer) {
    clearInterval(revealTimer);
    revealTimer = null;
  }
  if (revealState) {
    revealState.bubble.textContent = revealState.text;
    revealState = null;
    chatWindow.scrollTop = chatWindow.scrollHeight;
  }
}

// Types the text into the bubble one word at a time
function revealText(bubble, text) {
  finishReveal();
  const words = text.match(/\S+\s*/g) || [text];
  const rate = parseFloat(settings.speed) || 1;
  // If JARVIS is also speaking, go at about speaking pace. Otherwise go quicker.
  const willSpeak = !!synth && settings.speak;
  const delay = willSpeak ? Math.round(300 / rate) : 45;

  bubble.textContent = "";
  revealState = { bubble: bubble, text: text };
  let shown = 0;

  revealTimer = setInterval(() => {
    if (!revealState || revealState.bubble !== bubble) {
      clearInterval(revealTimer);
      revealTimer = null;
      return;
    }
    shown++;
    bubble.textContent = words.slice(0, shown).join("");
    chatWindow.scrollTop = chatWindow.scrollHeight;
    if (shown >= words.length) {
      clearInterval(revealTimer);
      revealTimer = null;
      revealState = null;
    }
  }, delay);
}

function whenRevealDone(callback) {
  if (!revealTimer) {
    callback();
    return;
  }
  setTimeout(() => whenRevealDone(callback), 100);
}

// Voice conversation mode: listen again after JARVIS finishes
function afterReply() {
  if (!settings.conversation || !SpeechRecognitionAPI) return;
  setTimeout(() => {
    if (!listening && !waiting && !speaking) startListening();
  }, 500);
}

// Speaks the reply (if speaking is on) while the text is being revealed
function speakReply(text) {
  const willSpeak = !!synth && settings.speak;
  if (willSpeak) {
    speak(text, () => {
      finishReveal();
      afterReply();
    });
  } else {
    whenRevealDone(afterReply);
  }
}

// ---------- Handling one message ----------
async function handleUserText(text) {
  if (!text || waiting) return;

  finishReveal();
  addMessage(text, "user");
  messageInput.value = "";

  // Did the user ask to change the reply language?
  const newLang = detectLanguageCommand(text);
  if (newLang) {
    settings.replyLang = newLang;
    optReplyLang.value = newLang;
    saveSettings();
  }

  // Phone actions first (alarm, YouTube, Google)
  const action = getPhoneAction(text);
  if (action) {
    const actionBubble = addMessage("", "assistant");
    revealText(actionBubble, action.reply);
    speakReply(action.reply);
    if (action.url) {
      // Add the button after the text has finished appearing
      whenRevealDone(() => addActionButton(actionBubble, action.label, action.url));
    }
    return;
  }

  // Exact local answers (identity, time, date)
  const local = getLocalReply(text);
  if (local) {
    const localBubble = addMessage("", "assistant");
    revealText(localBubble, local);
    speakReply(local);
    return;
  }

  waiting = true;
  updateUI();
  const bubble = addMessage("Thinking...", "assistant");

  try {
    const reply = await askBrain(text);
    history.push({ role: "user", content: text });
    history.push({ role: "assistant", content: reply });
    history = history.slice(-10);
    waiting = false;
    updateUI();
    revealText(bubble, reply);
    speakReply(reply);
  } catch (error) {
    const reason =
      error.name === "AbortError"
        ? "The brain took too long to answer."
        : error.message || "Unknown error";
    bubble.textContent = getFallbackReply(text) + " [Reason: " + reason + "]";
    showToast("Brain problem: " + reason);
    console.error("JARVIS brain error:", error);
    waiting = false;
    updateUI();
  } finally {
    chatWindow.scrollTop = chatWindow.scrollHeight;
  }
}

// ---------- Buttons and settings ----------
chatForm.addEventListener("submit", function (event) {
  event.preventDefault();
  const text = messageInput.value.trim();
  if (!text) return;
  stopEverything();
  handleUserText(text);
});

micBtn.addEventListener("click", function () {
  if (listening && activeRecognition) {
    // Tap again while listening = "I am done speaking"
    try {
      activeRecognition.stop();
    } catch (e) {
      // ignore
    }
    return;
  }
  startListening();
});

stopBtn.addEventListener("click", stopEverything);

document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    stopEverything();
    handleUserText(chip.dataset.q);
  });
});

optSpeak.addEventListener("change", () => {
  settings.speak = optSpeak.checked;
  if (!settings.speak) stopSpeaking();
  saveSettings();
});
optConversation.addEventListener("change", () => {
  settings.conversation = optConversation.checked;
  saveSettings();
});
optLang.addEventListener("change", () => {
  settings.lang = optLang.value;
  saveSettings();
});
optReplyLang.addEventListener("change", () => {
  settings.replyLang = optReplyLang.value;
  saveSettings();
});
optSpeed.addEventListener("change", () => {
  settings.speed = optSpeed.value;
  saveSettings();
});
optPitch.addEventListener("change", () => {
  settings.pitch = optPitch.value;
  saveSettings();
});
optVoice.addEventListener("change", () => {
  settings.voice = optVoice.value;
  saveSettings();
});
testVoiceBtn.addEventListener("click", () => {
  if (!synth) {
    showToast("This browser cannot speak. Please use Chrome on Android.", 6000);
    return;
  }
  speak("Hello! I am JARVIS. This is how I sound.", null, true);
});

// ---------- Start up ----------
loadSettings();
optSpeak.checked = settings.speak;
optConversation.checked = settings.conversation;
optLang.value = settings.lang;
optReplyLang.value = settings.replyLang;
optSpeed.value = settings.speed;
optPitch.value = settings.pitch;

if (synth) {
  loadVoices();
  synth.onvoiceschanged = loadVoices;
} else {
  optSpeak.disabled = true;
  testVoiceBtn.disabled = true;
}

// Remove any old service worker and its cache so the newest code always loads
if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => regs.forEach((r) => r.unregister()))
    .catch(() => {});
}
if (window.caches) {
  caches
    .keys()
    .then((keys) => keys.forEach((k) => caches.delete(k)))
    .catch(() => {});
}

tickClock();
setInterval(tickClock, 1000);

addMessage("Systems online. Hello! I am JARVIS. How may I assist you?", "assistant");
updateUI();