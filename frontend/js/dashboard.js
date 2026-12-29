const $ = id => document.getElementById(id);
// Tabs for each role: [title, resource, actions (c,u,d), form fields]
const TABS = {
  member: [['Overview','stats'], ['My profile','users','u','name phone password'], ['Membership plans','membership_plans'], ['My membership','memberships'],
    ['My workout plans','workout_assignments'], ['Workout details','workout_plan_exercises'], ['Exercise guide','exercises'],
    ['Completed workouts','workout_logs','cd','assignment_id done_on'], ['My progress','progress','cud','weight_kg recorded_on note'],
    ['Appointments','training_sessions','cd','starts_at'], ['Payments','payments']],
  trainer: [['Overview','stats'], ['My members','users'], ['Workout plans','workout_plans','cud','title notes'],
    ['Plan exercises','workout_plan_exercises','cud','workout_plan_id exercise_id sets reps'],
    ['Assign plans','workout_assignments','cd','workout_plan_id member_id'], ['Exercises','exercises','cud','name instructions'],
    ['Member progress','progress'], ['Completed workouts','workout_logs'], ['Appointments','training_sessions','u','status']],
  admin: [['Overview','stats'], ['Members','users','cud','name email password phone trainer_id','member'], ['Trainers','users','cud','name email password phone','trainer'],
    ['Users and roles','users','cud','name email password role phone trainer_id'],
    ['Membership plans','membership_plans','cud','name price duration_days description'],
    ['Memberships','memberships','cud','member_id plan_id start_date end_date'], ['Payments','payments','cud','membership_id amount paid_on'],
    ['Exercises','exercises','cud','name instructions'],
    ['Training sessions','training_sessions','cud','member_id trainer_id starts_at status']]
};
// Fields that pick a record from another table
const LINKS = { member_id: 'users', trainer_id: 'users', plan_id: 'membership_plans', exercise_id: 'exercises',
  workout_plan_id: 'workout_plans', assignment_id: 'workout_assignments', membership_id: 'memberships' };
const TYPES = { password: 'password', email: 'email', starts_at: 'datetime-local', price: 'number', amount: 'number',
  weight_kg: 'number', sets: 'number', reps: 'number', duration_days: 'number', start_date: 'date', end_date: 'date', paid_on: 'date', recorded_on: 'date', done_on: 'date' };
const title = f => f.replace(/_id$/, '').replace(/_/g, ' ');
let me, names = {};

// Loads readable names so tables show "Squat" instead of an id number
async function loadNames() {
  // Plans load before assignments, so assignments can use the plan titles
  for (const table of new Set(Object.values(LINKS))) {
    const rows = await api('/' + table).catch(() => []);
    names[table] = {};
    rows.reverse().forEach(r => {
      const plan = names.workout_plans?.[r.workout_plan_id];
      const member = names.users?.[r.member_id];
      names[table][r.id] = r.name || r.title || (plan ? plan + (member ? ' for ' + member : '') : '#' + r.id);
    });
  }
}
const show = (f, v) => LINKS[f] ? names[LINKS[f]]?.[v] || (v ? '#' + v : '') : v;

function input(f, value = '') {
  const options = LINKS[f] ? Object.entries(names[LINKS[f]] || {})
    : f === 'role' ? ['member','trainer','admin'].map(x => [x, x])
    : f === 'status' ? ['Pending','Accepted','Rejected'].map(x => [x, x]) : null;
  const control = options
    ? `<select name="${f}"><option value="">Choose</option>${options.map(([v, t]) =>
        `<option value="${safe(v)}" ${v == value ? 'selected' : ''}>${safe(t)}</option>`).join('')}</select>`
    : `<input name="${f}" type="${TYPES[f] || 'text'}" step="any" value="${safe(value)}">`;
  return `<label>${title(f)}${control}</label>`;
}

