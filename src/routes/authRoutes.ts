// routes/authRoutes.ts
import { Router, type Router as RouterType } from "express";
import { AuthController } from "../controllers/AuthController";

const router: RouterType = Router();

router.get("/", AuthController.handleCallback);

export default router;

