import { Router } from "express";

import AuthController from "./AuthController.js";

import authMiddleware from "../../middleware/AuthMiddleware.js";

import { loginLimiter } from "../../middleware/RateLimit.js";

const router = Router();

const authController = new AuthController();

// Rota pública de autenticação.
router.post("/login", loginLimiter, authController.login.bind(authController));

// Rota protegida do usuário autenticado.
router.get("/me", authMiddleware, authController.me.bind(authController));

export default router;
