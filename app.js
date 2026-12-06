// ===== JARVIS app.js (voice + reveal + language + male voice + phone actions) =====

// If your Worker address is different, change ONLY this line:
const BRAIN_URL = "https://jarvis-ai-brain.zaiduu1911.workers.dev";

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
  a.target = "_blank";
  a.rel = "noopener";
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

// "reply