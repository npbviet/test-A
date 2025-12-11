// controllers/AuthController.ts
import { Request, Response } from "express";
import axios from "axios";
import { TokenModel } from "../models/TokenModel";

const APP_ID = process.env.META_APP_ID!;
const APP_SECRET = process.env.META_APP_SECRET!;

export class AuthController {
  /**
   * Xử lý Facebook OAuth callback
   */
  static async handleCallback(req: Request, res: Response): Promise<void> {
    const { code, error } = req.query;

    const baseUrl =
      process.env.BASE_URL ||
      `${req.protocol}://${req.get("host")}` ||
      "http://localhost:3001";
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
    const REDIRECT_URI = `${baseUrl}/api/auth`;

    if (error) {
      res.redirect(`${frontendUrl}/login?error=${error}`);
      return;
    }

    if (!code) {
      res.redirect(`${frontendUrl}/login?error=no_code`);
      return;
    }

    if (!APP_ID) {
      console.error("Missing META_APP_ID in environment variables");
      res.redirect(`${frontendUrl}/login?error=missing_app_id`);
      return;
    }

    if (!APP_SECRET) {
      console.error("Missing META_APP_SECRET in environment variables");
      res.redirect(`${frontendUrl}/login?error=missing_app_secret`);
      return;
    }

    try {
      // Bước 1: Đổi code lấy user access token
      const tokenResponse = await axios.get(
        `https://graph.facebook.com/v20.0/oauth/access_token`,
        {
          params: {
            client_id: APP_ID,
            redirect_uri: REDIRECT_URI,
            client_secret: APP_SECRET,
            code: code,
          },
        }
      );

      const userAccessToken = tokenResponse.data.access_token;

      if (!userAccessToken) {
        res.redirect(`${frontendUrl}/login?error=no_token`);
        return;
      }

      // Bước 2: Lấy token dài hạn (long-lived token)
      const longLived = await axios.get(
        `https://graph.facebook.com/v20.0/oauth/access_token`,
        {
          params: {
            grant_type: "fb_exchange_token",
            client_id: APP_ID,
            client_secret: APP_SECRET,
            fb_exchange_token: userAccessToken,
          },
        }
      );

      const longLivedToken = longLived.data.access_token;

      // Bước 3: Lấy thông tin user
      const userInfo = await axios.get(`https://graph.facebook.com/v20.0/me`, {
        params: {
          access_token: longLivedToken,
          fields: "id,name,email",
        },
      });

      // Bước 4: Lấy danh sách Page + Page Token vĩnh viễn
      const pagesResponse = await axios.get(
        `https://graph.facebook.com/v20.0/me/accounts`,
        {
          params: {
            access_token: longLivedToken,
          },
        }
      );

      const pages = pagesResponse.data.data;

      if (!pages || pages.length === 0) {
        res.redirect(`${frontendUrl}/login?error=no_page`);
        return;
      }

      // Lấy Page đầu tiên (có thể mở rộng để cho user chọn sau)
      const page = pages[0];

      // Lưu vào MySQL (có error handling riêng, không làm gián đoạn flow)
      const userId = userInfo.data.id;
      try {
        console.log("[Auth] Đang lưu token vào database...");
        await TokenModel.saveToken(
          userId,
          page.id,
          page.access_token,
          page.name
        );
        console.log("[Auth] Đã lưu token thành công!");
      } catch (dbError) {
        // Log lỗi nhưng không throw để không làm gián đoạn flow
        console.error("[Auth] Database save error (non-blocking):", dbError);
      }

      // Set cookie với thông tin page
      res.cookie("fb_page_id", page.id, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 30, // 30 days
      });

      res.cookie("fb_user_id", userId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 30,
      });

      res.redirect(`${frontendUrl}/create-post?success=1`);
    } catch (err: unknown) {
      const error = err as {
        response?: {
          data?: { error?: { message?: string; type?: string; code?: number } };
        };
        message?: string;
      };

      // Log chi tiết lỗi để debug
      console.error("=== Facebook OAuth Error ===");
      console.error("Error message:", error.message);
      console.error("Error response:", error.response?.data);
      console.error("Full error:", err);

      // Lấy thông tin lỗi từ Facebook API
      const fbError = error.response?.data?.error;
      let errorMessage = "server_error";

      if (fbError) {
        errorMessage =
          fbError.message || `Facebook API Error: ${fbError.type || "Unknown"}`;
        console.error("Facebook API Error Type:", fbError.type);
        console.error("Facebook API Error Code:", fbError.code);
      } else if (error.message) {
        errorMessage = error.message;
      }

      res.redirect(
        `${frontendUrl}/login?error=${encodeURIComponent(errorMessage)}`
      );
    }
  }
}

