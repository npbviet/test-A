// routes/uploadRoutes.ts
import { Router, type Router as RouterType } from "express";
import multer from "multer";
import { UploadController } from "../controllers/UploadController";

const router: RouterType = Router();

// Configure multer
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Only accept images
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Chỉ chấp nhận file hình ảnh"));
    }
  },
});

router.post("/image", upload.single("image"), UploadController.uploadImage);

export default router;

