
function validateInaphTag(tag) {
  if (tag === undefined || tag === null || (typeof tag === 'string' && tag.trim() === '')) {
    return {
      isValid: false,
      reason: 'Tag must be a non-empty string or number'
    };
  }

  const cleanTag = String(tag).trim().replace(/[\s-]/g, '');

  if (!/^\d+$/.test(cleanTag)) {
    return {
      isValid: false,
      reason: 'Tag must contain only numeric digits'
    };
  }

  if (cleanTag.length !== 12) {
    return {
      isValid: false,
      reason: `Tag must contain exactly 12 numeric digits (got ${cleanTag.length})`
    };
  }

  if (/^(\d)\1{11}$/.test(cleanTag)) {
    return {
      isValid: false,
      reason: 'Invalid tag: Repeating dummy numbers are not permitted'
    };
  }

  let sum = 0;
  for (let i = 0; i < 12; i++) {
    let digit = parseInt(cleanTag.charAt(i), 10);
    if ((11 - i) % 2 === 1) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
  }

  if (sum % 10 !== 0) {
    return {
      isValid: false,
      reason: 'Checksum verification failed: Invalid INAPH tag check-digit'
    };
  }

  return {
    isValid: true,
    formatted: `${cleanTag.slice(0, 4)} ${cleanTag.slice(4, 8)} ${cleanTag.slice(8, 12)}`,
    prefix: cleanTag.slice(0, 2),
    serial: cleanTag.slice(2, 11),
    checkDigit: cleanTag.slice(11)
  };
}

module.exports = {
  validateInaphTag
};
