'use strict';

const API_URL = 'https://jarvis-ai-brain.zaiduu1911.workers.dev';
const $ = id => document.getElementById(id);

const DEFAULT_PROFILE = {
  displayName: '',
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

const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
};

const store = {
  token: localStorage.getItem('jarvis_session_token_v2') || '',
  chats: read('jarvis_chats_v2', []),
  active: localStorage.getItem('jarvis_active_chat_v2') || '',
  profile: { ...DEFAULT_PROFILE },
  tasks: [],
  memories: [],
  reminders: read('jarvis_reminders_v1', []),
  prompts: read('jarvis_saved_prompts_v1', []),
  folders: read('jarvis_folders_v1', []),
  folder: 'all',
  attachment: null,
  sending: false,
  recognition: null
};

function persist() {
  store.chats = store.chats.slice(0, 60);
  localStorage.setItem('jarvis_chats_v2', JSON.stringify(store.chats));
  localStorage.setItem('jarvis_active_chat_v2', store.active);
  localStorage.setItem('jarvis_saved_prompts_v1', JSON.stringify(store.prompts));
  localStorage.setItem('jarvis_folders_v1', JSON.stringify(store.folders));
  localStorage.setItem('jarvis_reminders_v1', JSON.stringify(store.reminders));
}

function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 2600);
}

async function api(action, data = {}) {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, token: store.token, ...data })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.error) throw new Error(result.error || `Server error ${response.status}`);
  return result;
}

