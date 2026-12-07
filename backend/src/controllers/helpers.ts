import type { Request } from "express";
import { currentUser } from "../middleware/auth.js";

export const uid = (req: Request) => currentUser(req).id;
/** Route params are checked by `validateId`; this reads one. */
export const param = (req: Request, name = "id") => String(req.params[name]);
