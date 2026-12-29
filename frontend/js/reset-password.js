const requestForm = document.getElementById('request-reset');
const applyForm = document.getElementById('apply-reset');
const token = new URLSearchParams(location.search).get('token');
if (token) { requestForm.hidden = true; applyForm.hidden = false; }
requestForm.onsubmit = async e => {
  e.preventDefault();
  say((await api('/password-reset/request', 'POST', Object.fromEntries(new FormData(e.target)))).message);
};
applyForm.onsubmit = async e => {
  e.preventDefault();
  say((await api('/password-reset/complete', 'POST', { token, ...Object.fromEntries(new FormData(e.target)) })).message);
  applyForm.reset();
  setTimeout(() => location.href = 'index.html#login', 1200);
};
