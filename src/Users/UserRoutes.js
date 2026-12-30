import { Router } from "express";
import UserController from "./UserController.js";

import { registerLimiter } from "../../middleware/RateLimit.js";

const router = Router();
const userController = new UserController();

// Rota pública de cadastro.
router.post("/", registerLimiter, userController.register.bind(userController));

export default router;
