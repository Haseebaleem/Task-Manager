import type { Request, Response } from "express";
import * as cards from "../services/card.service.js";
import { param, uid } from "./helpers.js";

export const create = async (req: Request, res: Response) => void res.status(201).json({ card: await cards.createCard(uid(req), param(req), req.body) });
export const get = async (req: Request, res: Response) => void res.json({ card: await cards.getCard(uid(req), param(req)) });
export const update = async (req: Request, res: Response) => void res.json({ card: await cards.updateCard(uid(req), param(req), req.body) });
export const move = async (req: Request, res: Response) => void res.json({ card: await cards.moveCard(uid(req), param(req), req.body) });
export const archive = async (req: Request, res: Response) => void res.json({ card: await cards.archiveCard(uid(req), param(req)) });
export const restore = async (req: Request, res: Response) => void res.json({ card: await cards.restoreCard(uid(req), param(req)) });
export const remove = async (req: Request, res: Response) => {
  await cards.deleteCard(uid(req), param(req));
  res.status(204).end();
};
export const activity = async (req: Request, res: Response) => void res.json({ items: await cards.activityOf(uid(req), param(req)) });

export const addItem = async (req: Request, res: Response) => void res.status(201).json({ item: await cards.addChecklistItem(uid(req), param(req), req.body.text) });
export const updateItem = async (req: Request, res: Response) => void res.json({ item: await cards.updateChecklistItem(uid(req), param(req), req.body) });
export const deleteItem = async (req: Request, res: Response) => {
  await cards.deleteChecklistItem(uid(req), param(req));
  res.status(204).end();
};

export const comments = async (req: Request, res: Response) => void res.json({ comments: await cards.listComments(uid(req), param(req)) });
export const addComment = async (req: Request, res: Response) => void res.status(201).json({ comment: await cards.addComment(uid(req), param(req), req.body) });
export const editComment = async (req: Request, res: Response) => void res.json({ comment: await cards.editComment(uid(req), param(req), req.body.body) });
export const deleteComment = async (req: Request, res: Response) => {
  await cards.deleteComment(uid(req), param(req));
  res.status(204).end();
};
