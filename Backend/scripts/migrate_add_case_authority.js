const db = require('../config/db');

async function migrate() {
  console.log('[Migration] Starting case authority migration...');

  // 1. Add assigned_vet_id and assigned_at columns to reports
  await db.query(`
    ALTER TABLE reports 
      ADD COLUMN IF NOT EXISTS assigned_vet_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMP WITH TIME ZONE;
  `);
  console.log('[Migration] Successfully added assigned_vet_id and assigned_at columns to reports.');

  // 2. Add index for faster jurisdiction & vet queries
  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_reports_assigned_vet ON reports(assigned_vet_id);
  `);
  console.log('[Migration] Index on reports(assigned_vet_id) ensured.');

  // 3. Verify columns exist
  const check = await db.query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'reports' AND column_name IN ('assigned_vet_id', 'assigned_at');
  `);
  console.table(check.rows);

  console.log('[Migration] Migration complete!');
  process.exit(0);
}

migrate().catch(err => {
  console.error('[Migration Error]', err);
  process.exit(1);
});
