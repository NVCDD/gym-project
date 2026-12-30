const $ = id => document.getElementById(id);

// Tabs for each role: [title, resource, actions (c,u,d), form fields, optional user-role filter, nav group]
const TABS = {
  member: [
    ['Overview', 'stats', '', '', null, 'Workspace'],
    ['My workout plans', 'workout_assignments', '', '', null, 'Training'],
    ['Workout details', 'workout_plan_exercises', '', '', null, 'Training'],
    ['Exercise guide', 'exercises', '', '', null, 'Training'],
    ['Completed workouts', 'workout_logs', 'cd', 'assignment_id done_on', null, 'Training'],
    ['My progress', 'progress', 'cud', 'weight_kg recorded_on note', null, 'Training'],
    ['Appointments', 'training_sessions', 'cd', 'starts_at', null, 'Coaching'],
    ['Membership plans', 'membership_plans', '', '', null, 'Account & Billing'],
    ['My membership', 'memberships', '', '', null, 'Account & Billing'],
    ['Payments', 'payments', '', '', null, 'Account & Billing'],
    ['My profile', 'users', 'u', 'name phone password', null, 'Account & Billing']
  ],
  trainer: [
    ['Overview', 'stats', '', '', null, 'Workspace'],
    ['My members', 'users', '', '', null, 'Coaching'],
    ['Workout plans', 'workout_plans', 'cud', 'title notes', null, 'Coaching'],
    ['Plan exercises', 'workout_plan_exercises', 'cud', 'workout_plan_id exercise_id sets reps', null, 'Coaching'],
    ['Assign plans', 'workout_assignments', 'cd', 'workout_plan_id member_id', null, 'Coaching'],
    ['Exercises', 'exercises', 'cud', 'name instructions', null, 'Coaching'],
    ['Member progress', 'progress', '', '', null, 'Tracking'],
    ['Completed workouts', 'workout_logs', '', '', null, 'Tracking'],
    ['Appointments', 'training_sessions', 'u', 'status', null, 'Schedule']
  ],
  admin: [
    ['Overview', 'stats', '', '', null, 'Workspace'],
    ['Members', 'users', 'cud', 'name email password phone trainer_id', 'member', 'People'],
    ['Trainers', 'users', 'cud', 'name email password phone', 'trainer', 'People'],
    ['Users and roles', 'users', 'cud', 'name email password role phone trainer_id', null, 'People'],
    ['Membership plans', 'membership_plans', 'cud', 'name price duration_days description', null, 'Billing & Plans'],
    ['Memberships', 'memberships', 'cud', 'member_id plan_id start_date end_date status', null, 'Billing & Plans'],
    ['Payments', 'payments', 'cud', 'membership_id amount paid_on status', null, 'Billing & Plans'],
    ['Exercises', 'exercises', 'cud', 'name instructions', null, 'Training'],
    ['Training sessions', 'training_sessions', 'cud', 'member_id trainer_id starts_at status', null, 'Training']
  ]
};

const QUICK_ACTIONS = {
  member: ['My progress', 'Appointments', 'My workout plans', 'Membership plans'],
  trainer: ['Appointments', 'Workout plans', 'Assign plans', 'Member progress'],
  admin: ['Members', 'Memberships', 'Membership plans', 'Training sessions']
};

// Permitted lookup tables per role (avoids unnecessary 403 requests in DevTools console)
const ROLE_LOOKUPS = {
  member: {
    wave1: ['users', 'membership_plans', 'exercises', 'workout_plans'],
    wave2: ['workout_assignments', 'memberships']
  },
  trainer: {
    wave1: ['users', 'exercises', 'workout_plans'],
    wave2: ['workout_assignments']
  },
  admin: {
    wave1: ['users', 'membership_plans', 'exercises', 'workout_plans'],
    wave2: ['memberships']
  }
};

const LINKS = {
  member_id: 'users',
  trainer_id: 'users',
  plan_id: 'membership_plans',
  exercise_id: 'exercises',
  workout_plan_id: 'workout_plans',
  assignment_id: 'workout_assignments',
  membership_id: 'memberships'
};

const STATUS_OPTIONS = {
  training_sessions: ['Pending', 'Accepted', 'Rejected'],
  memberships: ['Pending', 'Active', 'Cancelled'],
  payments: ['Pending', 'Paid', 'Cancelled']
};

