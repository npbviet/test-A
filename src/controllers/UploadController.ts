// controllers/UploadController.ts
import { Request, Response } from "express";
import axios from "axios";
import FormData from "form-data";
import { Readable } from "stream";
import { TokenModel } from "../models/TokenModel";

export class UploadController {
  /**
   * Upload ảnh lên Facebook và trả về photo_id
   */
  static async uploadImage(req: Request, res: Response): Promise<void> {
    try {
      console.log("[Upload] Request received");
      console.log("[Upload] Cookies:", req.cookies);
      console.log("[Upload] File:", req.file ? "Present" : "Missing");

      const pageId = req.cookies.fb_page_id;
      const userId = req.cookies.fb_user_id;

      console.log("[Upload] PageId:", pageId, "UserId:", userId);

      if (!pageId || !userId) {
        console.log("[Upload] Missing cookies");
        res.status(401).json({
          success: false,
          error: "Chưa đăng nhập. Vui lòng đăng nhập lại.",
        });
        return;
      }

      // Kiểm tra file
      if (!req.file) {
        console.log("[Upload] No file uploaded");
        res.status(400).json({
          success: false,
          error: "Không có file được upload",
        });
        return;
      }

      // Lấy token từ database
      console.log("[Upload] Fetching token from database for pageId:", pageId);
      const tokenData = await TokenModel.getToken(pageId);
      console.log("[Upload] Token data:", tokenData ? "Found" : "Not found");

      if (!tokenData) {
        console.log("[Upload] Token not found in database");
        res.status(404).json({
          success: false,
          error: "Không tìm thấy thông tin Page. Vui lòng đăng nhập lại.",
        });
        return;
      }

      if (tokenData.userId !== userId) {
        res.status(403).json({
          success: false,
          error: "Không có quyền truy cập Page này",
        });
        return;
      }

      const { pageAccessToken } = tokenData;

      if (!pageAccessToken) {
        res.status(401).json({
          success: false,
          error: "Token không hợp lệ. Vui lòng đăng nhập lại.",
        });
        return;
      }

      // Upload ảnh lên Facebook
      try {
        const formData = new FormData();
        // Create a stream from buffer
        const stream = Readable.from(req.file.buffer);
        formData.append("source", stream, {
          filename: req.file.originalname || "image.jpg",
          contentType: req.file.mimetype || "image/jpeg",
        });
        formData.append("published", "false"); // Chưa publish, chỉ upload

        const fbResponse = await axios.post(
          `https://graph.facebook.com/v20.0/${pageId}/photos`,
          formData,
          {
            params: { access_token: pageAccessToken },
            headers: {
              ...formData.getHeaders(),
            },
          }
        );

        res.json({
          success: true,
          photoId: fbResponse.data.id,
          message: "Upload ảnh thành công",
        });
      } catch (fbError: any) {
        console.error("Facebook upload error:", fbError.response?.data || fbError);
        const errorMessage =
          fbError.response?.data?.error?.message ||
          "Lỗi khi upload ảnh lên Facebook";
        res.status(500).json({
          success: false,
          error: errorMessage,
        });
      }
    } catch (error: any) {
      console.error("Upload image error:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Đã xảy ra lỗi khi upload ảnh",
      });
    }
  }
}

