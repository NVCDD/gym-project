require('dotenv').config();
const app = require('./app');
require('./utils/reminders').scheduleMembershipReminders();
app.listen(process.env.PORT || 5000, () => console.log('API running'));