function id() {
  return crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random()}`;
}

function activeChat() {
  let chat = store.chats.find(c => c.id === store.active);
  if (!chat) {
    chat = { id: id(), title: 'New conversation', messages: [], starred: false, folder: 'all', updated: Date.now() };
    store.chats.unshift(chat);
    store.active = chat.id;
    persist();
  }
  return chat;
}

function newChat() {
  const chat = { id: id(), title: 'New conversation', messages: [], starred: false, folder: store.folder === 'all' ? 'all' : store.folder, updated: Date.now() };
  store.chats.unshift(chat);
  store.active = chat.id;
  persist();
  renderHistory();
  renderChat();
  backChat();
  $('messageInput').focus();
}

function renderHistory(filter = '') {
  const box = $('historyList');
  box.replaceChildren();
  const q = filter.toLowerCase();
  store.chats.filter(c => {
    const inFolder = store.folder === 'all' || c.folder === store.folder;
    return inFolder && (c.title || '').toLowerCase().includes(q);
  }).slice(0, 50).forEach(chat => {
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.gap = '5px';
    const btn = document.createElement('button');
    btn.className = 'history-item';
    btn.textContent = `${chat.starred ? '★ ' : ''}${chat.title || 'Conversation'}`;
    btn.onclick = () => {
      store.active = chat.id;
      persist();
      renderChat();
      closeSidebar();
      backChat();
    };
    const star = document.createElement('button');
    star.className = 'icon-btn';
    star.textContent = chat.starred ? '★' : '☆';
    star.onclick = () => {
      chat.starred = !chat.starred;
      persist();
      renderHistory($('chatSearch').value);
    };
    row.append(btn, star);
    box.append(row);
  });
}

function renderChat() {
  const chat = activeChat();
  $('chatTitle').textContent = chat.title || 'Conversation';
  const box = $('messages');
  box.replaceChildren();
  if (!chat.messages.length) {
    const welcome = document.createElement('div');
    welcome.className = 'welcome';
    welcome.innerHTML = '<div class="welcome-symbol">✦</div><h3>Good to have you here.</h3><p>Ask a question, plan your day, or explore an idea.</p>';
    box.append(welcome);
  } else {
    chat.messages.forEach(m => addMessageNode(m, false));
  }
  box.scrollTop = box.scrollHeight;
}

function addMessageNode(message, scroll = true) {
  const row = document.createElement('div');
  row.className = `message ${message.role}`;
  const label = document.createElement('div');
  label.className = 'message-label';
  label.textContent = message.role === 'user' ? 'YOU' : 'J.A.R.V.I.S.';
  const body = document.createElement('div');
  body.textContent = message.content || '';
  row.append(label, body);

  if (message.role === 'assistant') {
    const actions = document.createElement('div');
    actions.className = 'message-actions';
    const copy = document.createElement('button');
    copy.textContent = 'COPY';
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(message.content || body.textContent); toast('Copied'); }
      catch { toast('Clipboard unavailable'); }
    };
    const speak = document.createElement('button');
    speak.textContent = 'READ ALOUD';
    speak.onclick = () => speakText(message.content || body.textContent);
    actions.append(copy, speak);
    row.append(actions);
  }

  $('messages').append(row);
  if (scroll) $('messages').scrollTop = $('messages').scrollHeight;
  return body;
}

const MODE_PROMPTS = {
  general: '',
  research: 'Act as a careful research assistant. Explain the topic in depth, structure findings clearly, distinguish verified facts from uncertainty, and cite sources only when actually available.\\n\\n',
  coding: 'Act as an expert programming assistant. Explain the approach, provide complete working code when requested, identify assumptions, and help debug carefully.\\n\\n',
  study: 'Act as a patient school tutor. Explain concepts step by step in simple language, show calculations clearly, and use exam-appropriate answers.\\n\\n',
  writing: 'Act as a professional writing assistant. Produce clear, polished writing suited to the requested audience and purpose.\\n\\n',
  summary: 'Summarise the supplied material accurately. Preserve key points and do not invent missing information.\\n\\n',
  translation: 'Translate the supplied text faithfully. Preserve its meaning and tone. Do not add explanations unless asked.\\n\\n'
};

async function send() {
  if (store.sending) return;
  const input = $('messageInput');
  const typed = input.value.trim();
  if (!typed && !store.attachment) return;

  store.sending = true;
  $('sendBtn').disabled = true;
  $('thinking').hidden = false;
  $('core').classList.add('speaking');

  const chat = activeChat();
  const attachment = store.attachment;
  let message = typed;
  if (attachment) message += `${message ? '\\n\\n' : ''}Attached file: ${attachment.name}\\n${attachment.content}`;

  const mode = $('modeSelect').value;
  const fullMessage = (MODE_PROMPTS[mode] || '') + message;

  input.value = '';
  input.style.height = 'auto';
  store.attachment = null;
  $('attachmentName').hidden = true;
  $('attachmentName').textContent = '';

  const userMessage = { role: 'user', content: message };
  chat.messages.push(userMessage);
  if (chat.messages.length === 1) chat.title = typed.slice(0, 42) || 'File conversation';
  chat.updated = Date.now();

  addMessageNode(userMessage);
  persist();
  renderHistory();

  try {
    const history = chat.messages.slice(-15, -1);
    const result = await api('chat', {
      message: fullMessage,
      history,
      studyMode: mode === 'study' || store.profile.studyMode
    });

    $('thinking').hidden = true;
    const reply = String(result.reply || 'I could not generate a response.');
    const body = addMessageNode({ role: 'assistant', content: '' });
    let shown = '';

    for (let i = 0; i < reply.length; i += 3) {
      shown += reply.slice(i, i + 3);
      body.textContent = shown;
      $('messages').scrollTop = $('messages').scrollHeight;
      await new Promise(resolve => setTimeout(resolve, 8));
    }

    chat.messages.push({ role: 'assistant', content: reply });
    chat.updated = Date.now();
    persist();

    if (store.profile.autoSpeak) speakText(reply);
  } catch (error) {
    $('thinking').hidden = true;
    const failure = `I ran into a problem: ${error.message}`;
    addMessageNode({ role: 'assistant', content: failure });
    chat.messages.push({ role: 'assistant', content: failure });
    persist();
  } finally {
    store.sending = false;
    $('sendBtn').disabled = false;
    $('thinking').hidden = true;
    $('core').classList.remove('speaking');
    input.focus();
  }
}

function openView(view) {
  $('hero').hidden = true;
  $('chatPanel').hidden = true;
  $('toolGrid').hidden = true;
  $('workspaceView').hidden = false;
  const titles = { tasks: 'Tasks & planner', memory: 'Memory vault', reminders: 'Reminders', settings: 'Workspace settings' };
  $('viewTitle').textContent = titles[view] || view;
  $('viewEyebrow').textContent = `J.A.R.V.I.S. / ${view.toUpperCase()}`;
  if (view === 'tasks') renderTasks();
  if (view === 'memory') renderMemories();
  if (view === 'reminders') renderReminders();
  if (view === 'settings') renderSettings();
  closeSidebar();
}

function backChat() {
  $('hero').hidden = false;
  $('chatPanel').hidden = false;
  $('toolGrid').hidden = false;
  $('workspaceView').hidden = true;
}

function closeSidebar() { $('sidebar').classList.remove('open'); }

async function renderTasks() {
  const box = $('viewContent');
  box.innerHTML = '<input id="taskTitle" placeholder="Add a task..."><button id="addTaskBtn">Add task</button><div id="taskList"></div>';
  try {
    const data = await api('task_list');
    store.tasks = data.tasks || data.items || [];
  } catch (e) { toast(e.message); }
  const list = $('taskList');
  store.tasks.forEach(task => {
    const item = document.createElement('div');
    item.className = 'item';
    const title = document.createElement('span');
    title.textContent = task.title || task.text || 'Task';
    const done = document.createElement('button');
    done.textContent = task.done ? 'Completed' : 'Mark done';
    done.onclick = async () => {
      try { await api('task_toggle', { id: task.id, done: !task.done }); renderTasks(); }
      catch (e) { toast(e.message); }
    };
    item.append(title, done);
    list.append(item);
  });
  $('addTaskBtn').onclick = async () => {
    const title = $('taskTitle').value.trim();
    if (!title) return;
    try { await api('task_add', { title }); renderTasks(); }
    catch (e) { toast(e.message); }
  };
}

async function renderMemories() {
  const box = $('viewContent');
  box.innerHTML = '<textarea id="memoryText" placeholder="Save something useful..."></textarea><button id="saveMemoryBtn">Save memory</button><button id="clearMemoryBtn">Clear memories</button><div id="memoryList"></div>';
  try {
    const data = await api('memory_list');
    store.memories = data.memories || data.items || [];
  } catch (e) { toast(e.message); }
  const list = $('memoryList');
  store.memories.forEach(memory => {
    const item = document.createElement('div');
    item.className = 'item';
    item.textContent = memory.text || memory.content || '';
    list.append(item);
  });
  $('saveMemoryBtn').onclick = async () => {
    const text = $('memoryText').value.trim();
    if (!text) return;
    try { await api('memory_save', { text }); renderMemories(); }
    catch (e) { toast(e.message); }
  };
  $('clearMemoryBtn').onclick = async () => {
    if (!confirm('Clear all saved memories?')) return;
    try { await api('memory_clear'); renderMemories(); }
    catch (e) { toast(e.message); }
  };
}

function renderReminders() {
  const box = $('viewContent');
  box.innerHTML = '<input id="reminderText" placeholder="Reminder"><input id="reminderAt" type="datetime-local"><button id="addReminderBtn">Add reminder</button><div id="reminderList"></div>';
  const list = $('reminderList');
  store.reminders.forEach((r, index) => {
    const item = document.createElement('div');
    item.className = 'item';
    item.textContent = `${r.text} — ${new Date(r.at).toLocaleString()}`;
    const del = document.createElement('button');
    del.textContent = 'Delete';
    del.onclick = () => { store.reminders.splice(index, 1); persist(); renderReminders(); };
    item.append(del);
    list.append(item);
  });
  $('addReminderBtn').onclick = () => {
    const text = $('reminderText').value.trim();
    const at = new Date($('reminderAt').value).getTime();
    if (!text || !at || at <= Date.now()) return toast('Enter a future date and time.');
    store.reminders.push({ text, at });
    persist();
    scheduleReminders();
    renderReminders();
  };
}

function scheduleReminders() {
  store.reminders.forEach(r => {
    const delay = r.at - Date.now();
    if (delay > 0 && delay < 2147483647 && !r.scheduled) {
      r.scheduled = true;
      setTimeout(() => {
        if ('Notification' in window && Notification.permission === 'granted') new Notification('J.A.R.V.I.S. reminder', { body: r.text });
        else toast(`Reminder: ${r.text}`);
        r.scheduled = false;
        persist();
      }, delay);
    }
  });
}

function renderSettings() {
  const p = store.profile;
  $('viewContent').innerHTML = `
    <label>Display name</label><input id="settingName" value="${escapeAttr(p.displayName || '')}">
    <label>Language</label><select id="settingLanguage"><option value="en">English</option><option value="hi">Hindi</option><option value="hinglish">Hinglish</option></select>
    <label>Personality</label><select id="settingPersonality"><option value="jarvis">J.A.R.V.I.S.</option><option value="professional">Professional</option><option value="friendly">Friendly</option><option value="teacher">Teacher</option><option value="concise">Concise</option><option value="creative">Creative</option></select>
    <label>Response style</label><select id="settingStyle"><option value="balanced">Balanced</option><option value="detailed">Detailed</option><option value="brief">Brief</option></select>
    <label><input type="checkbox" id="settingSpeak"> Automatically read replies aloud</label>
    <label><input type="checkbox" id="settingStudy"> Study mode</label>
    <button id="saveSettingsBtn">Save settings</button>`;
  $('settingLanguage').value = p.language || 'en';
  $('settingPersonality').value = p.personality || 'jarvis';
  $('settingStyle').value = p.responseStyle || 'balanced';
  $('settingSpeak').checked = !!p.autoSpeak;
  $('settingStudy').checked = !!p.studyMode;
  $('saveSettingsBtn').onclick = async () => {
    const profile = {
      ...p,
      displayName: $('settingName').value.trim(),
      language: $('settingLanguage').value,
      personality: $('settingPersonality').value,
      responseStyle: $('settingStyle').value,
      autoSpeak: $('settingSpeak').checked,
      studyMode: $('settingStudy').checked
    };
    try {
      await api('profile_save', { profile });
      store.profile = profile;
      toast('Settings saved');
    } catch (e) { toast(e.message); }
  };
}

function escapeAttr(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
}

function speakText(text) {
  if (!('speechSynthesis' in window)) return toast('Speech output is unavailable.');
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = Number(store.profile.voiceRate) || 1;
  utterance.pitch = Number(store.profile.voicePitch) || 1;
  const voices = speechSynthesis.getVoices();
  if (store.profile.voice) utterance.voice = voices.find(v => v.name === store.profile.voice) || null;
  utterance.onstart = () => $('stopSpeakBtn').hidden = false;
  utterance.onend = () => $('stopSpeakBtn').hidden = true;
  speechSynthesis.speak(utterance);
}

function setupMic() {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return toast('Voice input is not supported by this browser.');
  if (!store.recognition) {
    store.recognition = new Recognition();
    store.recognition.interimResults = false;
    store.recognition.onresult = e => {
      $('messageInput').value += e.results[0][0].transcript;
    };
    store.recognition.onerror = () => toast('Microphone input failed.');
    store.recognition.onend = () => $('micBtn').classList.remove('listening');
  }
  store.recognition.lang = store.profile.language === 'hi' ? 'hi-IN' : 'en-IN';
  try {
    store.recognition.start();
    $('micBtn').classList.add('listening');
  } catch { toast('Microphone is already active.'); }
}

function setupFiles() {
  $('attachBtn').onclick = () => $('fileInput').click();
  $('fileInput').onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 500000) return toast('File is too large. Maximum 500 KB.');
    try {
      store.attachment = { name: file.name, content: await file.text() };
      $('attachmentName').textContent = `Attached: ${file.name}`;
      $('attachmentName').hidden = false;
    } catch { toast('Could not read this file.'); }
    e.target.value = '';
  };
}

function saveCurrentPrompt() {
  const text = $('messageInput').value.trim();
  if (!text) return toast('Type a prompt first.');
  store.prompts.unshift(text);
  persist();
  renderPrompts();
  toast('Prompt saved');
}

function renderPrompts() {
  const box = $('savedPrompts');
  box.replaceChildren();
  store.prompts.forEach((prompt, index) => {
    const b = document.createElement('button');
    b.className = 'history-item';
    b.textContent = prompt.slice(0, 60);
    b.onclick = () => {
      $('messageInput').value = prompt;
      closeSidebar();
    };
    const del = document.createElement('button');
    del.textContent = '×';
    del.onclick = () => { store.prompts.splice(index, 1); persist(); renderPrompts(); };
    box.append(b, del);
  });
}

function renderFolders() {
  const box = $('folderList');
  box.replaceChildren();
  store.folders.forEach(folder => {
    const b = document.createElement('button');
    b.className = 'history-item';
    b.textContent = folder;
    b.onclick = () => { store.folder = folder; renderHistory($('chatSearch').value); closeSidebar(); };
    box.append(b);
  });
}

function createFolder() {
  const name = prompt('Folder name');
  if (!name || !name.trim()) return;
  store.folders.push(name.trim());
  persist();
  renderFolders();
}

function exportChats() {
  const blob = new Blob([JSON.stringify(store.chats, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'jarvis-conversations.json';
  a.click();
  URL.revokeObjectURL(url);
}

function toggleTheme() {
  document.body.classList.toggle('dark');
  localStorage.setItem('jarvis_theme', document.body.classList.contains('dark') ? 'dark' : 'light');
}

async function init() {
  document.body.classList.toggle('dark', localStorage.getItem('jarvis_theme') === 'dark');

  try {
    const session = await api('session');
    if (session.token) {
      store.token = session.token;
      localStorage.setItem('jarvis_session_token_v2', store.token);
    }
    const profile = await api('profile_get');
    store.profile = { ...DEFAULT_PROFILE, ...(profile.profile || profile) };
    $('statusText').textContent = 'READY';
    $('statusDot').style.background = '#4a9c67';
  } catch (e) {
    $('statusText').textContent = 'OFFLINE';
    $('statusDot').style.background = '#bd5962';
    toast(`Connection: ${e.message}`);
  }

  if (!store.chats.length) newChat();
  else renderChat();

  renderHistory();
  renderPrompts();
  renderFolders();
  scheduleReminders();
  setupFiles();

  $('menuBtn').onclick = () => $('sidebar').classList.add('open');
  $('closeMenuBtn').onclick = closeSidebar;
  $('newChatBtn').onclick = newChat;
  $('sidebarNewChat').onclick = () => { newChat(); closeSidebar(); };
  $('sendBtn').onclick = send;
  $('micBtn').onclick = setupMic;
  $('stopSpeakBtn').onclick = () => { speechSynthesis.cancel(); $('stopSpeakBtn').hidden = true; };
  $('savePromptBtn').onclick = saveCurrentPrompt;
  $('exportBtn').onclick = exportChats;
  $('newFolderBtn').onclick = createFolder;
  $('themeToggle').onclick = toggleTheme;
  $('searchToggle').onclick = () => { $('sidebar').classList.add('open'); $('chatSearch').focus(); };
  $('chatSearch').oninput = e => renderHistory(e.target.value);
  $('allChatsBtn').onclick = () => { store.folder = 'all'; renderHistory(); };
  $('historyToggle').onclick = () => $('sidebar').classList.add('open');
  $('backToChat').onclick = backChat;

  $('clearChatsBtn').onclick = () => {
    if (!confirm('Clear all conversations from this browser?')) return;
    store.chats = [];
    store.active = '';
    persist();
    newChat();
    renderHistory();
  };

  document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => openView(b.dataset.view));
  document.querySelectorAll('[data-prompt]').forEach(b => b.onclick = () => {
    $('messageInput').value = b.dataset.prompt;
    $('messageInput').focus();
  });
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
    $('modeSelect').value = b.dataset.mode;
    $('messageInput').focus();
  });

  $('messageInput').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  });

  $('messageInput').addEventListener('input', e => {
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
  });

  $('localClock').textContent = '';
  setInterval(() => {
    const el = $('localClock');
    if (el) el.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }, 1000);
}

document.addEventListener('DOMContentLoaded', init);