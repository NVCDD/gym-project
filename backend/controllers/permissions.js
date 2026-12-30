// Who can do what. Each rule: [actions (c,r,u,d), rows allowed (? = logged-in user id), writable fields]
const MINE = 'member_id=?';
const MY_MEMBERS = 'member_id IN (SELECT id FROM users WHERE trainer_id=?)';
const MY_PLANS = 'workout_plan_id IN (SELECT id FROM workout_plans WHERE trainer_id=?)';
const ASSIGNED = col => `${col} IN (SELECT workout_plan_id FROM workout_assignments WHERE member_id=?)`;
const all = fields => ['crud', '1', fields];
const read = where => ['r', where || '1', []];

module.exports = {
  users: {
    admin: all(['name', 'email', 'password', 'role', 'phone', 'trainer_id']),
    trainer: read('trainer_id=?'),
    member: ['ru', 'id=?', ['name', 'phone', 'password']]
  },
  membership_plans: {
    admin: all(['name', 'price', 'duration_days', 'description']),
    trainer: read(),
    member: read()
  },
  memberships: {
    admin: all(['member_id', 'plan_id', 'start_date', 'end_date', 'status']),
    member: read(MINE)
  },
  payments: {
    admin: all(['membership_id', 'amount', 'paid_on', 'status']),
    member: read('membership_id IN (SELECT id FROM memberships WHERE member_id=?)')
  },
  exercises: {
    admin: all(['name', 'instructions']),
    trainer: all(['name', 'instructions']),
    member: read()
  },
  workout_plans: {
    admin: read(),
    trainer: ['crud', 'trainer_id=?', ['title', 'notes']],
    member: read(ASSIGNED('id'))
  },
  workout_plan_exercises: {
    trainer: ['crud', MY_PLANS, ['workout_plan_id', 'exercise_id', 'sets', 'reps']],
    member: read(ASSIGNED('workout_plan_id'))
  },
  workout_assignments: {
    trainer: ['crd', MY_PLANS, ['workout_plan_id', 'member_id']],
    member: read(MINE)
  },
  workout_logs: {
    trainer: read(`assignment_id IN (SELECT id FROM workout_assignments WHERE ${MY_MEMBERS})`),
    member: ['crd', 'assignment_id IN (SELECT id FROM workout_assignments WHERE member_id=?)', ['assignment_id', 'done_on']]
  },
  progress: {
    trainer: read(MY_MEMBERS),
    member: ['crud', MINE, ['weight_kg', 'recorded_on', 'note']]
  },
  training_sessions: {
    admin: all(['member_id', 'trainer_id', 'starts_at', 'status']),
    trainer: ['ru', 'trainer_id=?', ['status']],
    member: ['crd', MINE, ['starts_at']]
  }
};
