// Every request to the backend goes through this function
async function api(path, method = 'GET', body) {
  const res = await fetch(API_URL + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + sessionStorage.getItem('token') },
    body: body && JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}
// Stops text typed by users from running as HTML
const safe = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let timer;
function say(text) {
  const box = document.getElementById('msg');
  box.textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => box.textContent = '', 4000);
}
window.addEventListener('unhandledrejection', e => say(e.reason.message));
