import type { Request, Response } from "express";
import * as auth from "../services/auth.service.js";
import { uid } from "./helpers.js";

export const login = async (req: Request, res: Response) => void res.json(await auth.login(req.body.email, req.body.password));
export const register = async (req: Request, res: Response) => void res.status(201).json(await auth.register(req.body));
export const me = async (req: Request, res: Response) => void res.json({ user: await auth.me(uid(req)) });
export const updateMe = async (req: Request, res: Response) => void res.json({ user: await auth.updateMe(uid(req), req.body) });
export const changePassword = async (req: Request, res: Response) => {
  await auth.changePassword(uid(req), req.body.currentPassword, req.body.newPassword);
  res.json({ ok: true });
};
export const deleteMe = async (req: Request, res: Response) => {
  await auth.deleteMe(uid(req), String(req.body?.password ?? ""));
  res.status(204).end();
};
