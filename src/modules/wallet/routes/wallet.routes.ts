
import { Router } from "express";
import { authenticateToken } from "../../../middleware/auth.middleware.js";
import { deposit, getBalances } from "../controllers/wallet.controller.js";
import { withdrawal } from "../controllers/withdrawal.controller.js";

const router = Router();

// Consultar los saldos de la billetera.
router.get("/wallet/balances", authenticateToken, getBalances);

// Realizar depósitos.
router.post("/deposits", authenticateToken, deposit);

// Realizar retiros.
router.post("/withdrawals", authenticateToken, withdrawal);

export default router;