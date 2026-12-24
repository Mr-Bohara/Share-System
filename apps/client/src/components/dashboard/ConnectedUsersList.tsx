"use client";
import { useClientId } from "@/hooks/useClientId";
import { useGlobalStore } from "@/store/global";
import { Users } from "lucide-react";
import { useMemo } from "react";
import { Badge } from "../ui/badge";
import { TooltipProvider } from "../ui/tooltip";
import { ConnectedUserItem } from "./ConnectedUserItem";

export const ConnectedUsersList = () => {
  const { clientId } = useClientId();
  const clients = useGlobalStore((state) => state.connectedClients);
  // const reorderClient = useGlobalStore((state) => state.reorderClient);
  const setAdminStatus = useGlobalStore((state) => state.setAdminStatus);

  // Get current user from global store
  const currentUser = useGlobalStore((state) => state.currentUser);
  const isCurrentUserAdmin = currentUser?.isAdmin || false;

  // Memoize client data to avoid unnecessary recalculations
  const clientsWithData = useMemo(() => {
    return clients.map((client) => {
      const isCurrentUser = client.clientId === clientId;
      return { client, isCurrentUser };
    });
  }, [clients, clientId]);

  return (
    <TooltipProvider>
      <div className="">
        <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3">
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary-200">
            <Users className="size-4" />
          </span>
          <h2 className="whitespace-nowrap font-display text-sm font-semibold tracking-tight">Members</h2>
          <Badge variant="outline" className="ml-auto shrink-0 rounded-full">
            {clients.length} online
          </Badge>
        </div>

        <div className="px-3 pb-3 pt-2">
          {clients.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground">No other members connected</div>
          ) : (
            <div className="space-y-2">
              {/* List of connected users - Constrained height */}
              <div className="relative mt-1">
                <div className="-mx-1 max-h-64 space-y-1 overflow-y-auto scrollbar-thin scrollbar-thumb-rounded-md scrollbar-thumb-muted-foreground/10 scrollbar-track-transparent hover:scrollbar-thumb-muted-foreground/20">
                  {clientsWithData.map(({ client, isCurrentUser }) => (
                    <ConnectedUserItem
                      key={client.clientId}
                      client={client}
                      isCurrentUser={isCurrentUser}
                      isAdmin={isCurrentUserAdmin}
                      onSetAdmin={setAdminStatus}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
};
