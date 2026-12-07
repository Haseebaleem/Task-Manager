import { Router } from "express";
import * as c from "../controllers/card.controller.js";
import { validateBody, validateId } from "../middleware/validate.js";
import { checklistAddSchema, checklistUpdateSchema, commentSchema, editCommentSchema, moveCardSchema, updateCardSchema } from "../validators/cards.js";

/** Behind `authenticate`. */
const r = Router();
r.get("/cards/:id", validateId, c.get);
r.patch("/cards/:id", validateId, validateBody(updateCardSchema), c.update);
r.post("/cards/:id/move", validateId, validateBody(moveCardSchema), c.move);
r.post("/cards/:id/archive", validateId, c.archive);
r.post("/cards/:id/restore", validateId, c.restore);
r.delete("/cards/:id", validateId, c.remove);
r.get("/cards/:id/activity", validateId, c.activity);

r.post("/cards/:id/checklist", validateId, validateBody(checklistAddSchema), c.addItem);
r.patch("/checklist/:id", validateId, validateBody(checklistUpdateSchema), c.updateItem);
r.delete("/checklist/:id", validateId, c.deleteItem);

r.get("/cards/:id/comments", validateId, c.comments);
r.post("/cards/:id/comments", validateId, validateBody(commentSchema), c.addComment);
r.patch("/comments/:id", validateId, validateBody(editCommentSchema), c.editComment);
r.delete("/comments/:id", validateId, c.deleteComment);
export default r;
