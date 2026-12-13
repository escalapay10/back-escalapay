import { Router } from "express"
import { authenticateToken } from "../../../middleware/auth.middleware.js"
import { chatRateLimit } from "../middleware/chatRateLimit.middleware.js"
import { postChat } from "../controllers/chat.controller.js"

const router = Router()

router.post("/", authenticateToken, chatRateLimit, postChat)

export default router