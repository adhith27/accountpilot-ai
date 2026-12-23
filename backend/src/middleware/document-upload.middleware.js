import multer from "multer";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
]);

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },

  fileFilter(req, file, callback) {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return callback(
        new Error("Only PDF, JPG, JPEG and PNG files are allowed."),
      );
    }

    callback(null, true);
  },
});

export function uploadSingleDocument(req, res, next) {
  upload.single("file")(req, res, (error) => {
    if (!error) {
      return next();
    }

    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({
          success: false,
          message: "File size cannot exceed 10 MB.",
        });
      }

      return res.status(400).json({
        success: false,
        message: "Invalid file upload.",
      });
    }

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to process uploaded file.",
    });
  });
}
