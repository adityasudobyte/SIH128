const db = require('./db');

async function seedVets() {
  console.log('Running Phase 5 prep migration: adding email column and seeding vet accounts...');

  // 1. Add email column to users table if not exists
  await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255) UNIQUE;`);
  console.log('Added (or verified) email column in users table.');

  // 2. Clean up old placeholder vet if present
  await db.query(`DELETE FROM users WHERE email = 'abc@gmail.com';`);

  // 3. Provision real Veterinary Officers across sectors
  const vets = [
    { name: 'Akash Jalui', phone: '+919874470985', email: 'akashjalui05@gmail.com', block: 'Bally', district: 'Howrah' },
    { name: 'Rajrup Mukherjee', phone: '+917980670988', email: 'rajrupmukherjee2005@gmail.com', block: 'Baramati', district: 'Pune' },
    { name: 'Ishani', phone: '+918017954051', email: 'ishani25.c@gmail.com', block: 'Khed', district: 'Pune' },
    { name: 'Mrigank', phone: '+916290683472', email: 'mriganksingh51@gmail.com', block: 'Shirur', district: 'Pune' },
    { name: 'Aditya', phone: '+918420158348', email: 'adityaboseai@gmail.com', block: 'Maval', district: 'Pune' },
    { name: 'Priyanshu', phone: '+917091902683', email: 'priyanshu.kumari06671@gmail.com', block: 'Mulshi', district: 'Pune' }
  ];

  for (const vet of vets) {
    const existing = await db.query(
      `SELECT id FROM users WHERE LOWER(email) = LOWER($1) OR phone = $2 LIMIT 1;`,
      [vet.email, vet.phone]
    );

    if (existing.rows.length > 0) {
      await db.query(
        `UPDATE users 
         SET name = $1, phone = $2, email = $3, role = 'vet', district = $4, block = $5 
         WHERE id = $6;`,
        [vet.name, vet.phone, vet.email.toLowerCase(), vet.district, vet.block, existing.rows[0].id]
      );
      console.log(`Updated Vet Officer: ${vet.name} (${vet.email}) in ${vet.block}, ${vet.district}`);
    } else {
      await db.query(
        `INSERT INTO users (name, phone, email, role, district, block)
         VALUES ($1, $2, $3, 'vet', $4, $5);`,
        [vet.name, vet.phone, vet.email.toLowerCase(), vet.district, vet.block]
      );
      console.log(`Enrolled Vet Officer: ${vet.name} (${vet.email}) in ${vet.block}, ${vet.district}`);
    }
  }

  // 4. Verify all registered vets
  const { rows } = await db.query(`SELECT id, name, phone, email, role, block, district FROM users WHERE role = 'vet' ORDER BY id ASC;`);
  console.log('\n--- ACTIVE VETERINARY OFFICERS IN PASHURAKSHA ---');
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
