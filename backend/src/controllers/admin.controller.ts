import type { Request, Response } from "express";
import { queryOf } from "../middleware/validate.js";
import * as admin from "../services/admin.service.js";
import * as inquiries from "../services/inquiry.service.js";
import { param, uid } from "./helpers.js";

export const overview = async (_req: Request, res: Response) => void res.json(await admin.overview());
export const users = async (_req: Request, res: Response) => void res.json(await admin.listUsers(queryOf(res)));
export const updateUser = async (req: Request, res: Response) => void res.json({ user: await admin.updateUser(uid(req), param(req), req.body) });
export const listInquiries = async (_req: Request, res: Response) => void res.json(await inquiries.listInquiries(queryOf(res)));
export const setInquiry = async (req: Request, res: Response) => void res.json({ inquiry: await inquiries.setInquiryStatus(param(req), req.body.status) });
export const deleteInquiry = async (req: Request, res: Response) => {
  await inquiries.deleteInquiry(param(req));
  res.status(204).end();
};
