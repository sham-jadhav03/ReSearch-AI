import express from "express";
import cookieParser from 'cookie-parser';
import cors from "cors";
import morgan from "morgan";
import helmet from "helmet";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import authRouter from "./routes/auth.routes.js";
import chatRouter from "./routes/chat.routes.js";
import healthRouter from "./routes/health.routes.js";
import { config } from "./config/config.js";

const app = express();
if (config.TRUST_PROXY_HOPS) app.set("trust proxy", config.TRUST_PROXY_HOPS);

app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: false,
}));
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true, limit: "10kb" }));
app.use(cookieParser());
morgan.token("request-path", (req) => req.originalUrl.split("?", 1)[0]);
app.use(morgan(":method :request-path :status :response-time ms", {
  skip: (req, res) => {
    const isEmailVerification = req.path.includes("/verify-email") && req.query.token;
    const isGoogleOAuthCallback = req.path === "/api/auth/google/callback";
    return isEmailVerification || isGoogleOAuthCallback;
  },
}));
app.use(
  cors({
    origin: new URL(config.CLIENT_URL).origin,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE"],
  }),
);

app.use("/api/auth", authRouter);
app.use("/api/chat", chatRouter);
app.use("/api", healthRouter);

const notFound = (req, res) => {
  res.status(404).json({
    message: "API endpoint not found.",
    success: false,
    err: "not_found",
  });
};
app.use("/api", notFound);

if (config.SERVE_FRONTEND) {
  const build = new URL("../../frontend/dist/", import.meta.url);
  const index = fileURLToPath(new URL("index.html", build));
  if (!existsSync(index)) throw new Error("Frontend build missing. Run npm run build --prefix frontend before starting the server.");

  app.use("/assets", express.static(fileURLToPath(new URL("assets/", build)), { immutable: true, maxAge: "1y" }));
  app.use(express.static(fileURLToPath(build), { index: false, redirect: false }));
  app.get(["/", "/login", "/register", "/landing", "/profile"], (req, res) => {
    res.set("Cache-Control", "no-cache");
    res.sendFile(index);
  });
}

app.use(notFound);

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.status(200).json({
    message: "Server is healthy.",
    success: true,
  });
});

// Global error handler for async errors in route handlers
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  if(res.headersSent){
    return next(err)
  }
  res.status(500).json({
    message: "Internal server error.",
    success: false,
    err: config.NODE_ENV === "development" ? err.message : undefined,
  });
});

export default app;
