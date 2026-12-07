import { Router } from "express";
import * as c from "../controllers/admin.controller.js";
import { requireAdmin } from "../middleware/auth.js";
import { validateBody, validateId, validateQuery } from "../middleware/validate.js";
import { cached } from "../utils/cache.js";
import { inquiriesQuery, inquiryStatusSchema, updateUserSchema, usersQuery } from "../validators/admin.js";

/** Behind `authenticate`: platform admins only. */
const r = Router();
r.use(requireAdmin);
r.get("/overview", cached(60, "admin"), c.overview);
r.get("/users", validateQuery(usersQuery), c.users);
r.patch("/users/:id", validateId, validateBody(updateUserSchema), c.updateUser);
r.get("/inquiries", validateQuery(inquiriesQuery), c.listInquiries);
r.patch("/inquiries/:id", validateId, validateBody(inquiryStatusSchema), c.setInquiry);
r.delete("/inquiries/:id", validateId, c.deleteInquiry);
export default r;
