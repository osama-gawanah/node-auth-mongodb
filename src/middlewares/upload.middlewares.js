import multer from "multer";
import path from "path";
import { ApiError } from "../utils/ApiError.js";

// Configure storage for different file types
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Create different folders based on file type
    let uploadPath = "uploads/";
    
    if (file.fieldname === "icon") {
      uploadPath += "icons/";
    } else if (file.fieldname === "component") {
      uploadPath += "components/";
    } else {
      uploadPath += "general/";
    }
    
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    // Generate unique filename
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + "-" + uniqueSuffix + ext);
  },
});

// File filter function
const fileFilter = (req, file, cb) => {
  // Allow specific file types
  const allowedTypes = {
    icon: ["image/jpeg", "image/jpg", "image/png", "image/gif", "image/svg+xml"],
    component: ["text/javascript", "text/typescript", "text/plain", "application/json"],
    general: ["image/jpeg", "image/jpg", "image/png", "image/gif", "text/plain", "application/json"]
  };

  const allowedMimes = allowedTypes[file.fieldname] || allowedTypes.general;
  
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new ApiError(400, `File type not allowed for ${file.fieldname}`), false);
  }
};

// Configure multer
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
});

// Middleware for single file upload
export const uploadSingle = (fieldName) => {
  return upload.single(fieldName);
};

// Middleware for multiple files upload
export const uploadMultiple = (fieldName, maxCount = 5) => {
  return upload.array(fieldName, maxCount);
};

// Middleware for multiple fields
export const uploadFields = (fields) => {
  return upload.fields(fields);
};

// Specific middleware for component uploads
export const uploadComponentFiles = uploadFields([
  { name: "icon", maxCount: 1 },
  { name: "component", maxCount: 10 },
  { name: "attachments", maxCount: 5 }
]);

export default upload;
