const db = require('./db');

const SEED_DISEASES = [
  {
    name: 'lumpy_virus',
    species: ['Cattle', 'Buffalo'],
    season_pattern: 'monsoon/post-monsoon',
    zoonotic: false,
    advisory_low: 'Monitor for small skin nodules and mild fever. Keep animal hydrated.',
    advisory_moderate: 'Isolate animal. Apply antiseptic spray to lesions and control vectors.',
    advisory_high: 'Urgent vet visit required. Administer supportive antipyretics and isolate herd.',
    advisory_critical: 'Immediate veterinary emergency. Full herd quarantine and ring vaccination alert.'
  },
  {
    name: 'foot_and_mouth',
    species: ['Cattle', 'Buffalo', 'Goat', 'Sheep'],
    season_pattern: 'winter/spring',
    zoonotic: false,
    advisory_low: 'Inspect mouth and hooves for early lesions. Restrict animal movement.',
    advisory_moderate: 'Wash mouth with potassium permanganate solution (0.01%) and apply boroglycerine.',
    advisory_high: 'Severe blister ulceration. Immediate isolation and veterinary antiviral protocol.',
    advisory_critical: 'Critical FMD outbreak protocol. Complete farm quarantine and notification to DVO.'
  },
  {
    name: 'pneumonia',
    species: ['Cattle', 'Buffalo', 'Goat', 'Sheep'],
    season_pattern: 'winter/weather-transition',
    zoonotic: false,
    advisory_low: 'Provide warm, well-ventilated dry bedding and fresh water.',
    advisory_moderate: 'Consult vet for broad-spectrum antibiotics and respiratory decongestants.',
    advisory_high: 'High respiratory distress. Immediate veterinary antimicrobial intervention.',
    advisory_critical: 'Severe pulmonary consolidation. Emergency respiratory stabilization.'
  },
  {
    name: 'anthrax',
    species: ['Cattle', 'Buffalo', 'Goat', 'Sheep'],
    season_pattern: 'summer/drought-break',
    zoonotic: true,
    advisory_low: 'Uncommon in low grade. Contact authorities immediately.',
    advisory_moderate: 'Strict biosecurity. Do not open carcass if death occurs.',
    advisory_high: 'Emergency: Highly infectious zoonosis. Deep burial in lime required.',
    advisory_critical: 'National notifiable emergency. Immediate containment and human health alert.'
  },
  {
    name: 'blackleg',
    species: ['Cattle', 'Sheep'],
    season_pattern: 'monsoon/rainy',
    zoonotic: false,
    advisory_low: 'Inspect for crepitant muscular swelling in thigh/shoulder.',
    advisory_moderate: 'Immediate high-dose penicillin therapy under veterinary care.',
    advisory_high: 'Severe muscle necrosis. Urgent antibiotic administration and carcass disposal.',
    advisory_critical: 'Acute toxemia. Urgent veterinary response to save remaining herd.'
  },
  {
    name: 'mastitis',
    species: ['Cattle', 'Buffalo', 'Goat'],
    season_pattern: 'lactation/year-round',
    zoonotic: false,
    advisory_low: 'Perform California Mastitis Test (CMT). Improve milking hygiene.',
    advisory_moderate: 'Intramammary infusions and anti-inflammatory therapy.',
    advisory_high: 'Systemic involvement with high fever. Injectable antibiotics required.',
    advisory_critical: 'Gangrenous mastitis risk. Urgent surgical/intensive veterinary care.'
  },
  {
    name: 'enteritis',
    species: ['Cattle', 'Buffalo', 'Goat', 'Sheep'],
    season_pattern: 'monsoon/contaminated-feed',
    zoonotic: false,
    advisory_low: 'Provide oral rehydration salts (ORS) and clean water.',
    advisory_moderate: 'Administer gut protectants and electrolyte fluids.',
    advisory_high: 'Severe dehydration. Intravenous fluid resuscitation and antimicrobials.',
    advisory_critical: 'Hypovolemic shock risk. Emergency IV fluid therapy.'
  }
];

async function seedDiseases() {
  console.log('Seeding diseases table in Neon PostgreSQL...');
  
  for (const d of SEED_DISEASES) {
    const query = `
      INSERT INTO diseases (name, species, season_pattern, zoonotic, advisory_low, advisory_moderate, advisory_high, advisory_critical)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT DO NOTHING;
    `;
    await db.query(query, [
      d.name,
      d.species,
      d.season_pattern,
      d.zoonotic,
      d.advisory_low,
      d.advisory_moderate,
      d.advisory_high,
      d.advisory_critical
    ]);
  }

  const { rows } = await db.query('SELECT id, name, species, zoonotic FROM diseases ORDER BY id;');
  console.log(`Successfully seeded ${rows.length} diseases:`);
  console.table(rows);

  await db.pool.end();
}

if (require.main === module) {
  seedDiseases().catch(err => {
    console.error('Seeding error:', err);
    process.exit(1);
  });
}

module.exports = seedDiseases;
