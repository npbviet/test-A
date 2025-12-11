// controllers/PostController.ts
import { Request, Response } from "express";
import { GoogleGenerativeAI } from "@google/generative-ai";
import axios from "axios";
import { TokenModel } from "../models/TokenModel";
import { PostModel } from "../models/PostModel";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const modelName = "gemini-2.5-flash";

export class PostController {
  /**
   * Kiểm tra trạng thái authentication
   */
  static async checkAuth(req: Request, res: Response): Promise<void> {
    try {
      const pageId = req.cookies.fb_page_id;
      const userId = req.cookies.fb_user_id;

      if (!pageId || !userId) {
        res.status(401).json({ authenticated: false });
        return;
      }

      // Lấy dữ liệu từ MySQL
      const tokenData = await TokenModel.getToken(pageId);

      if (!tokenData) {
        res.status(401).json({ authenticated: false });
        return;
      }

      // Kiểm tra userId có khớp không (chống giả mạo)
      if (tokenData.userId !== userId) {
        res.status(401).json({ authenticated: false });
        return;
      }

      // Thành công → trả về thông tin page
      res.json({
        authenticated: true,
        pageId: tokenData.pageId,
        pageName: tokenData.pageName,
        userId: tokenData.userId,
        pageAccessToken: tokenData.pageAccessToken, // có thể trả về nếu cần
      });
    } catch (error: any) {
      console.error("Check auth error:", error.message || error);
      res.status(500).json({
        authenticated: false,
        error: error.message,
      });
    }
  }

