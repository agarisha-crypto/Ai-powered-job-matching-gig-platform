import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  createAutomatedCall,
  createBestSkillMatchCall,
  createCallsForSkillMatches,
} from "../controllers/voice.controllers.js";

const router = express.Router();

router.post("/automated-call", verifyJWT, createAutomatedCall);
router.post("/automated-call/best-skill-match", verifyJWT, createBestSkillMatchCall);
router.post("/automated-call/skill-matches", verifyJWT, createCallsForSkillMatches);

export default router;
