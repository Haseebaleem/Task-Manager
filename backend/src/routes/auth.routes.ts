import { Router } from "express";
import * as c from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/auth.js";
import { loginLimiter, registerLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";
import { changePasswordSchema, loginSchema, registerSchema, updateMeSchema } from "../validators/auth.js";

const r = Router();
r.post("/login", loginLimiter, validateBody(loginSchema), c.login);
r.post("/register", registerLimiter, validateBody(registerSchema), c.register);
r.get("/me", authenticate, c.me);
r.patch("/me", authenticate, validateBody(updateMeSchema), c.updateMe);
r.delete("/me", authenticate, loginLimiter, c.deleteMe);
r.post("/password", authenticate, loginLimiter, validateBody(changePasswordSchema), c.changePassword);
export default r;
