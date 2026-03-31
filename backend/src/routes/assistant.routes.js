import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { chatWithAssistant } from "../controllers/assistant.controllers.js";

const router = express.Router();

router.post("/chat", verifyJWT, chatWithAssistant);

export default router;