const DEFAULT_STATUS = {
  training_sessions: 'Pending',
  memberships: 'Active',
  payments: 'Paid'
};

const TYPES = {
  password: 'password',
  email: 'email',
  starts_at: 'datetime-local',
  price: 'number',
  amount: 'number',
  weight_kg: 'number',
  sets: 'number',
  reps: 'number',
  duration_days: 'number',
  start_date: 'date',
  end_date: 'date',
  paid_on: 'date',
  recorded_on: 'date',
  done_on: 'date'
};

const REQUIRED_FIELDS = new Set([
  'name', 'email', 'role', 'price', 'duration_days', 'member_id', 'plan_id',
  'start_date', 'end_date', 'membership_id', 'amount', 'title', 'workout_plan_id',
  'exercise_id', 'sets', 'reps', 'assignment_id', 'done_on', 'weight_kg',
  'recorded_on', 'starts_at', 'status'
]);

const TODAY_DEFAULT_FIELDS = new Set(['recorded_on', 'done_on', 'paid_on', 'start_date']);
const CURRENCY_FIELDS = new Set(['price', 'amount']);

const title = f => f.replace(/_id$/, '').replace(/_/g, ' ');
const badgeClass = val => 'badge badge-' + String(val ?? '').trim().toLowerCase().replace(/\s+/g, '-');

function todayLocal() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function nowLocalDateTime() {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${todayLocal()}T${hh}:${mm}`;
}

let me;
let names = {};
let userRowsByRole = { member: [], trainer: [], admin: [] };

// Accessible in-app delete confirmation modal (falls back cleanly if <dialog> unsupported)
function confirmDelete(message = 'Are you sure you want to delete this record? This action cannot be undone.') {
  const dialog = $('confirm-dialog');
  if (!dialog || typeof dialog.showModal !== 'function') {
    return Promise.resolve(window.confirm(message));
  }
  $('confirm-text').textContent = message;
  return new Promise(resolve => {
    const finish = ok => {
      dialog.close();
      resolve(ok);
    };
    $('confirm-cancel').onclick = () => finish(false);
    $('confirm-ok').onclick = () => finish(true);
    dialog.oncancel = e => {
      e.preventDefault();
      finish(false);
    };
    dialog.showModal();
  });
}

// Responsive drawer controls for tablet/mobile
function setDrawer(openState) {
  const sidebar = $('sidebar');
  const backdrop = $('drawer-backdrop');
  const toggle = $('menu-toggle');
  if (!sidebar || !backdrop || !toggle) return;
  sidebar.classList.toggle('open', openState);
  backdrop.hidden = !openState;
  toggle.setAttribute('aria-expanded', String(openState));
}

function syncUserHeader() {
  const display = `${me.name} (${me.role})`;
  $('who').textContent = me.name;
  $('role-badge').textContent = me.role;
  const mobilePill = $('who-mobile');
  if (mobilePill) mobilePill.textContent = display;
}

function indexLookupRows(table, rows) {
  names[table] = {};
  [...rows].reverse().forEach(r => {
    if (table === 'users' && userRowsByRole[r.role]) {
      userRowsByRole[r.role].push([String(r.id), r.name]);
    }
    const member = names.users?.[r.member_id];
    if (table === 'memberships') {
      const mPlan = names.membership_plans?.[r.plan_id];
      names[table][r.id] = mPlan || member
        ? `${mPlan || 'Plan'} — ${member || 'Member'} (#${r.id})`
        : `#${r.id}`;
      return;
    }
    const wPlan = names.workout_plans?.[r.workout_plan_id];
    names[table][r.id] = r.name || r.title || (wPlan ? wPlan + (member ? ' for ' + member : '') : '#' + r.id);
  });
}

// Parallel, role-scoped lookup loader (eliminates 403 console noise and cuts latency)
async function loadNames() {
  userRowsByRole = { member: [], trainer: [], admin: [] };
  const plan = ROLE_LOOKUPS[me.role] || { wave1: [], wave2: [] };

  const wave1Data = await Promise.all(
    plan.wave1.map(async table => [table, await api('/' + table).catch(() => [])])
  );
  wave1Data.forEach(([table, rows]) => indexLookupRows(table, rows));

  const wave2Data = await Promise.all(
    plan.wave2.map(async table => [table, await api('/' + table).catch(() => [])])
  );
  wave2Data.forEach(([table, rows]) => indexLookupRows(table, rows));

  if (me.trainer_id && me.trainer_name) {
    names.users = names.users || {};
    names.users[me.trainer_id] = me.trainer_name;
  }
}

