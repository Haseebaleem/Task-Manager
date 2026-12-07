import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import admin from "./admin.routes.js";
import auth from "./auth.routes.js";
import boards from "./board.routes.js";
import cards from "./card.routes.js";
import health from "./health.routes.js";
import internal from "./internal.routes.js";
import me from "./me.routes.js";
import publicRoutes from "./public.routes.js";

export const api = Router();
api.use("/health", health);
api.use("/auth", auth);
api.use("/public", publicRoutes);
api.use("/internal", internal);
api.use("/admin", authenticate, admin);
api.use(authenticate, boards, cards, me);
