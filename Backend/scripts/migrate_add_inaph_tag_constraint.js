const db = require('../config/db');
const { validateInaphTag } = require('../utils/tagValidator');

function generateValidTagForId(id) {
  const prefix = '10';
  const serial = String(id).padStart(9, '0');
  const base11 = `${prefix}${serial}`;
  
  let sum = 0;
  for (let i = 0; i < 11; i++) {
    let digit = parseInt(base11.charAt(i), 10);
    
    if ((11 - i) % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  const fullTag = `${base11}${checkDigit}`;
  return fullTag;
}

async function runMigration() {
  console.log('--- Starting INAPH Tag Constraint Migration ---');

  const legacyRows = await db.query(`
    SELECT id, tag_id 
    FROM animals 
    WHERE tag_id IS NOT NULL AND tag_id !~ '^\\d{12}$';
  `);

  if (legacyRows.rows.length > 0) {
    console.log(`Found ${legacyRows.rows.length} legacy animal rows with non-12-digit tags:`);
    for (const row of legacyRows.rows) {
      const validTag = generateValidTagForId(row.id);
      console.log(`  Row ID ${row.id}: migrating '${row.tag_id}' -> '${validTag}'`);
      await db.query(`UPDATE animals SET tag_id = $1 WHERE id = $2`, [validTag, row.id]);
    }
    console.log('Legacy tags successfully updated to compliant 12-digit INAPH tags.');
  } else {
    console.log('No legacy non-12-digit animal tags found.');
  }

  const checkCon = await db.query(`
    SELECT conname 
    FROM pg_constraint 
    WHERE conname = 'chk_inaph_tag_format' AND conrelid = 'animals'::regclass;
  `);

  if (checkCon.rows.length === 0) {
    console.log('Adding constraint chk_inaph_tag_format to animals table...');
    await db.query(`
      ALTER TABLE animals 
      ADD CONSTRAINT chk_inaph_tag_format 
      CHECK (tag_id IS NULL OR tag_id ~ '^\\d{12}$');
    `);
    console.log('Constraint chk_inaph_tag_format added successfully.');
  } else {
    console.log('Constraint chk_inaph_tag_format already exists.');
  }

  const verify = await db.query(`
    SELECT conname, pg_get_constraintdef(oid) AS def 
    FROM pg_constraint 
    WHERE conname = 'chk_inaph_tag_format' AND conrelid = 'animals'::regclass;
  `);
  console.log('\n--- Verified Database Constraint ---');
  console.table(verify.rows);

  process.exit(0);
}

runMigration().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
