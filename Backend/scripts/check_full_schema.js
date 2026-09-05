const db = require('../config/db');

async function check() {
  const tablesRes = await db.query(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    ORDER BY table_name;
  `);

  console.log('--- ALL TABLES IN DB ---');
  console.log(tablesRes.rows.map(r => r.table_name));

  for (const t of tablesRes.rows) {
    const cols = await db.query(`
      SELECT column_name, data_type, udt_name, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_name = $1
      ORDER BY ordinal_position;
    `, [t.table_name]);
    console.log(`\n=== TABLE: ${t.table_name} ===`);
    console.table(cols.rows);
  }

  const constraints = await db.query(`
    SELECT conrelid::regclass AS table_name, conname, pg_get_constraintdef(oid) AS def
    FROM pg_constraint
    WHERE connamespace = 'public'::regnamespace
    ORDER BY table_name, conname;
  `);
  console.log('\n--- CONSTRAINTS ---');
  console.table(constraints.rows);

  process.exit(0);
}

check().catch(err => {
  console.error(err);
  process.exit(1);
});
