const db = require('./db');

async function seedVets() {
  console.log('Verifying schema and seeding vet accounts...');

  await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255) UNIQUE;`);
  await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_demo BOOLEAN DEFAULT false;`);
  console.log('Added (or verified) email and is_demo columns in users table.');

  // Find Akash Jalui's ID if existing to safely reassign any reports
  const akashCheck = await db.query(`SELECT id FROM users WHERE email = 'akashjalui05@gmail.com' LIMIT 1;`);
  if (akashCheck.rows.length > 0) {
    const aId = akashCheck.rows[0].id;
    await db.query(`UPDATE reports SET assigned_vet_id = $1, collected_by_id = $1 WHERE district = 'Howrah' OR collected_by_id IN (SELECT id FROM users WHERE email LIKE 'demo.vet%');`, [aId]);
  }

  // Safely mark or delete old placeholders
  await db.query(`UPDATE users SET is_demo = false WHERE email IN ('demo.vet.howrah@pashuraksha.org', 'demo.vet.pune@pashuraksha.org');`);
  await db.query(`DELETE FROM users WHERE email = 'abc@gmail.com';`);

  // Pre-provisioned Team Veterinary Officers across districts (Demo Enabled)
  const vets = [
    { name: 'Dr. Akash Jalui', phone: '+919874470985', email: 'akashjalui05@gmail.com', block: 'Bally', district: 'Howrah', is_demo: true },
    { name: 'Dr. Rajrup Mukherjee', phone: '+917980670988', email: 'rajrupmukherjee2005@gmail.com', block: 'Baramati', district: 'Pune', is_demo: true },
    { name: 'Dr. Ishani', phone: '+918017954051', email: 'ishani25.c@gmail.com', block: 'Khed', district: 'Pune', is_demo: true },
    { name: 'Dr. Mrigank', phone: '+916290683472', email: 'mriganksingh51@gmail.com', block: 'Shirur', district: 'Pune', is_demo: true },
    { name: 'Dr. Aditya', phone: '+918420158348', email: 'adityaboseai@gmail.com', block: 'Maval', district: 'Pune', is_demo: true },
    { name: 'Dr. Priyanshu', phone: '+917091902683', email: 'priyanshu.kumari06671@gmail.com', block: 'Mulshi', district: 'Pune', is_demo: true },
    { name: 'Dr. Vikram Mane', phone: '+919999900003', email: 'demo.vet.satara@pashuraksha.org', block: 'Karad', district: 'Satara', is_demo: true },
    { name: 'Dr. Snehal Kulkarni', phone: '+919999900004', email: 'demo.vet.ahmednagar@pashuraksha.org', block: 'Sangamner', district: 'Ahmednagar', is_demo: true }
  ];

  for (const vet of vets) {
    const existing = await db.query(
      `SELECT id FROM users WHERE LOWER(email) = LOWER($1) OR phone = $2 LIMIT 1;`,
      [vet.email, vet.phone]
    );

    if (existing.rows.length > 0) {
      await db.query(
        `UPDATE users 
         SET name = $1, phone = $2, email = $3, role = 'vet', district = $4, block = $5, is_demo = $6
         WHERE id = $7;`,
        [vet.name, vet.phone, vet.email.toLowerCase(), vet.district, vet.block, vet.is_demo, existing.rows[0].id]
      );
      console.log(`Updated Vet Officer: ${vet.name} (${vet.district}) [is_demo: ${vet.is_demo}]`);
    } else {
      await db.query(
        `INSERT INTO users (name, phone, email, role, district, block, is_demo)
         VALUES ($1, $2, $3, 'vet', $4, $5, $6);`,
        [vet.name, vet.phone, vet.email.toLowerCase(), vet.district, vet.block, vet.is_demo]
      );
      console.log(`Enrolled Vet Officer: ${vet.name} (${vet.district}) [is_demo: ${vet.is_demo}]`);
    }
  }

  // Pre-provisioned Demo Livestock Producers (Farmers) across all 4 districts
  const demoFarmers = [
    {
      name: 'Debabrata Mondal (Bally Dairy Farm)',
      phone: '+919830112233',
      email: 'farmer.howrah@pashuraksha.org',
      village: 'Bally',
      block: 'Bally',
      district: 'Howrah'
    },
    {
      name: 'Suresh Patil (Baramati Agro Cattle)',
      phone: '+919830112234',
      email: 'farmer.pune@pashuraksha.org',
      village: 'Baramati',
      block: 'Baramati',
      district: 'Pune'
    },
    {
      name: 'Ananda Shinde (Karad Dairy Producer)',
      phone: '+919830112235',
      email: 'farmer.satara@pashuraksha.org',
      village: 'Karad',
      block: 'Karad',
      district: 'Satara'
    },
    {
      name: 'Rameshwar Gaikwad (Sangamner Livestock)',
      phone: '+919830112236',
      email: 'farmer.ahmednagar@pashuraksha.org',
      village: 'Sangamner',
      block: 'Sangamner',
      district: 'Ahmednagar'
    }
  ];

  for (const df of demoFarmers) {
    const existing = await db.query(
      `SELECT id FROM users WHERE phone = $1 OR LOWER(email) = LOWER($2) LIMIT 1;`,
      [df.phone, df.email]
    );
    if (existing.rows.length === 0) {
      await db.query(
        `INSERT INTO users (name, phone, email, role, village, block, district, is_demo)
         VALUES ($1, $2, $3, 'farmer', $4, $5, $6, true);`,
        [df.name, df.phone, df.email.toLowerCase(), df.village, df.block, df.district]
      );
      console.log(`Provisioned Demo Farmer [${df.district}]: ${df.name} (${df.phone}) [is_demo: true]`);
    } else {
      await db.query(
        `UPDATE users SET name = $1, email = $2, role = 'farmer', village = $3, block = $4, district = $5, is_demo = true
         WHERE id = $6;`,
        [df.name, df.email.toLowerCase(), df.village, df.block, df.district, existing.rows[0].id]
      );
      console.log(`Updated Demo Farmer [${df.district}]: ${df.name} (${df.phone}) [is_demo: true]`);
    }
  }

  // Assign any unassigned or existing Howrah cases directly to Dr. Akash Jalui
  const akashRow = await db.query(`SELECT id, name FROM users WHERE email = 'akashjalui05@gmail.com' LIMIT 1;`);
  if (akashRow.rows.length > 0) {
    const akashId = akashRow.rows[0].id;
    await db.query(`UPDATE reports SET assigned_vet_id = $1, collected_by_id = $1 WHERE district = 'Howrah';`, [akashId]);
    console.log(`Verified case assignments in Howrah -> Dr. Akash Jalui (ID: ${akashId})`);
  }

  const { rows } = await db.query(`SELECT id, name, phone, email, role, block, district, is_demo FROM users WHERE is_demo = true ORDER BY role DESC, district ASC;`);
  console.log('\n--- ACTIVE DEMO PROFILES IN PASHURAKSHA ---');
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