function show(f, v) {
  if (LINKS[f]) return names[LINKS[f]]?.[v] || (v ? '#' + v : '—');
  if (CURRENCY_FIELDS.has(f) && v !== null && v !== undefined && v !== '') {
    const n = Number(v);
    return Number.isFinite(n) ? `$${n.toFixed(2)}` : v;
  }
  return v === null || v === undefined || v === '' ? '—' : v;
}

function fieldOptions(resource, field) {
  if (field === 'member_id') {
    return userRowsByRole.member.length ? userRowsByRole.member : Object.entries(names.users || {});
  }
  if (field === 'trainer_id') {
    return userRowsByRole.trainer.length ? userRowsByRole.trainer : Object.entries(names.users || {});
  }
  if (LINKS[field]) return Object.entries(names[LINKS[field]] || {});
  if (field === 'role') return ['member', 'trainer', 'admin'].map(x => [x, x]);
  if (field === 'status') return (STATUS_OPTIONS[resource] || STATUS_OPTIONS.training_sessions).map(x => [x, x]);
  return null;
}

function input(resource, f, value = '', isEditing = false) {
  let effectiveValue = value;
  if (!isEditing && f === 'status' && !effectiveValue) {
    effectiveValue = DEFAULT_STATUS[resource] || '';
  } else if (isEditing && resource === 'memberships' && f === 'status' && ['Expired', 'Not started'].includes(effectiveValue)) {
    effectiveValue = 'Active';
  } else if (!isEditing && TODAY_DEFAULT_FIELDS.has(f) && !effectiveValue) {
    effectiveValue = todayLocal();
  }

  const options = fieldOptions(resource, f);
  const required = REQUIRED_FIELDS.has(f)
    || (f === 'password' && !isEditing)
    || (resource === 'training_sessions' && f === 'trainer_id');

  if (options) {
    return `<label>${title(f)}
      <select name="${f}" ${required ? 'required' : ''}>
        <option value="">Choose ${title(f)}</option>
        ${options.map(([v, t]) => `<option value="${safe(v)}" ${v == effectiveValue ? 'selected' : ''}>${safe(t)}</option>`).join('')}
      </select>
    </label>`;
  }

  const type = TYPES[f] || 'text';
  const attrs = [`name="${f}"`, `type="${type}"`, `value="${safe(effectiveValue)}"`];
  if (type === 'number') {
    if (['sets', 'reps', 'duration_days'].includes(f)) attrs.push('step="1" min="1"');
    else if (f === 'weight_kg') attrs.push('step="0.1" min="0.1"');
    else attrs.push('step="0.01" min="0"');
  }
  if (f === 'starts_at' && !isEditing) {
    attrs.push(`min="${nowLocalDateTime()}"`);
  }
  if (f === 'password') {
    attrs.push('autocomplete="new-password"');
    attrs.push('minlength="9"');
    attrs.push('pattern="(?=.*[A-Z])(?=.*[^A-Za-z0-9\\s]).{9,}"');
    attrs.push('title="Use at least 9 characters, including an uppercase letter and a symbol"');
    attrs.push(`placeholder="${isEditing ? 'Leave blank to keep current password' : 'Min 9 chars, 1 uppercase, 1 symbol'}"`);
    if (required) attrs.push('required');
    return `<label>${title(f)}
      <div class="password-wrap">
        <input ${attrs.join(' ')}>
        <button type="button" class="pwd-toggle" aria-label="Show password" aria-pressed="false">Show</button>
      </div>
      <small class="field-hint">${isEditing ? 'Leave blank to keep current password.' : 'At least 9 characters, 1 uppercase letter, and 1 symbol.'}</small>
    </label>`;
  }
  if (required) attrs.push('required');
  return `<label>${title(f)}<input ${attrs.join(' ')}></label>`;
}

