// models/PostModel.ts
import { getPrismaClient } from "../utils/database";

export interface PublishedPost {
  id: string;
  userId: string;
  pageId: string;
  pageName: string;
  content: string;
  photoId?: string | null;
  fbPostId: string;
  fbPostUrl: string;
  createdAt: Date;
  updatedAt: Date;
}

export class PostModel {
  /**
   * Lưu bài đã đăng vào MySQL
   */
  static async savePublishedPost(params: {
    userId: string;
    pageId: string;
    pageName: string;
    content: string;
    fbPostId: string;
    fbPostUrl: string;
    photoId?: string;
  }): Promise<void> {
    if (process.env.SKIP_DATABASE_WRITE === "true") {
      console.warn("SKIP_DATABASE_WRITE bật → bỏ qua lưu bài đã đăng.");
      return;
    }

    const prisma = getPrismaClient();

    try {
      await prisma.post.create({
        data: {
          userId: params.userId,
          pageId: params.pageId,
          pageName: params.pageName,
          content: params.content,
          fbPostId: params.fbPostId,
          fbPostUrl: params.fbPostUrl,
          photoId: params.photoId || null,
        },
      });
    } catch (error: any) {
      console.error("[PostModel.savePublishedPost] Lỗi khi lưu:", error);
      throw error;
    }
  }

  /**
   * Lấy lịch sử bài đã đăng theo userId
   */
  static async getPublishedPostsByUserId(
    userId: string
  ): Promise<PublishedPost[]> {
    const prisma = getPrismaClient();

    try {
      const posts = await prisma.post.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 50,
      });

      return posts;
    } catch (error: any) {
      console.error(
        "[PostModel.getPublishedPostsByUserId] Lỗi khi truy vấn:",
        error
      );
      return [];
    }
  }
}
