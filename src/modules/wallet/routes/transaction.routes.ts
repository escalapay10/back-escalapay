import { Router } from "express";
import { authenticateToken } from "../../../middleware/auth.middleware.js";
import { buy } from "../controllers/buy.controller.js";
import { getTransactionHistoryController } from "../controllers/transaction-history.controller.js";

const router = Router();

// Consultar el historial de transacciones.
router.get("/", authenticateToken, getTransactionHistoryController);

// Ejecutar compras de divisas con una cotización previa.
router.post("/", authenticateToken, buy);

export default router;