function renderTable(resource, rows, columns, actions, subscribe) {
  if (!rows.length) {
    return '<div class="card empty-state"><p class="muted-text">No records found yet.</p></div>';
  }
  const quickApprove = me.role === 'trainer' && resource === 'training_sessions';
  const hasActions = Boolean(actions.includes('u') || actions.includes('d') || subscribe || quickApprove);

  return `<div class="scroll"><table>
    <thead>
      <tr>${columns.map(c => `<th scope="col">${title(c)}</th>`).join('')}${hasActions ? '<th scope="col">Actions</th>' : ''}</tr>
    </thead>
    <tbody>
      ${rows.map(r => `<tr>
        ${columns.map(c => `<td>${['status', 'timing'].includes(c)
          ? `<span class="${badgeClass(r[c])}">${safe(r[c])}</span>`
          : safe(show(c, r[c]))}</td>`).join('')}
        ${hasActions ? `<td class="actions-cell">
          ${quickApprove && r.status === 'Pending' && r.timing === 'Upcoming'
            ? `<button type="button" class="btn-success" data-decision="Accepted" data-sid="${r.id}">Accept</button>
               <button type="button" class="btn-danger" data-decision="Rejected" data-sid="${r.id}">Reject</button>`
            : ''}
          ${actions.includes('u') ? `<button type="button" class="btn-secondary" data-edit="${r.id}">Edit</button>` : ''}
          ${actions.includes('d') && !(resource === 'users' && r.id === me.id) ? `<button type="button" class="btn-danger" data-del="${r.id}">Delete</button>` : ''}
          ${subscribe ? `<button type="button" data-sub="${r.id}">Continue to payment</button>` : ''}
        </td>` : ''}
      </tr>`).join('')}
    </tbody>
  </table></div>`;
}

