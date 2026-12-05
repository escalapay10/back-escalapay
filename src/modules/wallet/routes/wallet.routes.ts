import { Router } from "express";
import { authenticateToken } from "../../../middleware/auth.middleware.js";
import { deposit, getBalances } from "../controllers/wallet.controller.js";

const router = Router();

router.get("/balances", authenticateToken, getBalances);
router.post("/deposits", authenticateToken, deposit);

export default router;