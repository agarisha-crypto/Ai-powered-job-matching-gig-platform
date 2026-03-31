import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { ApiError } from "./utils/ApiError.js";

const app = express();

app.use(cors({
  origin: true,
  credentials: true
}));

app.use(express.json({limit:"16kb"}));
app.use(cookieParser());
app.use(express.urlencoded({extended: true}));
app.use(express.static("public"));


import userRoutes from "./routes/user.routes.js";
import jobRoutes from "./routes/job.routes.js";
import applicationsRoutes from "./routes/applications.routes.js";
import assistantRoutes from "./routes/assistant.routes.js";
import voiceRoutes from "./routes/voice.routes.js";
 
app.use("/api/v1/users", userRoutes);

app.use("/api/v1/job", jobRoutes);
app.use("/api/v1/applications", applicationsRoutes);
app.use("/api/v1/assistant", assistantRoutes);
app.use("/api/v1/voice", voiceRoutes);

app.use((err, req, res, next) => {
  const statusCode = err instanceof ApiError ? err.statusCode : err?.statusCode || 500;
  const message = err?.message || "Internal server error";

  if (statusCode >= 500) {
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    errors: err?.errors || [],
  });
});

export default app;
