import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { qk } from "@/constants/query-keys";
import { getSocket } from "@/services/socket";
import { useAuthStore } from "@/store/auth.store";
import type { CardSummary } from "@/types/api";
import { removeCard, upsertCard } from "../utils/board-cache";

export interface PresenceUser {
  id: string;
  name: string;
  avatarHue: number;
  cardId: string | null;
}

/**
 * Live board: joins the board's room, applies other people's changes to the cached board and
 * reports who is here (and which card they have open).
 */
export function useBoardRealtime(boardId: string | undefined, openCardId: string | null) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const me = useAuthStore((s) => s.user?.id);
  const [presence, setPresence] = useState<PresenceUser[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !boardId) return;
    const join = () => socket.emit("board:join", { boardId });
    const onConnect = () => {
      setConnected(true);
      join();
      // Changes made while offline: fetch the board once.
      void qc.invalidateQueries({ queryKey: qk.board(boardId) });
    };
    const onDisconnect = () => setConnected(false);
    const onUpsert = (e: { boardId: string; card: CardSummary }) => {
      if (e.boardId !== boardId) return;
      upsertCard(qc, e.card);
      void qc.invalidateQueries({ queryKey: qk.boards });
    };
    const onRemove = (e: { boardId: string; cardId: string }) => {
      if (e.boardId === boardId) removeCard(qc, boardId, e.cardId);
    };
    const onDetail = (e: { boardId: string; cardId: string; actorId: string }) => {
      if (e.boardId !== boardId || e.actorId === me) return;
      void qc.invalidateQueries({ queryKey: qk.card(e.cardId) });
      void qc.invalidateQueries({ queryKey: qk.cardComments(e.cardId) });
      void qc.invalidateQueries({ queryKey: qk.cardActivity(e.cardId) });
    };
    const onChanged = (e: { boardId: string; actorId: string }) => {
      if (e.boardId !== boardId || e.actorId === me) return;
      void qc.invalidateQueries({ queryKey: qk.board(boardId) });
    };
    const onDeleted = (e: { boardId: string; actorId: string }) => {
      if (e.boardId !== boardId || e.actorId === me) return;
      toast.warning("This board was deleted by its owner");
      void qc.invalidateQueries({ queryKey: qk.boards });
      navigate("/app/boards", { replace: true });
    };
    const onRemoved = (e: { boardId: string }) => {
      if (e.boardId !== boardId) return;
      toast.warning("You were removed from this board");
      void qc.invalidateQueries({ queryKey: qk.boards });
      navigate("/app/boards", { replace: true });
    };
    const onPresence = (e: { boardId: string; users: PresenceUser[] }) => {
      if (e.boardId === boardId) setPresence(e.users);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("card:upsert", onUpsert);
    socket.on("card:remove", onRemove);
    socket.on("card:detail", onDetail);
    socket.on("board:changed", onChanged);
    socket.on("board:deleted", onDeleted);
    socket.on("board:removed", onRemoved);
    socket.on("presence", onPresence);
    if (socket.connected) {
      setConnected(true);
      join();
    }
    return () => {
      socket.emit("board:leave", { boardId });
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("card:upsert", onUpsert);
      socket.off("card:remove", onRemove);
      socket.off("card:detail", onDetail);
      socket.off("board:changed", onChanged);
      socket.off("board:deleted", onDeleted);
      socket.off("board:removed", onRemoved);
      socket.off("presence", onPresence);
      setPresence([]);
    };
  }, [boardId, qc, me, navigate]);

  // Tell the others which card this tab has open.
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !boardId) return;
    socket.emit("card:viewing", { boardId, cardId: openCardId });
  }, [boardId, openCardId, connected]);

  return { presence, connected };
}
