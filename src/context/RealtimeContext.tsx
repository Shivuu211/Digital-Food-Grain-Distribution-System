import React, { createContext, useContext, useEffect, useRef, useCallback } from "react";

export type RealtimeEntity =
  | "customers"
  | "officers"
  | "distributions"
  | "schedules"
  | "grievances"
  | "driveRequests"
  | "familyRequests"
  | "bplApplications"
  | "all";

export type RealtimeAction = "CREATE" | "UPDATE" | "DELETE" | "REFRESH";

export interface RealtimeEvent {
  type: "DATA_CHANGED" | "CONNECTED";
  entity?: RealtimeEntity;
  action?: RealtimeAction;
  id?: string;
  data?: any;
  timestamp?: string;
}

interface RealtimeContextType {
  broadcastLocalChange: (event: Omit<RealtimeEvent, "timestamp">) => void;
  subscribe: (listener: (event: RealtimeEvent) => void) => () => void;
}

const RealtimeContext = createContext<RealtimeContextType | undefined>(undefined);

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const listenersRef = useRef<Set<(event: RealtimeEvent) => void>>(new Set());
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);
  const recentEventsRef = useRef<Map<string, number>>(new Map());

  // Dispatch an incoming event to all active subscribers, deduplicating identical events within 400ms
  const dispatchEvent = useCallback((event: RealtimeEvent) => {
    if (event.type === "CONNECTED") return;

    // Deduplication key
    const dedupeKey = `${event.entity || "any"}_${event.action || "any"}_${event.id || "all"}`;
    const now = Date.now();
    const lastSeen = recentEventsRef.current.get(dedupeKey);

    if (lastSeen && now - lastSeen < 400) {
      // Event already processed very recently (e.g. BroadcastChannel + SSE double delivery)
      return;
    }

    recentEventsRef.current.set(dedupeKey, now);

    // Clean up older keys
    if (recentEventsRef.current.size > 100) {
      recentEventsRef.current.forEach((time, key) => {
        if (now - time > 5000) {
          recentEventsRef.current.delete(key);
        }
      });
    }

    listenersRef.current.forEach((listener) => {
      try {
        listener(event);
      } catch (err) {
        console.error("Error in realtime listener callback:", err);
      }
    });
  }, []);

  // Initialize BroadcastChannel
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        channel = new BroadcastChannel("digital-food-grain");
        broadcastChannelRef.current = channel;

        channel.onmessage = (ev: MessageEvent) => {
          if (ev.data && ev.data.type === "DATA_CHANGED") {
            dispatchEvent(ev.data);
          }
        };
      }
    } catch (e) {
      console.warn("BroadcastChannel not supported or failed to initialize", e);
    }

    return () => {
      if (channel) {
        channel.close();
      }
    };
  }, [dispatchEvent]);

  // Initialize SSE (Server-Sent Events) with auto-reconnection
  useEffect(() => {
    let eventSource: EventSource | null = null;
    let reconnectTimeout: any = null;
    let isCancelled = false;

    const connectSSE = () => {
      if (isCancelled) return;

      try {
        eventSource = new EventSource("/api/events");

        eventSource.onopen = () => {
          // Connected successfully
        };

        eventSource.onmessage = (e: MessageEvent) => {
          if (!e.data) return;
          try {
            const data: RealtimeEvent = JSON.parse(e.data);
            dispatchEvent(data);
          } catch (err) {
            // Heartbeats or non-JSON comments are ignored
          }
        };

        eventSource.onerror = () => {
          if (eventSource) {
            eventSource.close();
            eventSource = null;
          }
          if (!isCancelled) {
            // Try reconnecting after 3 seconds
            reconnectTimeout = setTimeout(connectSSE, 3000);
          }
        };
      } catch (err) {
        if (!isCancelled) {
          reconnectTimeout = setTimeout(connectSSE, 3000);
        }
      }
    };

    connectSSE();

    return () => {
      isCancelled = true;
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [dispatchEvent]);

  const broadcastLocalChange = useCallback((event: Omit<RealtimeEvent, "timestamp">) => {
    const fullEvent: RealtimeEvent = {
      ...event,
      timestamp: new Date().toISOString(),
    };

    // Dispatch locally in this tab
    dispatchEvent(fullEvent);

    // Broadcast to other open tabs
    if (broadcastChannelRef.current) {
      try {
        broadcastChannelRef.current.postMessage(fullEvent);
      } catch (e) {
        console.warn("Failed to broadcast on BroadcastChannel", e);
      }
    }
  }, [dispatchEvent]);

  const subscribe = useCallback((listener: (event: RealtimeEvent) => void) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  return (
    <RealtimeContext.Provider value={{ broadcastLocalChange, subscribe }}>
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime() {
  const context = useContext(RealtimeContext);
  if (!context) {
    throw new Error("useRealtime must be used within a RealtimeProvider");
  }
  return context;
}

/**
 * Custom hook to subscribe to specific entity updates and trigger refetching.
 * Filters events by entity and calls callback with zero whole-page reload.
 */
export function useRealtimeSync(
  entities: (RealtimeEntity | string)[],
  onSync: (event: RealtimeEvent) => void
) {
  const { subscribe } = useRealtime();
  const onSyncRef = useRef(onSync);
  onSyncRef.current = onSync;

  useEffect(() => {
    const unsubscribe = subscribe((event) => {
      if (event.type === "DATA_CHANGED") {
        if (
          !event.entity ||
          event.entity === "all" ||
          entities.includes("all") ||
          entities.includes(event.entity)
        ) {
          onSyncRef.current(event);
        }
      }
    });

    return unsubscribe;
  }, [subscribe, entities]);
}
