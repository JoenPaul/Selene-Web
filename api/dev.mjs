import express from "express";
import { portalApi } from "../server/api.mjs";

// Let Express enforce per-route body size limits (1kb, 4kb, 18kb).
export const config = {
  api: {
    bodyParser: false,
  },
};

const app = express();
app.disable("x-powered-by");
app.use("/api/dev", portalApi(false));

export default app;
