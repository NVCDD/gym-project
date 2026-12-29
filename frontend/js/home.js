const $ = id => document.getElementById(id);
api('/plans').then(plans => $('plan-list').innerHTML = plans.map(p =>
  `<div class="card">${safe(p.name)}<strong>$${safe(p.price)}</strong>${safe(p.duration_days)} days. ${safe(p.description)}</div>`).join(''));
$('signup').onsubmit = async e => {
  e.preventDefault();
  say((await api('/register', 'POST', Object.fromEntries(new FormData(e.target)))).message);
  e.target.reset();
};
$('login').onsubmit = async e => {
  e.preventDefault();
  const { token } = await api('/login', 'POST', Object.fromEntries(new FormData(e.target)));
  sessionStorage.setItem('token', token);
  location.href = 'dashboard.html';
};
$('signup').querySelector('input[name="email"]').addEventListener('change', e => { e.target.value = e.target.value.trim().toLowerCase(); });