async function renderOverview(tab) {
  const [heading] = tab;
  const [stats, sessions, extraList] = await Promise.all([
    api('/stats'),
    api('/training_sessions').catch(() => []),
    me.role === 'admin'
      ? api('/memberships').catch(() => [])
      : me.role === 'member'
        ? api('/progress').catch(() => [])
        : api('/workout_plans').catch(() => []),
    loadNames()
  ]);

  const shortcuts = (QUICK_ACTIONS[me.role] || [])
    .map(label => `<button type="button" class="btn-secondary" data-goto="${safe(label)}">${safe(label)}</button>`)
    .join('');

  const trainerBanner = me.role === 'member'
    ? `<div class="banner-note">Assigned trainer: <strong>${safe(me.trainer_name || 'Not assigned yet')}</strong></div>`
    : '';

  let primaryPanel = '';
  let secondaryPanel = '';

  if (me.role === 'trainer') {
    const pending = sessions.filter(s => s.status === 'Pending' && s.timing === 'Upcoming').slice(0, 5);
    primaryPanel = `
      <section class="card">
        <h3>Pending appointment requests</h3>
        ${pending.length
          ? `<ul class="mini-list">${pending.map(s => `
              <li>
                <span><strong>${safe(show('member_id', s.member_id))}</strong> &middot; ${safe(s.starts_at)}</span>
                <span class="btn-row" style="margin-top:0">
                  <button type="button" class="btn-sm btn-success" data-decision="Accepted" data-sid="${s.id}">Accept</button>
                  <button type="button" class="btn-sm btn-danger" data-decision="Rejected" data-sid="${s.id}">Reject</button>
                </span>
              </li>`).join('')}</ul>`
          : '<p class="muted-text">No pending requests right now.</p>'}
      </section>`;
    secondaryPanel = `
      <section class="card">
        <h3>Your workout plans</h3>
        ${extraList.length
          ? `<ul class="mini-list">${extraList.slice(0, 4).map(p => `<li><span>${safe(p.title)}</span><span class="muted-text">${safe(p.notes || 'Active plan')}</span></li>`).join('')}</ul>`
          : '<p class="muted-text">Create your first workout plan from Workout plans.</p>'}
      </section>`;
  } else if (me.role === 'member') {
    const upcoming = sessions.filter(s => s.timing === 'Upcoming').slice(0, 4);
    primaryPanel = `
      <section class="card">
        <h3>Upcoming appointments</h3>
        ${upcoming.length
          ? `<ul class="mini-list">${upcoming.map(s => `
              <li>
                <span>${safe(s.starts_at)} &middot; ${safe(show('trainer_id', s.trainer_id))}</span>
                <span class="${badgeClass(s.status)}">${safe(s.status)}</span>
              </li>`).join('')}</ul>`
          : '<p class="muted-text">No upcoming sessions scheduled.</p>'}
      </section>`;
    const latest = extraList.slice(0, 4);
    secondaryPanel = `
      <section class="card">
        <h3>Recent progress logs</h3>
        ${latest.length
          ? `<ul class="mini-list">${latest.map(p => `<li><span>${safe(p.recorded_on)}</span><strong>${safe(p.weight_kg)} kg</strong></li>`).join('')}</ul>`
          : '<p class="muted-text">Log your weight in My progress to start your trend chart.</p>'}
      </section>`;
  } else {
    const upcoming = sessions.filter(s => s.timing === 'Upcoming').slice(0, 4);
    primaryPanel = `
      <section class="card">
        <h3>Upcoming training sessions</h3>
        ${upcoming.length
          ? `<ul class="mini-list">${upcoming.map(s => `
              <li>
                <span>${safe(show('member_id', s.member_id))} with ${safe(show('trainer_id', s.trainer_id))} &middot; ${safe(s.starts_at)}</span>
                <span class="${badgeClass(s.status)}">${safe(s.status)}</span>
              </li>`).join('')}</ul>`
          : '<p class="muted-text">No upcoming training sessions.</p>'}
      </section>`;
    const recentMemberships = extraList.slice(0, 4);
    secondaryPanel = `
      <section class="card">
        <h3>Recent memberships</h3>
        ${recentMemberships.length
          ? `<ul class="mini-list">${recentMemberships.map(m => `
              <li>
                <span>${safe(show('member_id', m.member_id))} &middot; ${safe(show('plan_id', m.plan_id))}</span>
                <span class="${badgeClass(m.status)}">${safe(m.status)}</span>
              </li>`).join('')}</ul>`
          : '<p class="muted-text">No memberships recorded yet.</p>'}
      </section>`;
  }

  $('view').innerHTML = `
    <div class="view-header">
      <div>
        <h2>Welcome back, ${safe(me.name)}</h2>
        <p class="muted-text" style="margin:0">${safe(heading)} &middot; ${safe(me.role)} portal</p>
      </div>
      <div class="btn-row" style="margin-top:0">${shortcuts}</div>
    </div>
    ${trainerBanner}
    <div class="cards">
      ${Object.entries(stats).map(([k, v]) => `<div class="card stat-card"><span class="kicker">${safe(k)}</span><strong class="metric">${safe(v)}</strong></div>`).join('')}
    </div>
    <div class="overview-grid">
      ${primaryPanel}
      ${secondaryPanel}
    </div>
  `;

  $('view').onclick = async e => {
    const gotoBtn = e.target.closest('button[data-goto]');
    if (gotoBtn) {
      const next = TABS[me.role].find(t => t[0] === gotoBtn.dataset.goto);
      if (next) open(next);
      return;
    }
    const decisionBtn = e.target.closest('button[data-decision]');
    if (decisionBtn) {
      decisionBtn.disabled = true;
      try {
        await api(`/training_sessions/${decisionBtn.dataset.sid}`, 'PUT', { status: decisionBtn.dataset.decision });
        say(`Session ${decisionBtn.dataset.decision.toLowerCase()}`);
        await open(tab);
      } catch (err) {
        say(err.message, 'error');
        decisionBtn.disabled = false;
      }
    }
  };
}

