
async function sendFarmerAdvisorySms({ phone, reportId, disease, advisory, farmerName }) {
  const cleanPhone = phone || '+91 98000 00000';
  const recipient = farmerName || 'Livestock Owner';
  const diseaseLabel = disease || 'Suspected Health Issue';
  const message = `PashuSwasthya Alert: Dear ${recipient}, your animal report #${reportId || 'MH-CASE'} for ${diseaseLabel} has been reviewed by your veterinary officer. Advisory: ${advisory || 'Please isolate the animal and follow prescribed treatment.'}`;

  console.log(`\n======================================================`);
  console.log(`[SMS Gateway (Mock)] 📲 DISPATCHING ADVISORY SMS`);
  console.log(`To: ${cleanPhone} (${recipient})`);
  console.log(`Content: ${message}`);
  console.log(`======================================================\n`);

  return {
    success: true,
    message: `Advisory SMS dispatched to ${cleanPhone}`,
    dispatched_at: new Date().toISOString()
  };
}

async function sendOutbreakContainmentBroadcast({ outbreakId, disease, district, block, radiusKm = 5, estimatedRecipients = 250, stage = 'declare' }) {
  const area = `${block ? block + ', ' : ''}${district || 'Jurisdiction'}`;
  let message;
  let label = 'CONTAINMENT ALERT';

  if (stage === 'vaccinate') {
    label = 'RING VACCINATION DRIVE';
    message = `[PashuRaksha 1962] RING VACCINATION DRIVE: Mobile veterinary squads deployed across ${area}. Free mandatory ring vaccination active within ${radiusKm}km perimeter. Keep herds ready for immunization.`;
  } else if (stage === 'resolved' || stage === 'quarantine_lifted') {
    label = 'QUARANTINE LIFTED';
    message = `[PashuRaksha 1962] QUARANTINE LIFTED: Epizootic ${disease || 'cluster'} in ${area} resolved. Active transit cordon lifted. 21-day sentinel surveillance active. Maintain routine biosecurity.`;
  } else {
    label = 'EMERGENCY CONTAINMENT ALERT';
    message = `[PashuRaksha 1962] EMERGENCY EPIZOOTIC ALERT: Active ${disease || 'disease'} cluster confirmed in ${area}. Strict ${radiusKm}km quarantine ring enforced. Cordon animal movement & report symptoms to 1962 immediately.`;
  }

  console.log(`\n======================================================`);
  console.log(`[SMS Gateway (Mock)] 🚨 BROADCASTING ${label}`);
  console.log(`Outbreak ID: ${outbreakId || 'OB-ACTIVE'}`);
  console.log(`Target Area: ${area} (${radiusKm}km buffer)`);
  console.log(`Stage: ${stage}`);
  console.log(`Recipients Reached: ~${estimatedRecipients} registered farmers`);
  console.log(`Content: ${message}`);
  console.log(`======================================================\n`);

  return {
    success: true,
    message: `${label} dispatched to ~${estimatedRecipients} farmers within ${radiusKm}km zone.`,
    outbreak_id: outbreakId,
    stage,
    recipients_count: estimatedRecipients,
    dispatched_at: new Date().toISOString()
  };
}

module.exports = {
  sendFarmerAdvisorySms,
  sendOutbreakContainmentBroadcast
};
