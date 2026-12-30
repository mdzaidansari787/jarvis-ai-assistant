const form=document.getElementById('chatForm');
const input=document.getElementById('messageInput');
const chat=document.getElementById('chatWindow');
const toast=document.getElementById('toast');
let toastTimer;
function showToast(message){
  toast.textContent=message;toast.classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),2400);
}
function addMessage(text,who){
  const row=document.createElement('div');row.className='message '+who;
  if(who==='assistant'){const avatar=document.createElement('div');avatar.className='avatar';avatar.textContent='J';row.appendChild(avatar);}
  const bubble=document.createElement('div');bubble.className='bubble';bubble.textContent=text;row.appendChild(bubble);
  chat.appendChild(row);chat.scrollTop=chat.scrollHeight;
}
form.addEventListener('submit',e=>{
  e.preventDefault();const value=input.value.trim();if(!value)return;
  addMessage(value,'user');input.value='';
  setTimeout(()=>addMessage('I have received your message. My AI brain will be connected in Stage 2.','assistant'),250);
});
document.querySelectorAll('[data-tool]').forEach(button=>{
  button.addEventListener('click',()=>showToast(button.dataset.tool+' module will be added in a later stage.'));
});
if('serviceWorker' in navigator && location.protocol.startsWith('http')){
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
}