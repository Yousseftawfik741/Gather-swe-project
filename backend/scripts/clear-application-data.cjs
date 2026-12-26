const { Client } = require('pg');
require('dotenv').config({ quiet: true });
const readline = require('node:readline/promises');
const tables = ["User", "Provider", "Venue", "VenueImage", "Service", "ServicePackage", "Event", "EventMember", "EventInvitationHistory", "EventChangeRequest", "Booking", "Payment", "BookingCancellation", "Notification", "EventDraft", "VenueAvailability", "ServiceAvailability", "VenueAvailabilityException", "ServiceAvailabilityException", "VenuePackage", "VenuePackageService", "EventSelection", "BookingIncludedService", "Expense", "ExpensePayment", "ExpenseRefund", "ExpensePaymentAdjustment", "Favorite", "Review", "EventPlanningDetails", "GuestGroup", "EventGuest", "GuestInvitation", "GuestCheckIn", "EventChecklistTask", "ReviewReport"];
const quote = name => '"' + name.replace(/"/g, '""') + '"';
async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
  const url = new URL(process.env.DATABASE_URL);
  if (url.searchParams.get('schema') && url.searchParams.get('schema') !== 'public') throw new Error('Only the public schema is supported.');
  const target = url.host + url.pathname;
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename");
    const names = rows.map(row => row.tablename).filter(name => name !== '_prisma_migrations');
    if (names.some(name => !tables.includes(name))) throw new Error('Unexpected public tables; refusing cleanup.');
    if (tables.some(name => !names.includes(name))) throw new Error('Schema differs from current Prisma models; apply migrations and inspect first.');
    console.log('Database target:', target);
    const counts = [];
    for (const name of names) {
      const result = await client.query('SELECT count(*)::text AS total FROM public.' + quote(name));
      counts.push({ table: name, rows: result.rows[0].total });
    }
    console.table(counts);
    if (!process.argv.includes('--execute')) { console.log('Preview only. No records removed.'); return; }
    if (!process.stdin.isTTY) throw new Error('Interactive confirmation required.');
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    let answer;
    try { answer = await rl.question('ALL application records including users, payments and bookings will be removed. Type DELETE ALL DATA ' + target + ' to continue: '); } finally { rl.close(); }
    if (answer !== 'DELETE ALL DATA ' + target) throw new Error('Confirmation did not match.');
    await client.query('BEGIN');
    try {
      await client.query('TRUNCATE TABLE ' + names.map(name => 'public.' + quote(name)).join(', ') + ' RESTRICT');
      await client.query('COMMIT');
      console.log('Application records removed. Schema and migration history preserved.');
    } catch (error) { await client.query('ROLLBACK'); throw error; }
  } finally { await client.end(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
