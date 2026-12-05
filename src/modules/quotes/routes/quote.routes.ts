import { Router } from "express"
import { authenticateToken } from "../../../middleware/auth.middleware.js"
import { postQuote } from "../controllers/quote.controller.js"

const router = Router()

router.post("/", authenticateToken, postQuote)

export default router