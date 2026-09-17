const { Pool } = require('pg');
const { validateInaphTag } = require('./utils/tagValidator');

const pool = new Pool({
  connectionString: 'postgresql://Livestock_detection_owner:npg_NHhtGqP0Ig3u@ep-cool-meadow-a51ok8jh-pooler.us-east-2.aws.neon.tech/Livestock_detection?sslmode=require',
  ssl: { rejectUnauthorized: false }
});

function generateValidInaphTag(seedNum) {
  for (let d = 0; d < 10; d++) {
    const candidate = `${seedNum}${d}`;
    const res = validateInaphTag(candidate);
    if (res.isValid) {
      // IN DB, tag_id stores the 12-digit clean string without spaces (e.g. "100294810203")
      return candidate;
    }
  }
  return null;
}

async function seed() {
  try {
    console.log('--- Cleaning Up Partial Data & Seeding Distinct Herds ---');

    // Clean up partial runs
    await pool.query('DELETE FROM vaccinations WHERE administered_by = \'Dr. Official Vet\'');
    await pool.query('DELETE FROM animals');
    await pool.query('DELETE FROM herds');
    await pool.query('UPDATE reports SET herd_id = NULL, animal_id = NULL');

    // 1. Get all farmers
    const farmersRes = await pool.query(`
      SELECT id, name, email, phone, district, block, village
      FROM users
      WHERE role = 'farmer'
      ORDER BY id
    `);
    const farmers = farmersRes.rows;
    console.log(`Found ${farmers.length} farmers.`);

    let tagSeed = 10029481000;

    // Define custom herd profiles per farmer
    const farmerHerdProfiles = {
      49: { // Dnyaneshwar Shinde (Wagholi Dairy Farm)
        animal_type: 'Cattle & Buffalo',
        animal_count: 8,
        village: 'Wagholi',
        block: 'Haveli',
        district: 'Pune',
        lat: 18.5793,
        lng: 73.9814,
        animals: [
          { species: 'Cattle', age: 3.5, name: 'Gir Cow (Gauri)', vaccines: ['FMD Raksha-Ovac', 'LSD Lumpi-ProVacInd'] },
          { species: 'Cattle', age: 4.0, name: 'Sahiwal Cow (Lakshmi)', vaccines: ['FMD Raksha-Ovac'] },
          { species: 'Buffalo', age: 5.0, name: 'Murrah Buffalo (Kali)', vaccines: ['HS-BQ Combined'] },
          { species: 'Goat', age: 2.0, name: 'Osmanabadi Goat', vaccines: ['PPR Vaccine'] }
        ]
      },
      48: { // Rameshwar Jadhav (Shivaji Dairy Farm)
        animal_type: 'Cattle',
        animal_count: 6,
        village: 'Uruli Kanchan',
        block: 'Haveli',
        district: 'Pune',
        lat: 18.4883,
        lng: 74.1337,
        animals: [
          { species: 'Cattle', age: 3.0, name: 'HF Crossbred Cow', vaccines: ['FMD Raksha-Ovac', 'Brucellosis S19'] },
          { species: 'Cattle', age: 4.5, name: 'Gir Cow (Radha)', vaccines: ['FMD Raksha-Ovac'] },
          { species: 'Cattle', age: 2.5, name: 'Jersey Cross Cow', vaccines: ['LSD Lumpi-ProVacInd'] }
        ]
      },
      54: { // Suresh Shinde (Malegaon Dairy Producer)
        animal_type: 'Cattle',
        animal_count: 5,
        village: 'Malegaon',
        block: 'Baramati',
        district: 'Pune',
        lat: 18.1517,
        lng: 74.5772,
        animals: [
          { species: 'Cattle', age: 4.0, name: 'Dangi Cow', vaccines: ['FMD Raksha-Ovac'] },
          { species: 'Cattle', age: 3.0, name: 'Khillari Bull', vaccines: ['FMD Raksha-Ovac', 'Anthrax Spore'] }
        ]
      },
      55: { // Tanaji Ghadge (Songaon Dairy Farm)
        animal_type: 'Cattle',
        animal_count: 7,
        village: 'Songaon',
        block: 'Baramati',
        district: 'Pune',
        lat: 18.1250,
        lng: 74.6210,
        animals: [
          { species: 'Cattle', age: 3.5, name: 'Deoni Cow', vaccines: ['FMD Raksha-Ovac'] },
          { species: 'Buffalo', age: 4.0, name: 'Pandharpuri Buffalo', vaccines: ['HS-BQ Combined'] }
        ]
      },
      56: { // Nitin Jagtap (Kavthe Agro Unit)
        animal_type: 'Cattle',
        animal_count: 4,
        village: 'Kavthe',
        block: 'Baramati',
        district: 'Pune',
        lat: 18.1890,
        lng: 74.5120,
        animals: [
          { species: 'Cattle', age: 3.0, name: 'Gir Cross Cow', vaccines: ['FMD Raksha-Ovac'] },
          { species: 'Sheep', age: 2.0, name: 'Deccani Sheep', vaccines: ['PPR Vaccine'] }
        ]
      },
      53: { // Popat Patil (Theur Agro Unit)
        animal_type: 'Cattle',
        animal_count: 5,
        village: 'Theur',
        block: 'Haveli',
        district: 'Pune',
        lat: 18.5284,
        lng: 74.0489,
        animals: [
          { species: 'Cattle', age: 4.0, name: 'Red Sindhi Cow', vaccines: ['FMD Raksha-Ovac', 'LSD Lumpi-ProVacInd'] }
        ]
      },
      9: { // Tukaram G. Shinde
        animal_type: 'Cattle',
        animal_count: 4,
        village: 'Khadakwasla',
        block: 'Haveli',
        district: 'Pune',
        lat: 18.4382,
        lng: 73.7645,
        animals: [
          { species: 'Cattle', age: 3.5, name: 'Gir Cow (Gauri)', vaccines: ['FMD Raksha-Ovac'] },
          { species: 'Cattle', age: 2.5, name: 'Khillari Calf', vaccines: ['FMD Raksha-Ovac'] }
        ]
      },
      31: { // Debabrata Mondal (Bally Dairy Farm)
        animal_type: 'Cattle & Buffalo',
        animal_count: 6,
        village: 'Bally',
        block: 'Bally',
        district: 'Howrah',
        lat: 22.6517,
        lng: 88.3444,
        animals: [
          { species: 'Cattle', age: 3.0, name: 'Siri Crossbred', vaccines: ['FMD Raksha-Ovac'] },
          { species: 'Buffalo', age: 4.5, name: 'Murrah Buffalo', vaccines: ['HS-BQ Combined'] }
        ]
      },
      50: { // Rameshwar Gaikwad (Sangamner Livestock)
        animal_type: 'Cattle',
        animal_count: 5,
        village: 'Sangamner',
        block: 'Sangamner',
        district: 'Ahmednagar',
        lat: 19.5750,
        lng: 74.2140,
        animals: [
          { species: 'Cattle', age: 3.5, name: 'Dangi Cow', vaccines: ['FMD Raksha-Ovac'] }
        ]
      }
    };

    for (const farmer of farmers) {
      const profile = farmerHerdProfiles[farmer.id] || {
        animal_type: 'Cattle',
        animal_count: 3,
        village: farmer.village || 'Central Village',
        block: farmer.block || 'Taluka Block',
        district: farmer.district || 'Pune',
        lat: 18.5204,
        lng: 73.8567,
        animals: [
          { species: 'Cattle', age: 3.0, name: 'Desi Cow', vaccines: ['FMD Raksha-Ovac'] }
        ]
      };

      // 1. Insert herd
      const herdInsert = await pool.query(`
        INSERT INTO herds (owner_id, animal_type, animal_count, village, block, district, location)
        VALUES ($1, $2, $3, $4, $5, $6, ST_SetSRID(ST_MakePoint($7, $8), 4326))
        RETURNING id
      `, [
        farmer.id,
        profile.animal_type,
        profile.animal_count,
        profile.village,
        profile.block,
        profile.district,
        profile.lng,
        profile.lat
      ]);
      const herdId = herdInsert.rows[0].id;
      console.log(`Created Herd ${herdId} for Farmer ${farmer.id} (${farmer.name})`);

      // 2. Insert animals for this herd
      const createdAnimals = [];
      for (const a of profile.animals) {
        tagSeed += 1;
        const inaphTag = generateValidInaphTag(tagSeed);

        const aRes = await pool.query(`
          INSERT INTO animals (herd_id, tag_id, species, age_years)
          VALUES ($1, $2, $3, $4)
          RETURNING id, tag_id
        `, [herdId, inaphTag, a.species, a.age]);
        const animalId = aRes.rows[0].id;
        createdAnimals.push({ id: animalId, tag_id: inaphTag, species: a.species });

        // Add vaccination records
        for (const vName of a.vaccines) {
          await pool.query(`
            INSERT INTO vaccinations (animal_id, vaccine_name, date_given, next_due_date, administered_by)
            VALUES ($1, $2, '2026-02-15', '2026-08-15', 'Dr. Official Vet')
          `, [animalId, vName]);
        }
      }

      // 3. Link this farmer's existing reports to this herd and one of their animals
      if (createdAnimals.length > 0) {
        const primaryAnimal = createdAnimals[0];
        const updatedReports = await pool.query(`
          UPDATE reports
          SET herd_id = $1, animal_id = $2
          WHERE reporter_id = $3 AND (herd_id IS NULL OR animal_id IS NULL)
          RETURNING id
        `, [herdId, primaryAnimal.id, farmer.id]);
        if (updatedReports.rows.length > 0) {
          console.log(`  Linked ${updatedReports.rows.length} reports to Herd ${herdId}, Animal ${primaryAnimal.id} (${primaryAnimal.tag_id})`);
        }
      }
    }

    console.log('--- Seeding Completed Successfully! ---');
    await pool.end();
  } catch (err) {
    console.error('Seeding error:', err);
    await pool.end();
  }
}

seed();
