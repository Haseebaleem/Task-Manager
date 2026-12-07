import type { Request, Response } from "express";
import { queryOf } from "../middleware/validate.js";
import * as me from "../services/me.service.js";
import * as notifications from "../services/notification.service.js";
import { uid } from "./helpers.js";

export const dashboard = async (req: Request, res: Response) => void res.json(await me.dashboard(uid(req)));
export const tasks = async (req: Request, res: Response) => void res.json(await me.myTasks(uid(req), queryOf(res)));
export const listNotifications = async (req: Request, res: Response) => void res.json(await notifications.listNotifications(uid(req), queryOf(res)));
export const markRead = async (req: Request, res: Response) => void res.json(await notifications.markRead(uid(req), req.body.ids));
