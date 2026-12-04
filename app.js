
const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const chatWindow = document.getElementById("chatWindow");
const toast = document.getElementById("toast");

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
}

function getReply(text) {
  const msg = text.toLowerCase();

  if (msg.includes("hello") || msg.includes("hi"))
    return "Hello! I am JARVIS. How can I assist you?";

  if (msg.includes("your name"))
    return "I am JARVIS, your personal AI assistant.";

  if (msg.includes("time"))
    return "The current time is " +
      new Date().toLocaleTimeString();

  if (msg.includes("date"))
    return "Today's date is " +
      new Date().toLocaleDateString();

  if (msg.includes("who are you"))
    return "I am JARVIS, designed to assist you.";

  if (msg.includes("help"))
    return "Certainly. Tell me what you need help with.";

  return "I received your message. My AI connection is not configured yet.";
}

chatForm.addEventListener("submit", function(event) {
  event.preventDefault();

  const text = messageInput.value.trim();
  if (!text) return;

  addMessage(text, "user");
  messageInput.value = "";

  setTimeout(() => {
    addMessage(getReply(text), "assistant");
  }, 500);
});

addMessage(
  "Systems online. Hello! I am JARVIS. How may I assist you?",
  "assistant"
);
