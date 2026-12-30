'use strict';

/*
 * J.A.R.V.I.S. frontend
 * Uses the existing Cloudflare Worker API and action names.
 */

const API_URL = 'https://jarvis-ai-brain.zaiduu1911.workers.dev';
const $ = id => document.getElementById(id);

const DEFAULT_PROFILE = {
  displayName: 'Md Zaid Ansari',
  language: 'en',
  personality: 'jarvis',
  responseStyle: 'balanced',
  theme: 'blue',
  voice: '',
  voiceRate: 1,
  voicePitch: 1,
  autoSpeak: false,
  studyMode: false
};

function readJSON(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

const store = {
  token: localStorage.getItem('jarvis_session_token_v2') || '',
  chats: readJSON('jarvis_chats_v2', []),
  active: localStorage.getItem('jarvis_active_chat_v2') || '',
  profile: { ...DEFAULT_PROFILE },
  tasks: [],
  memories: [],
  reminders: readJSON('jarvis_reminders_v1', []),
  attachment: null,
  listening: false,
  sending: false,
  recognition: null,
  reminderTimers: new Map()
};

function persist() {
  store.chats = store.chats.slice(0, 40);
  localStorage.setItem('jarvis_chats_v2', JSON.stringify(store.chats));
  localStorage.setItem('jarvis_active_chat_v2', store.active);
}

function toast(message) {
  const el = $('toast');
  if (!el) return;

  el.textContent = message;
  el.classList.add('show');

  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 2800);
}

async function api(action, data = {}) {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action,
      token: store.token,
      ...data
    })
  });

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error('The server returned an unreadable response.');
  }

  if (!response.ok || result.error) {
    throw new Error(
      result.error || `Request failed (${response.status}).`
    );
  }

  return result;
}

