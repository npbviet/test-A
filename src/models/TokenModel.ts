// models/TokenModel.ts
import { getPrismaClient } from "../utils/database";

export interface TokenData {
  userId: string;
  pageId: string;
  pageAccessToken: string;
  pageName: string;
  updatedAt: Date;
}

export class TokenModel {
  /**
   * Lưu token vào MySQL
   */
  static async saveToken(
    userId: string,
    pageId: string,
    pageAccessToken: string,
    pageName: string
  ): Promise<void> {
    if (process.env.SKIP_DATABASE_WRITE === "true") {
      console.warn(
        "SKIP_DATABASE_WRITE được bật → Bỏ qua lưu token vào database."
      );
      return;
    }

    const prisma = getPrismaClient();

    if (!prisma) {
      console.error("[TokenModel.saveToken] Prisma client không khả dụng");
      throw new Error("Database connection không khả dụng");
    }

    try {
      console.log("[TokenModel.saveToken] Đang lưu token vào MySQL...");
      console.log("[TokenModel.saveToken]   - User ID:", userId);
      console.log("[TokenModel.saveToken]   - Page ID:", pageId);
      console.log("[TokenModel.saveToken]   - Page Name:", pageName);
      console.log("[TokenModel.saveToken]   - Access Token:", pageAccessToken ? "Có" : "Không");

      // Sử dụng upsert: nếu pageId đã tồn tại thì update, chưa thì create
      const result = await prisma.token.upsert({
        where: {
          pageId: pageId,
        },
        update: {
          userId,
          pageAccessToken,
          pageName,
          updatedAt: new Date(),
        },
        create: {
          userId,
          pageId,
          pageAccessToken,
          pageName,
        },
      });

      console.log("[TokenModel.saveToken] Đã lưu token vào MySQL thành công!");
      console.log("[TokenModel.saveToken] Token ID:", result.id);
    } catch (error: any) {
      console.error("[TokenModel.saveToken] Lỗi khi lưu vào MySQL:", error.message);
      console.error("[TokenModel.saveToken]   Code:", error.code);
      console.error("[TokenModel.saveToken]   Stack:", error.stack);
      throw error;
    }
  }

  /**
   * Lấy token từ MySQL
   */
  static async getToken(pageId: string): Promise<TokenData | null> {
    const prisma = getPrismaClient();

    if (!prisma) {
      console.error("[TokenModel] Prisma client không khả dụng");
      return null;
    }

    try {
      console.log("[TokenModel] Đang tìm token cho pageId:", pageId);
      const token = await prisma.token.findUnique({
        where: {
          pageId: pageId,
        },
      });

      if (!token) {
        console.log("[TokenModel] Không tìm thấy token cho pageId:", pageId);
        // List all tokens để debug
        const allTokens = await prisma.token.findMany({
          select: { pageId: true, userId: true, pageName: true },
        });
        console.log("[TokenModel] Tất cả tokens trong database:", allTokens);
        return null;
      }

      console.log("[TokenModel] Tìm thấy token:", {
        pageId: token.pageId,
        userId: token.userId,
        pageName: token.pageName,
      });

      return {
        userId: token.userId,
        pageId: token.pageId,
        pageAccessToken: token.pageAccessToken,
        pageName: token.pageName,
        updatedAt: token.updatedAt,
      };
    } catch (error: any) {
      console.error("[TokenModel] Lỗi khi lấy token từ MySQL:", error.message);
      console.error("[TokenModel] Error stack:", error.stack);
      return null;
    }
  }

  /**
   * Xóa token (nếu cần)
   */
  static async deleteToken(pageId: string): Promise<void> {
    const prisma = getPrismaClient();

    try {
      await prisma.token.delete({
        where: {
          pageId: pageId,
        },
      });

      console.log("Đã xóa token thành công!");
    } catch (error: any) {
      console.error("Lỗi khi xóa token:", error.message);
      throw error;
    }
  }

  /**
   * Lấy tất cả tokens của một user
   */
  static async getTokensByUserId(userId: string): Promise<TokenData[]> {
    const prisma = getPrismaClient();

    try {
      const tokens = await prisma.token.findMany({
        where: {
          userId: userId,
        },
        orderBy: {
          updatedAt: "desc",
        },
      });

      return tokens.map((token) => ({
        userId: token.userId,
        pageId: token.pageId,
        pageAccessToken: token.pageAccessToken,
        pageName: token.pageName,
        updatedAt: token.updatedAt,
      }));
    } catch (error: any) {
      console.error("Lỗi khi lấy tokens theo userId:", error.message);
      return [];
    }
  }
}
