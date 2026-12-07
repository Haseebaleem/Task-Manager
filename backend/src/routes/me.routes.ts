import { Router } from "express";
import * as c from "../controllers/me.controller.js";
import { uid } from "../controllers/helpers.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { cached } from "../utils/cache.js";
import { markReadSchema, myTasksQuery, notificationsQuery } from "../validators/cards.js";

/** Behind `authenticate`: the signed-in user's own views. */
const r = Router();
r.get("/me/dashboard", (req, res, next) => cached(60, `u:${uid(req)}`)(req, res, next), c.dashboard);
r.get("/me/tasks", validateQuery(myTasksQuery), c.tasks);
r.get("/notifications", validateQuery(notificationsQuery), c.listNotifications);
r.post("/notifications/read", validateBody(markReadSchema), c.markRead);
export default r;
