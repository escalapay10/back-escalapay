import { Router } from "express"
import { getRates } from "../controllers/rates.controllers.js"
import { authenticateToken } from "../../../middleware/auth.middleware.js"
import { getRatesHistory } from "../controllers/ratesHistory.controller.js"

const router = Router()

router.get("/", authenticateToken, getRates)
router.get("/history", authenticateToken, getRatesHistory)

export default router