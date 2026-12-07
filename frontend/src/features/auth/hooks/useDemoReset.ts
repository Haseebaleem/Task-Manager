import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";
import { getSocket } from "@/services/socket";

/** The demo boards are reset once a day: everything reloads so nobody edits a stale board. */
export function useDemoReset() {
  const qc = useQueryClient();
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onReset = () => {
      void qc.invalidateQueries();
      toast.info("The demo was reset", { description: "Boards are back to their starting state." });
    };
    socket.on("demo:reset", onReset);
    return () => {
      socket.off("demo:reset", onReset);
    };
  }, [qc]);
}
