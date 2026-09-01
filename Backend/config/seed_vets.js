const db = require('./db');

async function seedVets() {
  console.log('Running Phase 5 prep migration: adding email column and seeding vet accounts...');

  // 1. Add email column to users table if not exists
  await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255) UNIQUE;`);
  console.log('Added (or verified) email column in users table.');

  // 2. Seed demo vet accounts
  const seedQuery = `
    INSERT INTO users (name, phone, email, role, village, block, district)
    VALUES
      ('Akash (Demo Vet)', '+919874470985', 'akashjalui05@gmail.com', 'vet', NULL, 'Haveli', 'Pune'),
      ('Teammate Demo Vet 2', '+911234567891', 'abc@gmail.com', 'vet', NULL, 'Haveli', 'Pune')
    ON CONFLICT (phone) DO UPDATE SET 
      email = EXCLUDED.email,
      name = EXCLUDED.name,
      role = 'vet',
      district = EXCLUDED.district,
      block = EXCLUDED.block;
  `;
  await db.query(seedQuery);

  // 3. Verify the insert
  const { rows } = await db.query(`SELECT id, name, phone, email, role, district FROM users WHERE role = 'vet';`);
  console.log('--- SEEDED VET OFFICIALS ---');
  console.table(rows);

  await db.pool.end();
}

if (require.main === module) {
  seedVets().catch(err => {
    console.error('Error seeding vets:', err);
    process.exit(1);
  });
}

module.exports = seedVets;
