// routes/postRoutes.ts
import { Router, type Router as RouterType } from "express";
import { PostController } from "../controllers/PostController";

const router: RouterType = Router();

router.get("/check-auth", PostController.checkAuth);
router.post("/logout", PostController.logout);
router.post("/create", PostController.create);
router.post("/edit", PostController.edit);
router.post("/publish", PostController.publish);
router.get("/published", PostController.listPublished);
router.post("/generate-image", PostController.generateImage);

export default router;