function makeId() {
  return crypto.randomUUID
    ? crypto.randomUUID()
    : `chat-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function newChat() {
  const chat = {
    id: makeId(),
    title: 'New conversation',
    messages: [],
    starred: false,
    updated: Date.now()
  };

  store.chats.unshift(chat);
  store.active = chat.id;

  persist();
  renderHistory();
  renderChat();

  $('messageInput')?.focus();
}

function activeChat() {
  let chat = store.chats.find(item => item.id === store.active);

  if (!chat) {
    chat = {
      id: makeId(),
      title: 'New conversation',
      messages: [],
      starred: false,
      updated: Date.now()
    };

    store.chats.unshift(chat);
    store.active = chat.id;
    persist();
  }

  return chat;
}

function renderHistory() {
  const box = $('historyList');
  box.replaceChildren();

  store.chats.slice(0, 30).forEach(chat => {
    const button = document.createElement('button');

    button.className = 'history-item';
    button.textContent =
      `${chat.starred ? '★ ' : ''}${chat.title || 'Conversation'}`;

    button.onclick = () => {
      store.active = chat.id;
      persist();
      renderChat();
      closeSidebar();
    };

    box.append(button);
  });
}

/* Preserve the welcome node when switching conversations. */
function renderChat() {
  const chat = activeChat();
  const messages = $('messages');
  const welcome = $('welcome');

  messages.replaceChildren();

  $('chatTitle').textContent = chat.title || 'Conversation';

  if (!chat.messages.length) {
    if (welcome) {
      welcome.hidden = false;
      messages.append(welcome);
    } else {
      const freshWelcome = document.createElement('div');

      freshWelcome.className = 'welcome';
      freshWelcome.id = 'welcome';

      freshWelcome.innerHTML =
        '<div class="welcome-icon">✦</div>' +
        '<h3>Good to have you here.</h3>' +
        '<p>Ask a question, plan your day, or explore an idea.</p>';

      messages.append(freshWelcome);
    }

    return;
  }

  chat.messages.forEach(message => {
    addMessageNode(message, false);
  });

  messages.scrollTop = messages.scrollHeight;
}

function addMessageNode(message, scroll = true) {
  const row = document.createElement('div');
  row.className = `message ${message.role}`;

  const label = document.createElement('div');
  label.className = 'message-label';
  label.textContent =
    message.role === 'user' ? 'YOU' : 'J.A.R.V.I.S.';

  const body = document.createElement('div');
  body.textContent = message.content || '';

  row.append(label, body);

  if (message.role === 'assistant') {
    const actions = document.createElement('div');
    actions.className = 'message-actions';

    const copy = document.createElement('button');
    copy.textContent = 'COPY';

    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(
          message.content || body.textContent
        );

        toast('Copied');
      } catch {
        toast('Clipboard access unavailable');
      }
    };

    const speak = document.createElement('button');
    speak.textContent = 'READ ALOUD';
    speak.onclick = () => {
      speakText(message.content || body.textContent);
    };

    actions.append(copy, speak);
    row.append(actions);
  }

  $('messages').append(row);

  if (scroll) {
    $('messages').scrollTop = $('messages').scrollHeight;
  }

  return body;
}

async function send() {
  if (store.sending) return;

  const input = $('messageInput');
  const text = input.value.trim();

  if (!text && !store.attachment) return;

  store.sending = true;
  $('sendBtn').disabled = true;

  const chat = activeChat();

  let message = text;

  if (store.attachment) {
    message +=
      `${message ? '\n\n' : ''}Attached file: ` +
      `${store.attachment.name}\n${store.attachment.content}`;
  }

  input.value = '';
  input.style.height = 'auto';

  const userMessage = {
    role: 'user',
    content: message
  };

  chat.messages.push(userMessage);

  if (chat.messages.length === 1) {
    chat.title = (
      text || `File: ${store.attachment?.name || 'analysis'}`
    ).slice(0, 42);
  }

  chat.updated = Date.now();

  $('welcome')?.remove();

  addMessageNode(userMessage);

  store.attachment = null;
  $('attachmentName').hidden = true;
  $('attachmentName').textContent = '';

  persist();
  renderHistory();

  $('thinking').hidden = false;
  $('core').classList.add('speaking');

  try {
    const history = chat.messages.slice(-15, -1);

    const result = await api('chat', {
      message,
      history,
      studyMode: store.profile.studyMode
    });

    $('thinking').hidden = true;

    const reply = String(
      result.reply || 'I could not generate a response.'
    );

    const body = addMessageNode({
      role: 'assistant',
      content: ''
    });

    let visible = '';

    for (let i = 0; i < reply.length; i += 3) {
      visible += reply.slice(i, i + 3);
      body.textContent = visible;

      $('messages').scrollTop =
        $('messages').scrollHeight;

      await new Promise(resolve => setTimeout(resolve, 7));
    }

    chat.messages.push({
      role: 'assistant',
      content: reply
    });

    chat.updated = Date.now();

    persist();

    if (store.profile.autoSpeak) {
      speakText(reply);
    }

  } catch (error) {
    $('thinking').hidden = true;

    const failure = `I ran into a problem: ${error.message}`;

    addMessageNode({
      role: 'assistant',
      content: failure
    });

    chat.messages.push({
      role: 'assistant',
      content: failure
    });

    persist();

  } finally {
    store.sending = false;
    $('sendBtn').disabled = false;
    $('core').classList.remove('speaking');
    input.focus();
  }
}

function openView(view) {
  $('hero').hidden = true;
  $('chatPanel').hidden = true;
  $('toolGrid').hidden = true;
  $('workspaceView').hidden = false;

  const titles = {
    tasks: 'Tasks & daily planner',
    memory: 'Memory vault',
    reminders: 'Reminders',
    settings: 'Preferences'
  };

  $('viewTitle').textContent = titles[view] || view;

  $('viewEyebrow').textContent =
    `J.A.R.V.I.S. / ${view.toUpperCase()}`;

  if (view === 'tasks') renderTasks();
  if (view === 'memory') renderMemories();
  if (view === 'reminders') renderReminders();
  if (view === 'settings') renderSettings();

  document.querySelectorAll('.side-link[data-view]').forEach(button => {
    button.classList.toggle(
      'active',
      button.dataset.view === view
    );
  });

  closeSidebar();
}

function backChat() {
  $('hero').hidden = false;
  $('chatPanel').hidden = false;
  $('toolGrid').hidden = false;
  $('workspaceView').hidden = true;

  document.querySelectorAll('.side-link[data-view]').forEach(button => {
    button.classList.toggle(
      'active',
      button.dataset.view === 'chat'
    );
  });
}