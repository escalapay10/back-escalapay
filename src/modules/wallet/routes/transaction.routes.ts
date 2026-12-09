import { Router } from "express";
import { authenticateToken } from "../../../middleware/auth.middleware.js";
import { buy } from "../controllers/buy.controller.js";

const router = Router();

// Ejecutar compras de divisas con una cotización previa.
router.post("/", authenticateToken, buy);

export default router;
