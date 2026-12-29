import multer from "multer";
import path from "node:path";

// Maximum permitted CSV upload size: 10 MB.
const MAX_FILE_SIZE = 10 * 1024 * 1024;

// Temporary in-memory storage.
// The financial import service will move validated files
// into private permanent storage.
const storage = multer.memoryStorage();

// Validate the uploaded file before accepting it.
function csvFileFilter(req, file, callback) {
  const extension = path.extname(file.originalname).toLowerCase();

  if (extension !== ".csv") {
    return callback(
      new Error("Invalid file type. Only CSV files are allowed."),
    );
  }

  callback(null, true);
}

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
    fields: 5,
  },
  fileFilter: csvFileFilter,
});

// Middleware for one uploaded file with field name "file".
export const uploadFinancialImport = (req, res, next) => {
  upload.single("file")(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          success: false,
          message: "CSV file must not exceed 10 MB.",
        });
      }

      if (error.code === "LIMIT_FILE_COUNT") {
        return res.status(400).json({
          success: false,
          message: "Only one CSV file can be uploaded at a time.",
        });
      }

      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    if (error) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a CSV file to upload.",
      });
    }

    next();
  });
};
