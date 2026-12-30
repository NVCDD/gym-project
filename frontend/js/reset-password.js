const requestForm = document.getElementById('request-reset');
const applyForm = document.getElementById('apply-reset');
const token = new URLSearchParams(location.search).get('token');

wirePasswordTools(document);

if (token) {
  requestForm.hidden = true;
  applyForm.hidden = false;
}

requestForm.onsubmit = e => {
  e.preventDefault();
  withBusyButton(requestForm, async () => {
    const payload = Object.fromEntries(new FormData(requestForm));
    payload.email = String(payload.email || '').trim().toLowerCase();
    const res = await api('/password-reset/request', 'POST', payload);
    say(res.message);
  }, 'Sending link...');
};

applyForm.onsubmit = e => {
  e.preventDefault();
  withBusyButton(applyForm, async () => {
    const payload = Object.fromEntries(new FormData(applyForm));
    const res = await api('/password-reset/complete', 'POST', { token, ...payload });
    say(res.message);
    applyForm.reset();
    setTimeout(() => { location.href = 'index.html#login'; }, 1200);
  }, 'Saving password...');
};
