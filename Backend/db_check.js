const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://Livestock_detection_owner:npg_NHhtGqP0Ig3u@ep-cool-meadow-a51ok8jh-pooler.us-east-2.aws.neon.tech/Livestock_detection?sslmode=require',
  ssl: { rejectUnauthorized: false }
});

(async () => {
  try {
    // 1. All reports with reporter info
    console.log('=== ALL REPORTS ===');
    const r = await pool.query('SELECT id, reporter_id, herd_id, animal_id, animal_type, predicted_disease, district, village, status FROM reports ORDER BY id');
    r.rows.forEach(rep => console.log(JSON.stringify(rep)));

    // 2. Herds table
    const hCols = await pool.query(`SELECT column_name FROM information_schema.columns WHERE table_name = 'herds' ORDER BY ordinal_position`);
    console.log('\n=== HERDS COLUMNS ===');
    hCols.rows.forEach(c => console.log(c.column_name));

    const herds = await pool.query('SELECT * FROM herds ORDER BY id');
    console.log('\n=== ALL HERDS ===');
    herds.rows.forEach(h => console.log(JSON.stringify(h)));

    // 3. Animals table
    const aCols = await pool.query(`SELECT column_name FROM information_schema.columns WHERE table_name = 'animals' ORDER BY ordinal_position`);
    console.log('\n=== ANIMALS COLUMNS ===');
    aCols.rows.forEach(c => console.log(c.column_name));

    const animals = await pool.query('SELECT * FROM animals ORDER BY id');
    console.log('\n=== ALL ANIMALS ===');
    animals.rows.forEach(a => console.log(JSON.stringify(a)));

    // 4. Reports per farmer
    console.log('\n=== REPORTS PER FARMER ===');
    const perFarmer = await pool.query(`
      SELECT u.id as user_id, u.name, u.district, u.village, COUNT(r.id) as report_count
      FROM users u
      LEFT JOIN reports r ON r.reporter_id = u.id
      WHERE u.role = 'farmer'
      GROUP BY u.id, u.name, u.district, u.village
      ORDER BY report_count DESC
    `);
    perFarmer.rows.forEach(f => console.log(JSON.stringify(f)));

    // 5. Herds per farmer
    console.log('\n=== HERDS PER FARMER ===');
    const herdsPerFarmer = await pool.query(`
      SELECT u.id as user_id, u.name, COUNT(h.id) as herd_count
      FROM users u
      LEFT JOIN herds h ON h.owner_id = u.id
      WHERE u.role = 'farmer'
      GROUP BY u.id, u.name
      ORDER BY herd_count DESC
    `);
    herdsPerFarmer.rows.forEach(f => console.log(JSON.stringify(f)));

    await pool.end();
  } catch(e) {
    console.error('ERROR:', e.message);
    await pool.end();
  }
})();
