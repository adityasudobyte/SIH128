/**
 * notificationService.js — Isolated SMS & Advisory Notification Delivery
 * 
 * Provides mock delivery and console logging for hackathon/prototype demo.
 * Easily swapped for real SMS gateways (Twilio, MSG91, Fast2SMS) in production.
 */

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

async function sendOutbreakContainmentBroadcast({ outbreakId, disease, district, block, radiusKm = 5, estimatedRecipients = 250 }) {
  const area = `${block ? block + ', ' : ''}${district || 'Jurisdiction'}`;
  const message = `EMERGENCY EPIDEMIC ALERT: Active ${disease || 'disease'} cluster detected in ${area}. Containment buffer: ${radiusKm}km ring. All farmers must quarantine symptomatic animals immediately.`;

  console.log(`\n======================================================`);
  console.log(`[SMS Gateway (Mock)] 🚨 BROADCASTING CONTAINMENT ALERT`);
  console.log(`Outbreak ID: ${outbreakId || 'OB-ACTIVE'}`);
  console.log(`Target Area: ${area} (${radiusKm}km buffer)`);
  console.log(`Recipients Reached: ~${estimatedRecipients} registered farmers`);
  console.log(`Content: ${message}`);
  console.log(`======================================================\n`);

  return {
    success: true,
    message: `Containment SMS broadcast dispatched to ~${estimatedRecipients} farmers within ${radiusKm}km zone.`,
    outbreak_id: outbreakId,
    recipients_count: estimatedRecipients,
    dispatched_at: new Date().toISOString()
  };
}

module.exports = {
  sendFarmerAdvisorySms,
  sendOutbreakContainmentBroadcast
};
