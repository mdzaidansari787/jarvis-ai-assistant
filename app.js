// ===== JARVIS app.js (Stage 3: voice) =====

// If your Worker address is different, change ONLY this line:
const BRAIN_URL = "https://jarvis-ai-brain.zaiduu1911.workers.dev";

// ---------- Page elements ----------
const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const chatWindow = document.getElementById("chatWindow");
const toast = document.getElementById("toast");
const micBtn = document.getElementById("micBtn");
const stopBtn = document.getElementById("stopBtn");
const voiceStatus = document.getElementById("voiceStatus");
const wave = document.getElementById("wave");
const coreWrap = document.getElementById("coreWrap");
const voiceSettings = document.getElementById("voiceSettings");
const optSpeak = document.getElementById("optSpeak");
const optConversation = document.getElementById("optConversation");
const optLang = document.getElementById("optLang");
const optSpeed = document.getElementById("optSpeed");
const optVoice = document.getElementById("optVoice");
const testVoiceBtn = document.getElementById("testVoiceBtn");

// ---------- Settings (saved on this phone only) ----------
const SETTINGS_KEY = "jarvis-settings-v1";
const settings = {
  speak: true,
  conversation: false,
  lang: "en-IN",
  speed: "1",
  voice: "",
};

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (typeof saved.speak === "boolean") settings.speak = saved.speak;
    if (typeof saved.conversation === "boolean") settings.conversation = saved.conversation;
    if (saved.lang === "en-IN" || saved.lang === "hi-IN") settings.lang = saved.lang;
    if (["0.8", "1", "1.2", "1.5"].includes(saved.speed)) settings.speed = saved.speed;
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
  bubble.style.whiteSpace = "pre-wrap";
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
  coreWrap.classList.toggle("listening", listening);
  coreWrap.classList.toggle("speaking", speaking);
  micBtn.classList.toggle("active", listening);
  stopBtn.hidden = !(listening || speaking);
  wave.classList.toggle("on", listening || speaking);
}

// ---------- Local answers (your phone's real time and date) ----------
function getLocalReply(text) {
  const msg = text.toLowerCase();
  const shortMessage = msg.split(/\s+/).length <= 6;

  if (shortMessage && /\btime\b/.test(msg))
    return "The current time is " + new Date().toLocaleTimeString();

  if (shortMessage && /\bdate\b/.test(msg))
    return "Today's date is " + new Date().toLocaleDateString();

  return null;
}

// Old offline replies, used only if the AI brain is unreachable
function getFallbackReply(text) {
  const msg = text.toLowerCase();

  if (/\b(hello|hi)\b/.test(msg))
    return "Hello! I am JARVIS. How can I assist you?";
  if (msg.includes("your name"))
    return "I am JARVIS, your personal AI assistant.";
  if (msg.includes("who are you"))
    return "I am JARVIS, designed to assist you.";
  if (/\bhelp\b/.test(msg))
    return "Certainly. Tell me what you need help with.";

  return "I could not reach my AI brain just now.";
}

// ---------- AI brain ----------
async function askBrain(text) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  try {
    const response = await fetch(BRAIN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, history: history }),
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

function normLang(v) {
  return v.lang.replace("_", "-").toLowerCase();
}

function loadVoices() {
  if (!synth) return;
  voices = synth.getVoices().filter((v) => /^(en|hi)/i.test(v.lang));
  optVoice.innerHTML = "";

  const auto = document.createElement("option");
  auto.value = "";
  auto.textContent = "Automatic";
  optVoice.appendChild(auto);

  voices.forEach((v) => {
    const o = document.createElement("option");
    o.value = v.voiceURI;
    o.textContent = v.name + " (" + v.lang + ")";
    optVoice.appendChild(o);
  });

  optVoice.value = voices.some((v) => v.voiceURI === settings.voice) ? settings.voice : "";
}

function pickVoice(lang) {
  const prefix = lang.slice(0, 2).toLowerCase();
  const chosen = voices.find((v) => v.voiceURI === settings.voice);
  if (chosen && normLang(chosen).startsWith(prefix)) return chosen;
  return (
    voices.find((v) => normLang(v) === lang.toLowerCase()) ||
    voices.find((v) => normLang(v).startsWith(prefix)) ||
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
function afterReply() {
  // Voice conversation mode: listen again after JARVIS finishes speaking
  if (!settings.conversation || !SpeechRecognitionAPI) return;
  setTimeout(() => {
    if (!listening && !waiting && !speaking) startListening();
  }, 500);
}

async function handleUserText(text) {
  if (!text || waiting) return;

  finishReveal();
  addMessage(text, "user");
  messageInput.value = "";

  // Exact local answers first (time and date)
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
optSpeed.addEventListener("change", () => {
  settings.speed = optSpeed.value;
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

document.querySelectorAll(".tool-card").forEach((button) => {
  button.addEventListener("click", () => {
    const name = button.dataset.tool;
    if (name === "Settings") {
      voiceSettings.open = true;
      voiceSettings.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    showToast(name + " is coming soon.");
  });
});

// ---------- Start up ----------
loadSettings();
optSpeak.checked = settings.speak;
optConversation.checked = settings.conversation;
optLang.value = settings.lang;
optSpeed.value = settings.speed;

if (synth) {
  loadVoices();
  synth.onvoiceschanged = loadVoices;
} else {
  optSpeak.disabled = true;
  testVoiceBtn.disabled = true;
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

addMessage("Systems online. Hello! I am JARVIS. How may I assist you?", "assistant");
updateUI();