  /**
   * Đăng xuất: xóa cookie đăng nhập phía server
   */
  static async logout(_: Request, res: Response): Promise<void> {
    try {
      // Xóa các cookie httpOnly trên backend
      res.cookie("fb_page_id", "", { expires: new Date(0), httpOnly: true });
      res.cookie("fb_user_id", "", { expires: new Date(0), httpOnly: true });
      res.cookie("fb_access_token", "", {
        expires: new Date(0),
        httpOnly: true,
      });

      res.json({ success: true });
    } catch (error: any) {
      console.error("Logout error:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Đăng xuất thất bại",
      });
    }
  }

  /**
   * Tạo hình ảnh từ nội dung cuối cùng (mock Gemini)
   * Trả về 2 ảnh base64/svg để hiển thị nhanh.
   */
  static async generateImage(req: Request, res: Response): Promise<void> {
    try {
      const { prompt } = req.body || {};
      if (!prompt || !prompt.trim()) {
        res.status(400).json({ success: false, error: "Thiếu nội dung mô tả" });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res
          .status(500)
          .json({ success: false, error: "Chưa cấu hình GEMINI_API_KEY" });
        return;
      }

      const model = genAI.getGenerativeModel({
        model: "gemini-2.5-flash-image",
      });

      const result = await model.generateContent([
        "Hãy tạo cho tôi 2 bức ảnh theo mô tả sau (trả về đúng 2 ảnh, không cần giải thích):",
        prompt,
      ]);

      const response = await result.response;
      const images: string[] = [];

      // Gemini trả về inlineData base64 trong parts
      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData?.mimeType?.startsWith("image/")) {
          images.push(
            `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`
          );
        }
      }

      if (images.length === 0) {
        res
          .status(500)
          .json({ success: false, error: "Không thể tạo ảnh từ Gemini" });
        return;
      }

      res.json({ success: true, images });
    } catch (error: any) {
      console.error("Generate image error:", error);

      // NẾU LÀ LỖI QUOTA (429)
      if (error.message.includes("429 Too Many Requests")) {
        // Trả về 429 hoặc 503 cho Client
        res.status(429).json({
          success: false,
          error:
            "Vượt quá hạn mức sử dụng (Quota Exceeded). Vui lòng thử lại sau ít phút.",
        });
        return;
      }

      // Lỗi khác vẫn trả về 500
      res.status(500).json({
        success: false,
        error: error.message || "Tạo ảnh thất bại",
      });
    }
  }
  // static async generateImage(req: Request, res: Response): Promise<void> {
  //   try {
  //     const { prompt } = req.body || {};
  //     if (!prompt || !prompt.trim()) {
  //       res.status(400).json({ success: false, error: "Thiếu nội dung mô tả" });
  //       return;
  //     }

  //     const STABILITY_API_KEY = process.env.STABILITY_API_KEY;
  //     if (!STABILITY_API_KEY) {
  //       res
  //         .status(500)
  //         .json({ success: false, error: "Chưa cấu hình STABILITY_API_KEY" });
  //       return;
  //     }

  //     // 1. Cấu hình API Stability AI (SDXL)
  //     const apiUrl =
  //       "https://api.stability.ai/v1/generation/stable-diffusion-xl-1024-v1-0/text-to-image";

  //     const payload = {
  //       // Stability AI không dùng 'prompt' object, mà dùng 'text_prompts' array
  //       text_prompts: [
  //         {
  //           text: "fat cat", // Dùng prompt người dùng cung cấp
  //           weight: 1.0,
  //         },
  //         // Có thể thêm prompt tiêu cực để cải thiện chất lượng
  //         // {
  //         //     text: "tối, mờ, xấu, nhiều khuyết điểm, watermark",
  //         //     weight: -1.0,
  //         // }
  //       ],
  //       samples: 2, // Yêu cầu 2 ảnh
  //       steps: 40, // Số bước lấy mẫu (40 là mức tốt)
  //       cfg_scale: 7, // Mức độ tuân thủ prompt
  //       width: 1024,
  //       height: 1024,
  //     };

  //     // 2. Gọi API
  //     const stabilityRes = await fetch(apiUrl, {
  //       method: "POST",
  //       headers: {
  //         "Content-Type": "application/json",
  //         // Gửi API Key trong Header Authorization
  //         Authorization: `Bearer ${STABILITY_API_KEY}`,
  //         Accept: "application/json",
  //       },
  //       body: JSON.stringify(payload),
  //     });

  //     // 3. Xử lý Phản hồi
  //     if (!stabilityRes.ok) {
  //       const errorText = await stabilityRes.text();
  //       console.error(
  //         "Stability AI API Error:",
  //         stabilityRes.status,
  //         errorText
  //       );

  //       // Trả về lỗi 4xx hoặc 5xx từ Stability AI
  //       res.status(stabilityRes.status).json({
  //         success: false,
  //         error: `Lỗi Stability AI: ${stabilityRes.status} - ${errorText}`,
  //       });
  //       return;
  //     }

  //     const data: any = await stabilityRes.json();

  //     // Stability AI trả về array 'artifacts'
  //     if (!data?.artifacts?.length) {
  //       res
  //         .status(500)
  //         .json({ success: false, error: "Stability AI không trả về ảnh" });
  //       return;
  //     }

  //     // 4. Định dạng và Trả về Base64
  //     const images: string[] = data.artifacts
  //       .slice(0, 2)
  //       .map((artifact: any) => `data:image/png;base64,${artifact.base64}`);

  //     res.json({ success: true, images });
  //   } catch (error: any) {
  //     console.error("Generate image error:", error);
  //     res.status(500).json({
  //       success: false,
  //       error: error.message || "Tạo ảnh thất bại (Lỗi ngoại lệ)",
  //     });
  //   }
  // }

  /**
   * Tạo nội dung bài đăng với AI
   */
  static async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body;
      console.log("[API /post/create] Raw body:", body);

      const topic = body.topic || body.message;
      // const requirement = body.requirement;
      const explicitPageId = body.pageId;
      const imageUrl = body.imageUrl;

      console.log("[API /post/create] Parsed payload:", {
        topic,
        explicitPageId,
        imageUrl,
      });

      if (!topic || !topic.trim()) {
        res.status(400).json({
          success: false,
          error: "Vui lòng nhập chủ đề",
        });
        return;
      }

      // Lấy pageId từ body hoặc cookie
      const pageId = explicitPageId || req.cookies.fb_page_id;
      const userId = req.cookies.fb_user_id;

      console.log("[API /post/create] Session info:", {
        pageIdFromPayload: explicitPageId,
        pageIdFromCookie: req.cookies.fb_page_id,
        finalPageId: pageId,
        userId,
      });

      if (!pageId || !userId) {
        res.status(401).json({
          success: false,
          error: "Chưa đăng nhập. Vui lòng đăng nhập lại.",
        });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          success: false,
          error: "Chưa cấu hình GEMINI_API_KEY",
        });
        return;
      }

      // Lấy token từ Firestore
      const tokenData = await TokenModel.getToken(pageId);

      if (!tokenData) {
        res.status(404).json({
          success: false,
          error: "Không tìm thấy thông tin Page. Vui lòng đăng nhập lại.",
        });
        return;
      }

      // Kiểm tra userId có khớp không
      if (tokenData.userId !== userId) {
        res.status(403).json({
          success: false,
          error: "Không có quyền truy cập Page này",
        });
        return;
      }

      const { pageAccessToken, pageName } = tokenData;

      if (!pageAccessToken) {
        res.status(401).json({
          success: false,
          error: "Token không hợp lệ. Vui lòng đăng nhập lại.",
        });
        return;
      }

      // Gọi Gemini tạo nội dung (CHỈ TẠO NỘI DUNG, KHÔNG ĐĂNG LÊN FACEBOOK)
      const model = genAI.getGenerativeModel({
        model: modelName,
      });
      // Khởi tạo Chat
      const chat = model.startChat({});

      const prompt = `Viết một bài đăng Facebook hấp dẫn, vui vẻ, thu hút tương tác.
      Chủ đề: "${topic}".
      - Độ dài 3-5 câu, tiếng Việt.
      - Thêm 2-3 emoji phù hợp.
      - Trả về duy nhất nội dung bài đăng, không thêm lời dẫn.`;
      // ${requirement ? `Yêu cầu bổ sung: "${requirement}".` : ""}
      const result = await chat.sendMessage(prompt); // Lượt 1: User Prompt

      const postContent = result.response.text().trim(); // Lượt 2: Model Response

      // Lấy toàn bộ lịch sử chat (bao gồm cả prompt và response)
      const chatHistory = await chat.getHistory();

      // Trả về nội dung AI và Lịch sử Chat
      res.json({
        success: true,
        pageName,
        aiContent: postContent,
        // TRẢ VỀ TOÀN BỘ LỊCH SỬ CHO CLIENT
        chatHistory: chatHistory,
      });
    } catch (error: any) {
      console.error("Create post error:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Đã xảy ra lỗi khi tạo bài đăng",
      });
    }
  }

  /**
   * Chỉnh sửa nội dung bài đăng
   */
  static async edit(req: Request, res: Response): Promise<void> {
    try {
      const { chatHistory, editInstruction } = req.body;

      if (!chatHistory || !editInstruction) {
        res.status(400).json({
          success: false,
          error: "Thiếu lịch sử chat hoặc yêu cầu chỉnh sửa",
        });
        return;
      }

      // Khởi tạo lại Chat Session với lịch sử được gửi lên
      const chat = genAI.getGenerativeModel({ model: modelName }).startChat({
        history: chatHistory,
      });

      // Gửi yêu cầu chỉnh sửa mới
      const prompt = `Yêu cầu chỉnh sửa tiếp theo: "${editInstruction}". Chỉ trả về nội dung bài đăng đã chỉnh sửa, không thêm lời dẫn.`;

      const result = await chat.sendMessage(prompt);
      const newContent = result.response.text().trim();

      // Lấy lịch sử mới và trả về
      const newHistory = await chat.getHistory();

      res.json({
        success: true,
        newContent,
        chatHistory: newHistory, // Trả lại lịch sử đã cập nhật
      });
    } catch (error: any) {
      console.error("Edit post error:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Đã xảy ra lỗi khi chỉnh sửa bài đăng",
      });
    }
  }

  /**
   * Đăng bài lên Facebook
   */
  static async publish(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body;
      const content = body.content || body.message;
      const explicitPageId = body.pageId;
      const photoId = body.photoId; // Photo ID từ upload

      if (!content || !content.trim()) {
        res.status(400).json({
          success: false,
          error: "Nội dung bài viết đang trống",
        });
        return;
      }

      // Lấy pageId từ body hoặc cookie
      const pageId = explicitPageId || req.cookies.fb_page_id;
      const userId = req.cookies.fb_user_id;

      if (!pageId || !userId) {
        res.status(401).json({
          success: false,
          error: "Chưa đăng nhập. Vui lòng đăng nhập lại.",
        });
        return;
      }

      // Lấy token từ Firestore
      const tokenData = await TokenModel.getToken(pageId);

      if (!tokenData) {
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

      const { pageAccessToken, pageName } = tokenData;

      if (!pageAccessToken) {
        res.status(401).json({
          success: false,
          error: "Token không hợp lệ. Vui lòng đăng nhập lại.",
        });
        return;
      }

      // Đăng bài lên Facebook
      try {
        // Nếu có photoId, đăng bài với ảnh
        const postData: any = { message: content };
        if (photoId) {
          postData.attached_media = JSON.stringify([{ media_fbid: photoId }]);
        }

        const fbResponse = await axios.post(
          `https://graph.facebook.com/v20.0/${pageId}/feed`,
          postData,
          {
            params: { access_token: pageAccessToken },
            headers: { "Content-Type": "application/json" },
          }
        );

        const postId = fbResponse.data.id as string;
        const url = `https://www.facebook.com/${postId.replace(
          "_",
          "/posts/"
        )}`;

        // Lưu bài đã đăng vào DB (không chặn luồng chính)
        PostModel.savePublishedPost({
          userId,
          pageId,
          pageName,
          content,
          fbPostId: postId,
          fbPostUrl: url,
          photoId,
        }).catch((err) =>
          console.error("[PostController.publish] Lỗi lưu lịch sử bài:", err)
        );

        res.json({
          success: true,
          pageName,
          postId,
          url,
          postedAt: new Date().toLocaleString("vi-VN"),
        });
      } catch (fbError: any) {
        console.error("Facebook API error:", fbError.response?.data || fbError);
        const errorMessage =
          fbError.response?.data?.error?.message ||
          "Lỗi khi đăng bài lên Facebook";
        res.status(500).json({
          success: false,
          error: errorMessage,
        });
      }
    } catch (error: any) {
      console.error("Publish post error:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Đã xảy ra lỗi khi đăng bài",
      });
    }
  }

  /**
   * Lấy danh sách bài đã đăng của user hiện tại
   */
  static async listPublished(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.cookies.fb_user_id;
      if (!userId) {
        res.status(401).json({
          success: false,
          error: "Chưa đăng nhập. Vui lòng đăng nhập lại.",
        });
        return;
      }

      const posts = await PostModel.getPublishedPostsByUserId(userId);
      res.json({ success: true, posts });
    } catch (error: any) {
      console.error("List published posts error:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Không lấy được danh sách bài đã đăng",
      });
    }
  }
}
