const cloudinary = require('cloudinary').v2;

// Configure Cloudinary from environment variables
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true
});

/**
 * Uploads an image (Buffer, base64 data URI, or raw base64) to Cloudinary.
 * Fails gracefully: returns secure_url string on success, or null on error.
 * 
 * @param {Buffer|string} image - The image Buffer or base64 string
 * @param {string} [folder='pashuraksha_reports'] - Cloudinary folder name
 * @returns {Promise<string|null>} - Returns uploaded secure_url or null
 */
async function uploadImage(image, folder = 'pashuraksha_reports') {
  if (!image) return null;

  // Verify Cloudinary configuration
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    console.warn('[Cloudinary Service] Missing Cloudinary credentials in .env. Skipping photo upload.');
    return null;
  }

  try {
    let uploadTarget = image;

    if (Buffer.isBuffer(image)) {
      uploadTarget = `data:image/png;base64,${image.toString('base64')}`;
    } else if (typeof image === 'string' && !image.startsWith('data:')) {
      uploadTarget = `data:image/png;base64,${image}`;
    }

    const result = await cloudinary.uploader.upload(uploadTarget, {
      folder,
      resource_type: 'image',
      overwrite: true
    });

    return result.secure_url || null;
  } catch (error) {
    console.warn(`[Cloudinary Service] Upload failed (failing gracefully): ${error.message}`);
    return null;
  }
}

module.exports = {
  uploadImage,
  cloudinary
};
