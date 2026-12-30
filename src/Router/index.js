import { Router } from "express";

import authRoutes from "../Auth/AuthRoutes.js";
import userRoutes from "../Users/UserRoutes.js";

import { apiLimiter } from "../../middleware/RateLimit.js";

const router = Router();

// Aplica o limite global de requisições.
router.use(apiLimiter);

// Registra as rotas de cada domínio.
router.use("/auth", authRoutes);
router.use("/users", userRoutes);

export default router;