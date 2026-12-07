import type { Request, Response } from "express";
import { queryOf } from "../middleware/validate.js";
import { boardActivity } from "../services/activity.service.js";
import { requireBoardRole } from "../services/access.service.js";
import * as boards from "../services/board.service.js";
import { param, uid } from "./helpers.js";

export const list = async (req: Request, res: Response) => void res.json({ boards: await boards.listBoards(uid(req)) });
export const create = async (req: Request, res: Response) => void res.status(201).json(await boards.createBoard(uid(req), req.body));
export const get = async (req: Request, res: Response) => void res.json(await boards.getBoard(uid(req), param(req)));
export const update = async (req: Request, res: Response) => void res.json(await boards.updateBoard(uid(req), param(req), req.body));
export const remove = async (req: Request, res: Response) => {
  await boards.deleteBoard(uid(req), param(req));
  res.status(204).end();
};
export const archived = async (req: Request, res: Response) => void res.json({ cards: await boards.archivedCards(uid(req), param(req)) });
export const activity = async (req: Request, res: Response) => {
  await requireBoardRole(uid(req), param(req));
  const q = queryOf<{ page: number; pageSize: number }>(res);
  res.json(await boardActivity(param(req), q.page, q.pageSize));
};

export const addMember = async (req: Request, res: Response) => void res.status(201).json({ member: await boards.addMember(uid(req), param(req), req.body.email, req.body.role) });
export const memberRole = async (req: Request, res: Response) => {
  await boards.changeMemberRole(uid(req), param(req), param(req, "userId"), req.body.role);
  res.json({ ok: true });
};
export const removeMember = async (req: Request, res: Response) => {
  await boards.removeMember(uid(req), param(req), param(req, "userId"));
  res.status(204).end();
};

export const createColumn = async (req: Request, res: Response) => void res.status(201).json({ column: await boards.createColumn(uid(req), param(req), req.body) });
export const updateColumn = async (req: Request, res: Response) => void res.json({ column: await boards.updateColumn(uid(req), param(req), req.body) });
export const moveColumn = async (req: Request, res: Response) => {
  await boards.moveColumn(uid(req), param(req), req.body.index);
  res.json({ ok: true });
};
export const deleteColumn = async (req: Request, res: Response) => {
  await boards.deleteColumn(uid(req), param(req), req.body?.moveCardsTo);
  res.status(204).end();
};

export const createLabel = async (req: Request, res: Response) => void res.status(201).json({ label: await boards.createLabel(uid(req), param(req), req.body) });
export const updateLabel = async (req: Request, res: Response) => void res.json({ label: await boards.updateLabel(uid(req), param(req), req.body) });
export const deleteLabel = async (req: Request, res: Response) => {
  await boards.deleteLabel(uid(req), param(req));
  res.status(204).end();
};
