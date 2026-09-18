const db = require('../config/db');
const { validateInaphTag } = require('../utils/tagValidator');

function generateValidInaphTag(seedNum) {
  let clean = String(seedNum).replace(/\D/g, '');
  if (clean.length < 11) {
    clean = clean.padEnd(11, '0');
  } else if (clean.length > 11) {
    clean = clean.slice(0, 11);
  }
  for (let d = 0; d < 10; d++) {
    const candidate = `${clean}${d}`;
    const res = validateInaphTag(candidate);
    if (res.isValid) {
      return candidate;
    }
  }
  return null;
}

async function resetAndSeedPune() {
  console.log('--- RESETTING AND SEEDING PUNE DEMO ENVIRONMENT ---');

  try {
    // 1. Wipe old activity data
    await db.query(`DELETE FROM case_events;`);
    await db.query(`DELETE FROM reports;`);
    await db.query(`DELETE FROM outbreaks;`);
    await db.query(`DELETE FROM animals;`);
    await db.query(`DELETE FROM herds;`);
    console.log('Cleared old case events, reports, outbreaks, animals, and herds.');

    // 2. Ensure diseases table has both foot_and_mouth and lumpy_skin_disease
    await db.query(`
      INSERT INTO diseases (id, name, species, season_pattern, zoonotic, advisory_low, advisory_moderate, advisory_high, advisory_critical)
      VALUES 
        (2, 'foot_and_mouth', ARRAY['Cattle', 'Buffalo', 'Goat', 'Sheep'], 'winter/spring', false, 
         'Inspect hooves and mouth for blisters. Mild fever.', 
         'Isolate affected animals immediately. Wash oral lesions with mild antiseptic.', 
         'High transmission danger. Strict livestock movement control.', 
         'EMERGENCY: Containment zone enforced. Ring vaccination required within 5-10 km radius.'),
        (8, 'lumpy_skin_disease', ARRAY['Cattle', 'Buffalo'], 'monsoon/post-monsoon', false, 
         'Monitor for small skin nodules and mild fever.', 
         'Isolate animal. Apply antiseptic spray to lesions.', 
         'Urgent vet visit required. Isolate herd.', 
         'Immediate veterinary emergency. Full herd quarantine and ring vaccination alert.')
      ON CONFLICT (name) DO UPDATE SET 
        species = EXCLUDED.species,
        advisory_critical = EXCLUDED.advisory_critical;
    `);

    // Also ensure alias 'lumpy_virus' can join cleanly if referenced
    await db.query(`
      INSERT INTO diseases (name, species, season_pattern, zoonotic, advisory_low, advisory_moderate, advisory_high, advisory_critical)
      VALUES ('lumpy_virus', ARRAY['Cattle', 'Buffalo'], 'monsoon/post-monsoon', false, 
              'Monitor for small skin nodules.', 'Isolate animal.', 'Urgent vet visit required.', 'Immediate emergency quarantine.')
      ON CONFLICT (name) DO NOTHING;
    `);

    // 3. Keep 3 Demo Vet Accounts in Pune with different blocks:
    // Vet 1: Dr. Rajesh Kulkarni (Haveli Dispensary) -> Haveli block
    // Vet 2: Dr. Amit Deshmukh (Baramati Polyclinic) -> Baramati block
    // Vet 3: Dr. Ishani (Khed Dispensary • IVR) -> Khed block
    const puneVets = [
      { name: 'Dr. Rajesh Kulkarni (Haveli Dispensary)', phone: '+919822011001', email: 'vet.pune@pashuraksha.org', block: 'Haveli', district: 'Pune', is_demo: true },
      { name: 'Dr. Amit Deshmukh (Baramati Polyclinic)', phone: '+919822011002', email: 'dr.deshmukh@pashuraksha.org', block: 'Baramati', district: 'Pune', is_demo: true },
      { name: 'Dr. Ishani (Khed Dispensary • IVR)', phone: '+918017954051', email: 'ishani25.c@gmail.com', block: 'Khed', district: 'Pune', is_demo: true },
      // Other existing officers (all assigned to Pune district so they see Pune telemetry)
      { name: 'Dr. Akash Jalui', phone: '+919874470985', email: 'akashjalui05@gmail.com', block: 'Haveli', district: 'Pune', is_demo: false },
      { name: 'Dr. Rajrup Mukherjee', phone: '+917980670988', email: 'rajrupmukherjee2005@gmail.com', block: 'Baramati', district: 'Pune', is_demo: false },
      { name: 'Dr. Mrigank', phone: '+916290683472', email: 'mriganksingh51@gmail.com', block: 'Shirur', district: 'Pune', is_demo: false },
      { name: 'Dr. Aditya', phone: '+918420158348', email: 'adityaboseai@gmail.com', block: 'Maval', district: 'Pune', is_demo: false },
      { name: 'Dr. Priyanshu', phone: '+917091902683', email: 'priyanshu.kumari06671@gmail.com', block: 'Mulshi', district: 'Pune', is_demo: false }
    ];

    for (const v of puneVets) {
      const existing = await db.query(
        `SELECT id FROM users WHERE LOWER(email) = LOWER($1) OR phone = $2 LIMIT 1;`,
        [v.email, v.phone]
      );
      if (existing.rows.length > 0) {
        await db.query(
          `UPDATE users SET name = $1, phone = $2, email = $3, role = 'vet', district = $4, block = $5, is_demo = $6 WHERE id = $7;`,
          [v.name, v.phone, v.email.toLowerCase(), v.district, v.block, v.is_demo || false, existing.rows[0].id]
        );
      } else {
        await db.query(
          `INSERT INTO users (name, phone, email, role, district, block, is_demo) VALUES ($1, $2, $3, 'vet', $4, $5, $6);`,
          [v.name, v.phone, v.email.toLowerCase(), v.district, v.block, v.is_demo || false]
        );
      }
    }
    console.log('Seeded Pune Veterinary Officers (3 demo accounts: Haveli, Baramati, Khed).');

    // 4. Seed Farmers
    // Farmer 1 (Haveli - Wagholi): Dnyaneshwar Shinde (HERD CASE - 2 cows with FMD)
    // Farmer 2 (Haveli - Uruli Kanchan): Rameshwar Jadhav (1 cow with FMD)
    // Farmer 3 (Haveli - Theur): Popat Patil (1 cow with FMD)
    // Farmer 4 (Baramati - Malegaon): Suresh Shinde (1 cow with LSD)
    // Farmer 5 (Baramati - Songaon): Tanaji Ghadge (1 cow with LSD)
    // Farmer 6 (Baramati - Kavthe): Nitin Jagtap (FOR TOMORROW'S LIVE REPORT - 3rd LSD case trigger)
    const puneFarmers = [
      {
        name: 'Dnyaneshwar Shinde (Wagholi • FMD Herd Farm)',
        phone: '+919830112235',
        email: 'dnyaneshwar.wagholi@pashuraksha.org',
        village: 'Wagholi',
        block: 'Haveli',
        district: 'Pune',
        lat: 18.5793,
        lng: 73.9808,
        is_demo: true
      },
      {
        name: 'Rameshwar Jadhav (Shivaji Dairy Farm)',
        phone: '+919830112234',
        email: 'farmer.pune@pashuraksha.org',
        village: 'Uruli Kanchan',
        block: 'Haveli',
        district: 'Pune',
        lat: 18.5420,
        lng: 74.0150,
        is_demo: true
      },
      {
        name: 'Popat Patil (Theur Agro Unit)',
        phone: '+919822055001',
        email: 'popat.patil@gmail.com',
        village: 'Theur',
        block: 'Haveli',
        district: 'Pune',
        lat: 18.5250,
        lng: 74.0300,
        is_demo: true
      },
      {
        name: 'Suresh Shinde (Malegaon • LSD Case 1)',
        phone: '+919822055002',
        email: 'suresh.shinde@gmail.com',
        village: 'Malegaon',
        block: 'Baramati',
        district: 'Pune',
        lat: 18.1332,
        lng: 74.5106,
        is_demo: true
      },
      {
        name: 'Tanaji Ghadge (Songaon • LSD Case 2)',
        phone: '+919822055003',
        email: 'tanaji.ghadge@gmail.com',
        village: 'Songaon',
        block: 'Baramati',
        district: 'Pune',
        lat: 18.1620,
        lng: 74.5350,
        is_demo: true
      },
      {
        name: 'Nitin Jagtap (Kavthe • Live LSD Demo Trigger)',
        phone: '+919822055004',
        email: 'nitin.jagtap@gmail.com',
        village: 'Kavthe',
        block: 'Baramati',
        district: 'Pune',
        lat: 18.1520,
        lng: 74.5280,
        is_demo: true
      }
    ];

    const farmerMap = {};
    for (const f of puneFarmers) {
      let fId;
      const existing = await db.query(
        `SELECT id FROM users WHERE LOWER(email) = LOWER($1) OR phone = $2 LIMIT 1;`,
        [f.email, f.phone]
      );
      if (existing.rows.length > 0) {
        fId = existing.rows[0].id;
        await db.query(
          `UPDATE users SET name = $1, phone = $2, email = $3, role = 'farmer', village = $4, block = $5, district = $6, is_demo = $7 WHERE id = $8;`,
          [f.name, f.phone, f.email.toLowerCase(), f.village, f.block, f.district, f.is_demo || false, fId]
        );
      } else {
        const ins = await db.query(
          `INSERT INTO users (name, phone, email, role, village, block, district, is_demo) VALUES ($1, $2, $3, 'farmer', $4, $5, $6, $7) RETURNING id;`,
          [f.name, f.phone, f.email.toLowerCase(), f.village, f.block, f.district, f.is_demo || false]
        );
        fId = ins.rows[0].id;
      }
      farmerMap[f.phone] = { id: fId, ...f };
    }
    console.log('Seeded Pune Farmers.');

    // Seed Herds and Registered Animals
    for (const [phone, farmer] of Object.entries(farmerMap)) {
      const herdIns = await db.query(`
        INSERT INTO herds (owner_id, animal_type, animal_count, village, block, district, location)
        VALUES ($1, 'Cattle', 6, $2, $3, $4, ST_SetSRID(ST_MakePoint($5, $6), 4326))
        RETURNING id;
      `, [farmer.id, farmer.village, farmer.block, farmer.district, farmer.lng, farmer.lat]);
      const herdId = herdIns.rows[0].id;
      farmer.herdId = herdId;

      // Seed registered cattle in herd with verifiable 12-digit tags
      const baseSeed = farmer.block === 'Haveli' ? 1002948100 : 1002948200;
      const startSeq = Number(phone.slice(-3));
      for (let i = 1; i <= 3; i++) {
        const tag = generateValidInaphTag(baseSeed + startSeq + i);
        await db.query(`
          INSERT INTO animals (herd_id, tag_id, species, age_years, date_of_birth)
          VALUES ($1, $2, 'Cattle', 3.5, NOW() - INTERVAL '3 years')
          ON CONFLICT DO NOTHING;
        `, [herdId, tag]);
      }
    }
    console.log('Seeded Herds and Registered Animals in database.');

    // Find default attending vet in Pune
    const vetRes = await db.query(`SELECT id FROM users WHERE role = 'vet' AND district = 'Pune' AND phone = '+919822011001' LIMIT 1;`);
    const attendingVetId = vetRes.rows[0]?.id || null;

    // 5. Seed FMD OUTBREAK in Haveli: Exactly 4 cases across 3 farmers (Farmer 1 has 2 cows, HERD case!)
    const fmdFarmer1 = farmerMap['+919830112235']; // Dnyaneshwar Shinde
    const fmdFarmer2 = farmerMap['+919830112234']; // Rameshwar Jadhav
    const fmdFarmer3 = farmerMap['+919822055001']; // Popat Patil

    const tagFmd1 = generateValidInaphTag(10029481020);
    const tagFmd2 = generateValidInaphTag(10029481021);
    const tagFmd3 = generateValidInaphTag(10029481022);
    const tagFmd4 = generateValidInaphTag(10029481023);

    const fmdCases = [
      // Farmer 1 - Cow 1 (Herd Case part 1)
      {
        farmer: fmdFarmer1,
        earTag: tagFmd1,
        animal: 'Cattle',
        age: 4,
        symptoms: ['mouth_blisters', 'salivation', 'fever'],
        onset: 2,
        notes: 'Oral mucosal ulceration on dental pad and dorsal surface of tongue. Salivation severe.'
      },
      // Farmer 1 - Cow 2 (Herd Case part 2 - SAME FARM / COMPOUND HERD PIN!)
      {
        farmer: fmdFarmer1,
        earTag: tagFmd2,
        animal: 'Cattle',
        age: 3,
        symptoms: ['mouth_blisters', 'lameness', 'salivation'],
        onset: 3,
        notes: 'Interdigital cleft erosion and severe lameness. Secondary cow in infected holding.'
      },
      // Farmer 2 - Cow 3 (Different farmer in Haveli)
      {
        farmer: fmdFarmer2,
        earTag: tagFmd3,
        animal: 'Cattle',
        age: 3.5,
        symptoms: ['mouth_blisters', 'salivation'],
        onset: 2,
        notes: 'Vesicular lesions on coronary band and muzzle. Holding quarantined.'
      },
      // Farmer 3 - Cow 4 (Different farmer in Haveli)
      {
        farmer: fmdFarmer3,
        earTag: tagFmd4,
        animal: 'Cattle',
        age: 4,
        symptoms: ['mouth_blisters', 'fever', 'lameness'],
        onset: 4,
        notes: 'Severe oral vesicle rupture and high pyrexia. Ring vaccination notified.'
      }
    ];

    for (const fc of fmdCases) {
      await db.query(`
        INSERT INTO reports (
          reporter_id, herd_id, animal_type, ear_tag, symptoms, days_since_onset, vaccination_status,
          location, village, block, district,
          predicted_disease, disease_confidence, predicted_urgency,
          status, created_at, age_years, vet_notes, assigned_vet_id
        ) VALUES (
          $1, $2, $3, $4, $5, $6, 'no',
          ST_SetSRID(ST_MakePoint($7, $8), 4326), $9, $10, 'Pune',
          'foot_and_mouth', 0.94, 'critical',
          'reviewed', NOW() - INTERVAL '2 days', $11, $12, $13
        );
      `, [
        fc.farmer.id,
        fc.farmer.herdId,
        fc.animal,
        fc.earTag,
        fc.symptoms,
        fc.onset,
        fc.farmer.lng,
        fc.farmer.lat,
        fc.farmer.village,
        fc.farmer.block,
        fc.age,
        fc.notes,
        attendingVetId
      ]);
    }

    // Insert the ACTIVE Outbreak record for Haveli FMD (4 cases across Haveli block)
    await db.query(`
      INSERT INTO outbreaks (
        disease_id, district, block, case_count, first_reported_at, status, created_at
      ) VALUES (
        2, 'Pune', 'Haveli', 4, NOW() - INTERVAL '4 days', 'active', NOW()
      );
    `);
    console.log('Seeded Active FMD Outbreak in Haveli (4 cases across 3 farmers, including 1 herd cluster of 2 cows).');

    // 6. Seed LSD in Baramati: EXACTLY 2 CASES across 2 farmers (Farmer 4, Farmer 5)
    // 2 cases < 3 (THRESHOLD NOT YET CROSSED -> NO OUTBREAK RING IN DATABASE!)
    const lsdFarmer4 = farmerMap['+919822055002']; // Suresh Shinde (Malegaon)
    const lsdFarmer5 = farmerMap['+919822055003']; // Tanaji Ghadge (Songaon)

    const tagLsd1 = generateValidInaphTag(10029482030);
    const tagLsd2 = generateValidInaphTag(10029482031);

    const lsdCases = [
      {
        farmer: lsdFarmer4,
        earTag: tagLsd1,
        animal: 'Cattle',
        age: 3,
        symptoms: ['skin_nodules', 'fever', 'nasal_discharge'],
        onset: 2,
        notes: 'Circumscribed firm cutaneous nodules across neck and flank. Isolated at Malegaon.'
      },
      {
        farmer: lsdFarmer5,
        earTag: tagLsd2,
        animal: 'Cattle',
        age: 4,
        symptoms: ['skin_nodules', 'swelling', 'fever'],
        onset: 3,
        notes: 'Generalized nodular eruptions with ventral edema. Isolated at Songaon.'
      }
    ];

    for (const lc of lsdCases) {
      await db.query(`
        INSERT INTO reports (
          reporter_id, herd_id, animal_type, ear_tag, symptoms, days_since_onset, vaccination_status,
          location, village, block, district,
          predicted_disease, disease_confidence, predicted_urgency,
          status, created_at, age_years, vet_notes, assigned_vet_id
        ) VALUES (
          $1, $2, $3, $4, $5, $6, 'no',
          ST_SetSRID(ST_MakePoint($7, $8), 4326), $9, $10, 'Pune',
          'lumpy_skin_disease', 0.89, 'critical',
          'reviewed', NOW() - INTERVAL '1 day', $11, $12, $13
        );
      `, [
        lc.farmer.id,
        lc.farmer.herdId,
        lc.animal,
        lc.earTag,
        lc.symptoms,
        lc.onset,
        lc.farmer.lng,
        lc.farmer.lat,
        lc.farmer.village,
        lc.farmer.block,
        lc.age,
        lc.notes,
        attendingVetId
      ]);
    }
    console.log('Seeded EXACTLY 2 isolated LSD cases in Baramati, Pune (Threshold 3 NOT reached -> No Outbreak record created yet).');

    // Verification
    const repCount = await db.query(`SELECT count(*)::int FROM reports;`);
    const obCount = await db.query(`SELECT count(*)::int FROM outbreaks;`);
    const fmdCount = await db.query(`SELECT count(*)::int FROM reports WHERE predicted_disease = 'foot_and_mouth';`);
    const lsdCount = await db.query(`SELECT count(*)::int FROM reports WHERE predicted_disease LIKE 'lumpy%';`);
    
    console.log('===========================================================');
    console.log('DEMO ENVIRONMENT READY:');
    console.log(`- Total Reports Plotted    : ${repCount.rows[0].count}`);
    console.log(`- Haveli FMD Outbreak Cases: ${fmdCount.rows[0].count} (Active Outbreak Ring: YES)`);
    console.log(`- Baramati LSD Cases       : ${lsdCount.rows[0].count} (Active Outbreak Ring: NO - Waiting for 3rd trigger)`);
    console.log(`- Total Active Outbreaks   : ${obCount.rows[0].count} (Only Haveli FMD)`);
    console.log('- Farmer 6 for live demo   : Nitin Jagtap (+91 98220 55004, Kavthe, Baramati)');
    console.log('===========================================================');
    process.exit(0);
  } catch (err) {
    console.error('Error during reset and seed:', err);
    process.exit(1);
  }
}

resetAndSeedPune();
