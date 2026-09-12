const cloudinary = require('cloudinary').v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true
});

async function uploadImage(image, folder = 'pashuraksha_reports') {
  if (!image) return null;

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
      overwrite: true,
      timeout: 6000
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
