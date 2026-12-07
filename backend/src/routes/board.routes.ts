import { Router } from "express";
import * as b from "../controllers/board.controller.js";
import * as c from "../controllers/card.controller.js";
import { validateBody, validateId, validateQuery } from "../middleware/validate.js";
import { cached } from "../utils/cache.js";
import { requireBoardRole } from "../services/access.service.js";
import { uid, param } from "../controllers/helpers.js";
import {
  activityQuery,
  addMemberSchema,
  createBoardSchema,
  createColumnSchema,
  deleteColumnSchema,
  labelSchema,
  memberRoleSchema,
  moveColumnSchema,
  updateBoardSchema,
  updateColumnSchema,
  updateLabelSchema,
} from "../validators/boards.js";
import { createCardSchema } from "../validators/cards.js";

/** Behind `authenticate`. Every service checks the caller's role on the board. */
const r = Router();
r.get("/boards", b.list);
r.post("/boards", validateBody(createBoardSchema), b.create);
// The access check runs first: the cache only ever answers members.
r.get("/boards/:id", validateId, async (req, _res, next) => {
  await requireBoardRole(uid(req), param(req));
  next();
}, cached(60, "board"), b.get);
r.patch("/boards/:id", validateId, validateBody(updateBoardSchema), b.update);
r.delete("/boards/:id", validateId, b.remove);
r.get("/boards/:id/archived", validateId, b.archived);
r.get("/boards/:id/activity", validateId, validateQuery(activityQuery), b.activity);

r.post("/boards/:id/members", validateId, validateBody(addMemberSchema), b.addMember);
r.patch("/boards/:id/members/:userId", validateId, validateBody(memberRoleSchema), b.memberRole);
r.delete("/boards/:id/members/:userId", validateId, b.removeMember);

r.post("/boards/:id/columns", validateId, validateBody(createColumnSchema), b.createColumn);
r.patch("/columns/:id", validateId, validateBody(updateColumnSchema), b.updateColumn);
r.post("/columns/:id/move", validateId, validateBody(moveColumnSchema), b.moveColumn);
r.delete("/columns/:id", validateId, validateBody(deleteColumnSchema), b.deleteColumn);

r.post("/boards/:id/labels", validateId, validateBody(labelSchema), b.createLabel);
r.patch("/labels/:id", validateId, validateBody(updateLabelSchema), b.updateLabel);
r.delete("/labels/:id", validateId, b.deleteLabel);

r.post("/boards/:id/cards", validateId, validateBody(createCardSchema), c.create);
export default r;