async function open(tab) {
  const [heading, resource, actions = '', fieldText = '', only] = tab;
  const fields = fieldText.split(' ').filter(Boolean);
  setDrawer(false);

  document.querySelectorAll('#tabs button').forEach(b => {
    const active = b.textContent === heading;
    b.classList.toggle('on', active);
    b.setAttribute('aria-selected', String(active));
  });

  $('view').innerHTML = `<div class="card muted-text">Loading ${safe(heading)}...</div>`;

  try {
    if (resource === 'stats') {
      await renderOverview(tab);
      return;
    }

    await loadNames();
    const rows = (await api('/' + resource)).filter(r => !only || r.role === only);
    const columns = Object.keys(rows[0] || {}).filter(c => c !== 'id');
    const subscribe = me.role === 'member' && resource === 'membership_plans';
    const needsTrainer = me.role === 'member' && resource === 'training_sessions' && !me.trainer_id;
    const canCreate = actions.includes('c') && !needsTrainer;
    const showSearch = rows.length > 1;
    const startExpanded = canCreate && rows.length === 0;

    $('view').innerHTML = `
      <div class="view-header">
        <h2>${safe(heading)}</h2>
        <div class="view-header-right">
          <span class="count-pill" id="row-count">${rows.length} record${rows.length === 1 ? '' : 's'}</span>
          ${canCreate ? `<button type="button" id="toggle-add">${startExpanded ? 'Close form' : '+ Add new'}</button>` : ''}
        </div>
      </div>
      ${needsTrainer ? '<div class="banner-note">Ask an administrator to assign you a trainer before booking a training session.</div>' : ''}
      ${resource === 'progress' && me.role === 'member'
        ? '<section id="progress-chart" class="card" style="margin-bottom:18px"><h3>Weight trend</h3><div id="chart-canvas"></div></section>'
        : ''}
      <form class="card" id="crud-form" style="margin-bottom:18px" ${startExpanded ? '' : 'hidden'}></form>
      ${showSearch ? '<div class="toolbar"><input type="search" id="table-filter" placeholder="Search records..." aria-label="Search records"></div>' : ''}
      <div id="table-host">${renderTable(resource, rows, columns, actions, subscribe)}</div>
    `;

    if (resource === 'progress' && me.role === 'member') drawProgressChart(rows);

    const filterInput = $('table-filter');
    if (filterInput) {
      filterInput.oninput = () => {
        const q = filterInput.value.trim().toLowerCase();
        const filtered = !q
          ? rows
          : rows.filter(r => columns.some(c => String(show(c, r[c]) ?? '').toLowerCase().includes(q)));
        $('table-host').innerHTML = renderTable(resource, filtered, columns, actions, subscribe);
        $('row-count').textContent = `${filtered.length} of ${rows.length} records`;
      };
    }

    const form = $('crud-form');
    const toggleAddBtn = $('toggle-add');
    let editing = null;

    const fill = (row = {}, isEditing = false) => {
      const modeTitle = isEditing ? `Edit ${heading}` : `Add to ${heading}`;
      form.innerHTML = `
        <h3>${safe(modeTitle)}</h3>
        <div class="form-grid">
          ${fields.map(f => input(resource, f, f === 'starts_at' && row[f] ? row[f].replace(' ', 'T').slice(0, 16) : row[f] ?? '', isEditing)).join('')}
        </div>
        <div class="btn-row">
          <button type="submit">${isEditing ? 'Save changes' : 'Save'}</button>
          <button type="button" class="btn-secondary" id="cancel-edit">Cancel</button>
        </div>
      `;
      wirePasswordTools(form);
      const cancelBtn = form.querySelector('#cancel-edit');
      if (cancelBtn) {
        cancelBtn.onclick = () => {
          editing = null;
          form.hidden = true;
          if (toggleAddBtn) toggleAddBtn.textContent = '+ Add new';
        };
      }
    };
    fill({}, false);

    if (toggleAddBtn) {
      toggleAddBtn.onclick = () => {
        const opening = form.hidden || Boolean(editing);
        editing = null;
        fill({}, false);
        form.hidden = !opening;
        toggleAddBtn.textContent = opening ? 'Close form' : '+ Add new';
        if (opening) form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
    }

    form.onsubmit = async e => {
      e.preventDefault();
      await withBusyButton(form, async () => {
        const payload = { ...Object.fromEntries(new FormData(form)), ...(only && { role: only }) };
        if (editing && payload.password === '') delete payload.password;
        await api('/' + resource + (editing ? '/' + editing : ''), editing ? 'PUT' : 'POST', payload);
        if (resource === 'users') {
          const refreshed = await api('/me').catch(() => null);
          if (refreshed) {
            me = refreshed;
            syncUserHeader();
          }
        }
        say('Saved successfully');
        await open(tab);
      }, 'Saving...');
    };

    $('view').onclick = async e => {
      const btn = e.target.closest('button[data-edit], button[data-del], button[data-sub], button[data-decision]');
      if (!btn) return;
      const { edit, del, sub, decision, sid } = btn.dataset;

      if (decision && sid) {
        btn.disabled = true;
        try {
          await api(`/training_sessions/${sid}`, 'PUT', { status: decision });
          say(`Session ${decision.toLowerCase()}`);
          await open(tab);
        } catch (err) {
          say(err.message, 'error');
          btn.disabled = false;
        }
        return;
      }

      if (edit) {
        editing = edit;
        fill(rows.find(r => r.id == edit) || {}, true);
        form.hidden = false;
        if (toggleAddBtn) toggleAddBtn.textContent = '+ Add new';
        form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        return;
      }

      if (del) {
        const ok = await confirmDelete('Are you sure you want to delete this record? This action cannot be undone.');
        if (!ok) return;
        btn.disabled = true;
        try {
          await api(`/${resource}/${del}`, 'DELETE');
          say('Record deleted');
          await open(tab);
        } catch (err) {
          say(err.message, 'error');
          btn.disabled = false;
        }
        return;
      }

      if (sub) {
        btn.disabled = true;
        try {
          const { url } = await api('/checkout', 'POST', { plan_id: Number(sub) });
          location.href = url;
        } catch (err) {
          say(err.message, 'error');
          btn.disabled = false;
        }
      }
    };
  } catch (err) {
    $('view').innerHTML = `<div class="card"><p class="muted-text">Could not load ${safe(heading)}: ${safe(err.message)}</p></div>`;
    say(err.message, 'error');
  }
}

function drawProgressChart(rows) {
  const host = $('chart-canvas');
  if (!rows.length) {
    host.innerHTML = '<p class="muted-text">Add progress entries to see your weight trend.</p>';
    return;
  }
  const points = [...rows].sort((a, b) => a.recorded_on.localeCompare(b.recorded_on)).slice(-30);
  const values = points.map(p => Number(p.weight_kg));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = max - min || 1;
  const w = 640;
  const h = 220;
  const pad = 32;
  const coords = points.map((p, i) => ({
    x: pad + i * (w - pad * 2) / Math.max(points.length - 1, 1),
    y: h - pad - (Number(p.weight_kg) - min) * (h - pad * 2) / spread,
    p
  }));
  const delta = values.at(-1) - values[0];
  const deltaLabel = points.length > 1 ? ` · Change: ${delta >= 0 ? '+' : ''}${delta.toFixed(1)} kg` : '';
  host.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Weight trend chart" class="progress-svg">
      <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}"/>
      <polyline points="${coords.map(c => `${c.x},${c.y}`).join(' ')}"/>
      ${coords.map(c => `<circle cx="${c.x}" cy="${c.y}" r="4.5"><title>${safe(c.p.recorded_on)}: ${safe(c.p.weight_kg)} kg</title></circle>`).join('')}
      <text x="${pad}" y="18">Min: ${min.toFixed(1)} kg</text>
      <text x="${w - pad}" y="18" text-anchor="end">Max: ${max.toFixed(1)} kg</text>
    </svg>
    <p class="muted-text">${safe(points[0].recorded_on)} to ${safe(points.at(-1).recorded_on)} &middot; ${points.length} entr${points.length === 1 ? 'y' : 'ies'}${safe(deltaLabel)}</p>
  `;
}

(async () => {
  const menuBtn = $('menu-toggle');
  const backdrop = $('drawer-backdrop');
  if (menuBtn) menuBtn.onclick = () => setDrawer(!$('sidebar').classList.contains('open'));
  if (backdrop) backdrop.onclick = () => setDrawer(false);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') setDrawer(false);
  });

  me = await api('/me').catch(() => null);
  if (!me) return (location.href = 'index.html');
  syncUserHeader();

  const paymentStatus = new URLSearchParams(location.search).get('payment');
  if (paymentStatus === 'success') say('Payment submitted. Your membership activates when Stripe confirms it.');
  if (paymentStatus === 'cancelled') say('Payment was cancelled. You can try again from Membership plans.', 'error');

  let currentGroup = '';
  TABS[me.role].forEach(tab => {
    const group = tab[5] || '';
    if (group && group !== currentGroup) {
      currentGroup = group;
      const headingEl = document.createElement('div');
      headingEl.className = 'nav-group-label';
      headingEl.textContent = group;
      $('tabs').append(headingEl);
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.textContent = tab[0];
    b.onclick = () => open(tab);
    $('tabs').append(b);
  });
  open(TABS[me.role][0]);
})();

$('logout').onclick = () => {
  sessionStorage.clear();
  location.href = 'index.html';
};
