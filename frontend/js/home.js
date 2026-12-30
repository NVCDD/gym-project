const $ = id => document.getElementById(id);

wirePasswordTools(document);

if (sessionStorage.getItem('token')) {
  const nav = $('home-nav-links');
  if (nav) {
    const dashLink = document.createElement('a');
    dashLink.href = 'dashboard.html';
    dashLink.className = 'btn btn-sm btn-secondary';
    dashLink.textContent = 'Open dashboard';
    nav.append(dashLink);
  }
}

api('/plans')
  .then(plans => {
    if (!plans.length) {
      $('plan-list').innerHTML = '<div class="card muted-text">No membership plans available yet.</div>';
      return;
    }
    $('plan-list').innerHTML = plans
      .map((p, idx) => {
        const price = Number(p.price);
        const days = Number(p.duration_days) || 1;
        const daily = (price / days).toFixed(2);
        const featured = plans.length >= 3 && idx === 1;
        return `
          <article class="card plan-card${featured ? ' featured' : ''}">
            <div>
              <span class="kicker">${featured ? 'Most popular · ' : ''}${safe(p.duration_days)} days</span>
              <h3>${safe(p.name)}</h3>
              <strong class="plan-price">$${safe(price.toFixed(2))}</strong>
              <p class="muted-text">$${safe(daily)}/day &middot; ${safe(p.description || 'Full gym access')}</p>
            </div>
            <a class="btn ${featured ? '' : 'btn-secondary'} btn-full" href="#signup">Choose ${safe(p.name)}</a>
          </article>
        `;
      })
      .join('');
  })
  .catch(() => {
    $('plan-list').innerHTML = '<div class="card muted-text">Unable to load membership plans right now. Please refresh in a moment.</div>';
  });

$('signup').onsubmit = e => {
  e.preventDefault();
  withBusyButton(e.target, async () => {
    const payload = Object.fromEntries(new FormData(e.target));
    payload.email = String(payload.email || '').trim().toLowerCase();
    const res = await api('/register', 'POST', payload);
    say(res.message);
    e.target.reset();
    wirePasswordTools(e.target);
    e.target.querySelectorAll('.pwd-rules li').forEach(li => li.classList.remove('ok'));
  }, 'Creating account...');
};

$('login').onsubmit = e => {
  e.preventDefault();
  withBusyButton(e.target, async () => {
    const payload = Object.fromEntries(new FormData(e.target));
    payload.email = String(payload.email || '').trim().toLowerCase();
    const { token } = await api('/login', 'POST', payload);
    sessionStorage.setItem('token', token);
    location.href = 'dashboard.html';
  }, 'Signing in...');
};

$('signup').querySelector('input[name="email"]').addEventListener('change', e => {
  e.target.value = e.target.value.trim().toLowerCase();
});
