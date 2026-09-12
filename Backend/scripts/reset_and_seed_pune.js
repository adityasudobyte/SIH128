const db = require('../config/db');

async function resetAndSeedPune() {
  console.log('--- RESETTING AND SEEDING PUNE DEMO ENVIRONMENT ---');

  try {
    // 1. Wipe old activity data
    await db.query(`DELETE FROM case_events;`);
    await db.query(`DELETE FROM reports;`);
    await db.query(`DELETE FROM outbreaks;`);
    await db.query(`DELETE FROM herds;`);
    console.log('Cleared old case events, reports, outbreaks, and herds.');

    // 2. Ensure diseases table has both foot_and_mouth and lumpy_skin_disease
    await db.query(`
      INSERT INTO diseases (name, species, season_pattern, zoonotic, advisory_low, advisory_moderate, advisory_high, advisory_critical)
      VALUES ('lumpy_skin_disease', ARRAY['Cattle', 'Buffalo'], 'monsoon/post-monsoon', false, 
              'Monitor for small skin nodules and mild fever.', 
              'Isolate animal. Apply antiseptic spray to lesions.', 
              'Urgent vet visit required. Isolate herd.', 
              'Immediate veterinary emergency. Full herd quarantine and ring vaccination alert.')
      ON CONFLICT (name) DO NOTHING;
    `);

    const fmdRes = await db.query(`SELECT id FROM diseases WHERE name = 'foot_and_mouth' LIMIT 1;`);
    const lsdRes = await db.query(`SELECT id FROM diseases WHERE name = 'lumpy_skin_disease' OR name = 'lumpy_virus' ORDER BY id ASC LIMIT 1;`);
    const fmdId = fmdRes.rows[0]?.id || 2;
    const lsdId = lsdRes.rows[0]?.id || 1;

    // 3. Seed/Update Pune Veterinary Officers
    const puneVets = [
      { name: 'Dr. Akash Jalui', phone: '+919874470985', email: 'akashjalui05@gmail.com', block: 'Haveli', district: 'Pune', is_demo: false },
      { name: 'Dr. Rajrup Mukherjee', phone: '+917980670988', email: 'rajrupmukherjee2005@gmail.com', block: 'Baramati', district: 'Pune', is_demo: false },
      { name: 'Dr. Ishani (Khed Dispensary • IVR)', phone: '+918017954051', email: 'ishani25.c@gmail.com', block: 'Khed', district: 'Pune', is_demo: true },
      { name: 'Dr. Mrigank', phone: '+916290683472', email: 'mriganksingh51@gmail.com', block: 'Shirur', district: 'Pune', is_demo: false },
      { name: 'Dr. Aditya', phone: '+918420158348', email: 'adityaboseai@gmail.com', block: 'Maval', district: 'Pune', is_demo: false },
      { name: 'Dr. Priyanshu', phone: '+917091902683', email: 'priyanshu.kumari06671@gmail.com', block: 'Mulshi', district: 'Pune', is_demo: false },
      { name: 'Dr. Rajesh Kulkarni (Haveli Dispensary)', phone: '+919822011001', email: 'vet.pune@pashuraksha.org', block: 'Haveli', district: 'Pune', is_demo: true },
      { name: 'Dr. Amit Deshmukh (Baramati Polyclinic)', phone: '+919822011002', email: 'dr.deshmukh@pashuraksha.org', block: 'Baramati', district: 'Pune', is_demo: true }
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
    console.log('Seeded Pune Veterinary Officers successfully.');

    // 4. Seed Pune Farmers with Real Farm Locations
    const puneFarmers = [
      {
        name: 'Dnyaneshwar Shinde (Wagholi Dairy Farm)',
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
        lat: 18.4872,
        lng: 74.1330,
        is_demo: true
      },
      {
        name: 'Popat Patil (Theur Agro Unit)',
        phone: '+919822055001',
        email: 'popat.patil@gmail.com',
        village: 'Theur',
        block: 'Haveli',
        district: 'Pune',
        lat: 18.4980,
        lng: 74.0750,
        is_demo: true
      },
      {
        name: 'Suresh Shinde (Malegaon Dairy Producer)',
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
        name: 'Tanaji Ghadge (Songaon Dairy Farm)',
        phone: '+919822055003',
        email: 'tanaji.ghadge@gmail.com',
        village: 'Songaon',
        block: 'Baramati',
        district: 'Pune',
        lat: 18.1820,
        lng: 74.5200,
        is_demo: true
      },
      {
        name: 'Nitin Jagtap (Kavthe Agro Unit)',
        phone: '+919822055004',
        email: 'nitin.jagtap@gmail.com',
        village: 'Kavthe',
        block: 'Baramati',
        district: 'Pune',
        lat: 18.1650,
        lng: 74.5600,
        is_demo: true
      }
    ];

    const farmerIds = [];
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
      farmerIds.push(fId);
    }
    console.log('Seeded Pune Farmers successfully.');

    // Find a Vet ID to assign cases
    const vetRes = await db.query(`SELECT id FROM users WHERE role = 'vet' AND district = 'Pune' LIMIT 1;`);
    const assignedVetId = vetRes.rows[0]?.id || null;

    // 5. Seed ACTIVE Outbreak of Foot and Mouth Disease (FMD) in Baramati, Pune (6 active cases across 3 distinct farms)
    // 5. Seed ACTIVE Outbreak of Foot and Mouth Disease (FMD) in Baramati, Pune (4 cases across distinct farms)
    // Suresh Shinde (farmerIds[3]): 1 affected cattle at Malegaon
    // Tanaji Ghadge (farmerIds[4]): 1 affected cattle at Songaon
    // Nitin Jagtap (farmerIds[5]): 1 affected cattle at Kavthe
    // Rameshwar Jadhav (farmerIds[1]): 1 affected cattle at Supa
    const fmdReports = [
      { farmerIndex: 3, village: 'Malegaon', block: 'Baramati', lat: 18.1332, lng: 74.5106, animal: 'Cattle', age: 4, status: 'reviewed', symptoms: ['mouth_blisters', 'salivation', 'lameness'], onset: 2 },
      { farmerIndex: 4, village: 'Songaon', block: 'Baramati', lat: 18.1820, lng: 74.5200, animal: 'Cattle', age: 3, status: 'reviewed', symptoms: ['mouth_blisters', 'salivation', 'fever'], onset: 3 },
      { farmerIndex: 5, village: 'Kavthe', block: 'Baramati', lat: 18.1650, lng: 74.5600, animal: 'Cattle', age: 2, status: 'reviewed', symptoms: ['mouth_blisters', 'lameness'], onset: 2 },
      { farmerIndex: 1, village: 'Supa', block: 'Baramati', lat: 18.1500, lng: 74.5350, animal: 'Cattle', age: 3, status: 'reviewed', symptoms: ['mouth_blisters', 'salivation', 'fever'], onset: 2 }
    ];

    for (const fr of fmdReports) {
      const repId = farmerIds[fr.farmerIndex] || farmerIds[3];
      await db.query(`
        INSERT INTO reports (
          reporter_id, animal_type, symptoms, days_since_onset, vaccination_status,
          location, village, block, district,
          predicted_disease, disease_confidence, predicted_urgency,
          status, created_at, age_years, vet_notes, assigned_vet_id
        ) VALUES (
          $1, $2, $3, $4, 'no',
          ST_SetSRID(ST_MakePoint($5, $6), 4326), $7, $8, 'Pune',
          'foot_and_mouth', 0.94, 'critical',
          $9, NOW() - INTERVAL '2 days', $10, 'Reviewed by Jurisdictional Veterinary Officer. Ring vaccination active.', $11
        );
      `, [repId, fr.animal, fr.symptoms, fr.onset, fr.lng, fr.lat, fr.village, fr.block, fr.status, fr.age, assignedVetId]);
    }

    // Insert 1 single FMD Outbreak row for Baramati sector (4 cases, status = 'active')
    await db.query(`
      INSERT INTO outbreaks (
        disease_id, district, block, case_count, first_reported_at, status, created_at
      ) VALUES (
        $1, 'Pune', 'Baramati', 4, NOW() - INTERVAL '4 days', 'active', NOW()
      );
    `, [fmdId]);
    console.log('Seeded Active FMD Outbreak in Baramati, Pune (4 cases all reviewed by Pune vet).');

    // 6. Seed EXACTLY 2 Cases of Lumpy Skin Disease (LSD) in Haveli, Pune
    // 2 cases < 3 (NO OUTBREAK RING YET, ONLY ISOLATED PINS)
    const lsdReports = [
      {
        reporter_id: farmerIds[1] || null,
        animal: 'Cattle',
        age: 3,
        village: 'Uruli Kanchan',
        block: 'Haveli',
        lat: 18.4872,
        lng: 74.1330,
        symptoms: ['skin_nodules', 'fever', 'nasal_discharge'],
        status: 'reviewed',
        onset: 2,
        notes: 'Reviewed by Jurisdictional Veterinary Officer. Small nodular circumscribed eruptions over neck and brisket. Animal isolated.'
      },
      {
        reporter_id: farmerIds[2] || null,
        animal: 'Cattle',
        age: 4,
        village: 'Theur',
        block: 'Haveli',
        lat: 18.4980,
        lng: 74.0750,
        symptoms: ['skin_nodules', 'swelling', 'fever'],
        status: 'reviewed',
        onset: 3,
        notes: 'Reviewed by Jurisdictional Veterinary Officer. Suspected nodular dermatitis. Antiseptic applied.'
      }
    ];

    for (const lr of lsdReports) {
      await db.query(`
        INSERT INTO reports (
          reporter_id, animal_type, symptoms, days_since_onset, vaccination_status,
          location, village, block, district,
          predicted_disease, disease_confidence, predicted_urgency,
          status, created_at, age_years, vet_notes, assigned_vet_id
        ) VALUES (
          $1, $2, $3, $4, 'no',
          ST_SetSRID(ST_MakePoint($5, $6), 4326), $7, $8, 'Pune',
          'lumpy_skin_disease', 0.88, 'critical',
          $9, NOW() - INTERVAL '1 day', $10, $11, $12
        );
      `, [lr.reporter_id, lr.animal, lr.symptoms, lr.onset, lr.lng, lr.lat, lr.village, lr.block, lr.status, lr.age, lr.notes, assignedVetId]);
    }
    console.log('Seeded EXACTLY 2 isolated LSD cases in Haveli, Pune (Threshold not crossed, NO Outbreak ring yet).');

    // 7. Verify Counts
    const rCount = await db.query(`SELECT count(*)::int FROM reports;`);
    const oCount = await db.query(`SELECT count(*)::int FROM outbreaks;`);
    const lsdCount = await db.query(`SELECT count(*)::int FROM reports WHERE predicted_disease LIKE 'lumpy%';`);
    const fmdCount = await db.query(`SELECT count(*)::int FROM reports WHERE predicted_disease = 'foot_and_mouth';`);
    console.log('===========================================================');
    console.log(`VERIFICATION SUMMARY:`);
    console.log(`  - Total Reports in Database: ${rCount.rows[0].count}`);
    console.log(`  - FMD Cases (Baramati, Pune): ${fmdCount.rows[0].count} (Active Outbreak Projected)`);
    console.log(`  - LSD Cases (Haveli, Pune)  : ${lsdCount.rows[0].count} (2 Cases, Threshold 3 NOT Crossed)`);
    console.log(`  - Total Outbreaks Plotted   : ${oCount.rows[0].count}`);
    console.log('===========================================================');
    console.log('DEMO FLOW READY: Submitting 1 more LSD report in Haveli will cross the 3-case threshold and trigger the live Outbreak cluster!');
    process.exit(0);
  } catch (err) {
    console.error('Error during reset and seed:', err);
    process.exit(1);
  }
}

resetAndSeedPune();
