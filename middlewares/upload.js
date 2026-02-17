const multer = require('multer');

/**
 * Multer configuration for file uploads
 * - Memory storage (buffer-based for GridFS streaming)
 * - Image-only filter (jpeg, jpg, png, gif, webp, heic, heif)
 * - 5MB file size limit
 */

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif|webp|heic|heif/;
  const extname = allowedTypes.test(file.originalname.toLowerCase().split('.').pop());
  const mimetype = allowedTypes.test(file.mimetype) ||
    file.mimetype === 'image/heic' ||
    file.mimetype === 'image/heif';

  if (extname || mimetype) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed (jpeg, jpg, png, gif, webp, heic, heif)'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
});

module.exports = upload;
