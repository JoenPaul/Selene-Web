import express from "express";
import { portalApi } from "./api.mjs";
const app = express();
app.disable("x-powered-by");
app.use("/api/dev", portalApi());
app.use(express.static("dist", { dotfiles: "deny" }));
app.listen(process.env.PORT || 3000);
