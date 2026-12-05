// ===== JARVIS app.js (Stage 2: connected to the AI brain) =====

// If your Worker address is different, change ONLY this line:
const BRAIN_URL = "https://jarvis-ai-brain.zaiduu1911.workers.dev";

const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const chatWindow = document.getElementById("chatWindow");
const toast = document.getElementById("toast");

// Short memory of this conversation (cleared when you close the app)
let history = [];
let waiting = false;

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

// Exact answers that the AI cannot know (your phone's real time and date)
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

function showToast(text) {
  if (!toast) return;
  toast.textContent = text;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 4000);
}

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

chatForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const text = messageInput.value.trim();
  if (!text || waiting) return;

  addMessage(text, "user");
  messageInput.value = "";

  // Exact local answers first (time and date)
  const local = getLocalReply(text);
  if (local) {
    setTimeout(() => addMessage(local, "assistant"), 300);
    return;
  }

  waiting = true;
  const bubble = addMessage("Thinking...", "assistant");

  try {
    const reply = await askBrain(text);
    bubble.textContent = reply;
    history.push({ role: "user", content: text });
    history.push({ role: "assistant", content: reply });
    history = history.slice(-10);
  } catch (error) {
    const reason =
      error.name === "AbortError"
        ? "The brain took too long to answer."
        : error.message || "Unknown error";
    bubble.textContent = getFallbackReply(text) + " [Reason: " + reason + "]";
    showToast("Brain problem: " + reason);
    console.error("JARVIS brain error:", error);
  } finally {
    waiting = false;
    chatWindow.scrollTop = chatWindow.scrollHeight;
  }
});

addMessage(
  "Systems online. Hello! I am JARVIS. How may I assist you?",
  "assistant"
);
