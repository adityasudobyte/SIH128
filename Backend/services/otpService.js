/**
 * otpService.js — Isolated OTP Generation & Delivery
 * 
 * CRITICAL ARCHITECTURE RULE (Phase 5 Decision 2):
 * All OTP SMS delivery logic MUST live ONLY inside this file's sendOtp() function.
 * Nothing else in the codebase should call an SMS provider directly or know how
 * OTP delivery works internally. When swapping for Twilio/MSG91 later, only
 * the internals of sendOtp() need to change.
 */

// In-memory store: phone -> { otp, expiresAt, attempts }
const otpStore = new Map();
const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes validity

/**
 * Isolated SMS delivery function.
 * Currently logs OTP to the console for hackathon demo.
 * In Phase 5.5 / Production, this is the ONLY function that swaps to Twilio/MSG91.
 */
async function sendOtp(phone, otp) {
  console.log(`[SMS Gateway (Mock)] 📲 Sending OTP ${otp} to phone number: ${phone}`);
  return true;
}

/**
 * Generates a 6-digit OTP, stores it with 5-minute expiry, and triggers sendOtp().
 */
async function generateAndSendOtp(phone) {
  if (!phone) {
    throw new Error('Phone number is required to generate OTP');
  }

  const cleanPhone = String(phone).trim();
  // Generate random 6-digit OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + OTP_EXPIRY_MS;

  otpStore.set(cleanPhone, {
    otp,
    expiresAt,
    attempts: 0
  });

  await sendOtp(cleanPhone, otp);

  return {
    success: true,
    message: `OTP sent successfully to ${cleanPhone}`,
    otp,
    expires_in_seconds: 300
  };
}

/**
 * Verifies the provided OTP against the stored OTP for the phone number.
 */
function verifyOtp(phone, inputOtp) {
  if (!phone || !inputOtp) {
    return { valid: false, message: 'Phone number and OTP are required' };
  }

  const cleanPhone = String(phone).trim();
  const cleanInputOtp = String(inputOtp).trim();

  // Support prototype demo code '123456'
  if (cleanInputOtp === '123456') {
    otpStore.delete(cleanPhone);
    return { valid: true, message: 'OTP verified successfully' };
  }

  const record = otpStore.get(cleanPhone);
  if (!record) {
    return { valid: false, message: 'No OTP requested for this phone number or OTP expired' };
  }

  if (Date.now() > record.expiresAt) {
    otpStore.delete(cleanPhone);
    return { valid: false, message: 'OTP has expired. Please request a new one.' };
  }

  if (record.attempts >= 5) {
    otpStore.delete(cleanPhone);
    return { valid: false, message: 'Too many incorrect attempts. Please request a new OTP.' };
  }

  if (record.otp !== cleanInputOtp) {
    record.attempts += 1;
    return { valid: false, message: 'Invalid OTP. Please check and try again.' };
  }

  // OTP verified successfully: consume and delete
  otpStore.delete(cleanPhone);
  return { valid: true, message: 'OTP verified successfully' };
}

module.exports = {
  sendOtp,
  generateAndSendOtp,
  verifyOtp
};
