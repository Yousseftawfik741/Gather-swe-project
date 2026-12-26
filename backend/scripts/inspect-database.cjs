const { Client } = require('pg');
require('dotenv').config({ quiet: true });

async function inspect() {
  const value = process.env.DATABASE_URL;
  if (!value) throw new Error('DATABASE_URL is required.');
  const url = new URL(value);
  console.log('Target database:', url.hostname, url.pathname);
  const client = new Client({ connectionString: value });
  await client.connect();
  try {
    await client.query('BEGIN READ ONLY');
    const result = await client.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename");
    const counts = [];
    for (const { tablename } of result.rows) {
      const identifier = '"' + tablename.replace(/"/g, '""') + '"';
      const { rows } = await client.query('SELECT count(*)::text AS total FROM public.' + identifier);
      counts.push({ table: tablename, rows: rows[0].total });
    }
    console.table(counts);
    if (result.rows.some(row => row.tablename === 'User')) {
      const { rows } = await client.query('SELECT role, count(*)::text AS total FROM public."User" GROUP BY role ORDER BY role');
      console.table(rows);
    }
    await client.query('ROLLBACK');
  } finally {
    await client.end();
  }
}

inspect().catch(error => {
  console.error(error instanceof Error ? error.message : 'Database inspection failed.');
  process.exitCode = 1;
});