async function open(tab) {
  const [heading, resource, actions = '', fieldText = '', only] = tab;
  const fields = fieldText.split(' ').filter(Boolean);
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.textContent === heading));
  if (resource === 'stats') {
    const stats = await api('/stats');
    $('view').onclick = null;
    $('view').innerHTML = `<div class="cards">${Object.entries(stats).map(([k, v]) => `<div class="card">${k}<strong>${safe(v)}</strong></div>`).join('')}</div>`;
    return;
  }
  await loadNames();
  const rows = (await api('/' + resource)).filter(r => !only || r.role === only);
  if (me.trainer_id) names.users[me.trainer_id] = me.trainer_name;
  const columns = Object.keys(rows[0] || {}).filter(c => c !== 'id');
  const subscribe = me.role === 'member' && resource === 'membership_plans';
  $('view').innerHTML = `<h2>${heading}</h2>${resource === 'progress' && me.role === 'member' ? '<section id="progress-chart" class="card"><h3>Weight trend</h3><div id="chart-canvas"></div></section>' : ''}<form class="card" ${actions.includes('c') ? '' : 'hidden'}></form><br>
    ${rows.length ? `<div class="scroll"><table><tr>${columns.map(c => `<th>${title(c)}</th>`).join('')}<th></th></tr>
    ${rows.map(r => `<tr>${columns.map(c => `<td>${['status','timing'].includes(c) ? `<span class="badge ${safe(r[c])}">${safe(r[c])}</span>` : safe(show(c, r[c]))}</td>`).join('')}<td>
      ${actions.includes('u') ? `<button data-edit="${r.id}">Edit</button>` : ''}
      ${actions.includes('d') ? `<button data-del="${r.id}">Delete</button>` : ''}
      ${subscribe ? `<button data-sub="${r.id}">Continue to payment</button>` : ''}</td></tr>`).join('')}</table></div>` : '<p>No records yet.</p>'}`;

  if (resource === 'progress' && me.role === 'member') drawProgressChart(rows);

  const form = $('view').querySelector('form');
  let editing = null;
  const fill = (row = {}) => {
    form.innerHTML = fields.map(f => input(f, f === 'starts_at' && row[f] ? row[f].replace(' ', 'T').slice(0, 16) : row[f] ?? '')).join('')
      + '<button>Save</button>';
  };
  fill();
  form.onsubmit = async e => {
    e.preventDefault();
    await api('/' + resource + (editing ? '/' + editing : ''), editing ? 'PUT' : 'POST', { ...Object.fromEntries(new FormData(form)), ...(only && { role: only }) });
    say('Saved');
    await open(tab);
  };
  $('view').onclick = async e => {
    const { edit, del, sub } = e.target.dataset;
    if (edit) {
      editing = edit;
      fill(rows.find(r => r.id == edit));
      form.hidden = false;
      form.scrollIntoView();
    }
    if (del && confirm('Delete this record?')) { await api(`/${resource}/${del}`, 'DELETE'); await open(tab); }
    if (sub) { const { url } = await api('/checkout', 'POST', { plan_id: sub }); location.href = url; }
  };
}

function drawProgressChart(rows) {
  const host = $('chart-canvas');
  if (!rows.length) { host.innerHTML = '<p>Add progress entries to see your chart.</p>'; return; }
  const points = [...rows].sort((a, b) => a.recorded_on.localeCompare(b.recorded_on)).slice(-30);
  const values = points.map(p => Number(p.weight_kg));
  const min = Math.min(...values), max = Math.max(...values), spread = max - min || 1;
  const w = 640, h = 220, pad = 30;
  const coords = values.map((v, i) => `${pad + i * (w - pad * 2) / Math.max(points.length - 1, 1)},${h - pad - (v - min) * (h - pad * 2) / spread}`);
  host.innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Weight trend chart" class="progress-svg"><line x1="${pad}" y1="${h-pad}" x2="${w-pad}" y2="${h-pad}"/><polyline points="${coords.join(' ')}"/>${coords.map(c => { const [x,y]=c.split(','); return `<circle cx="${x}" cy="${y}" r="4"/>`; }).join('')}<text x="${pad}" y="18">${min.toFixed(1)} kg</text><text x="${w-pad}" y="18" text-anchor="end">${max.toFixed(1)} kg</text></svg><p>${safe(points[0].recorded_on)} to ${safe(points.at(-1).recorded_on)} · ${points.length} entries</p>`;
}

(async () => {
  me = await api('/me').catch(() => null);
  if (!me) return location.href = 'index.html';
  $('who').textContent = `${me.name} (${me.role})`;
  if (new URLSearchParams(location.search).get('payment') === 'success') say('Payment submitted. Your membership activates when Stripe confirms it.');
  if (new URLSearchParams(location.search).get('payment') === 'cancelled') say('Payment was cancelled. You can try again from Membership plans.');
  TABS[me.role].forEach(tab => {
    const b = document.createElement('button');
    b.textContent = tab[0];
    b.onclick = () => open(tab);
    $('tabs').append(b);
  });
  open(TABS[me.role][0]);
})();
$('logout').onclick = () => { sessionStorage.clear(); location.href = 'index.html'; };
