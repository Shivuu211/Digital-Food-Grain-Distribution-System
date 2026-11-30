import { Response } from "express";

export type EntityType =
  | "customers"
  | "officers"
  | "admins"
  | "bplApplications"
  | "distributions"
  | "schedules"
  | "familyRequests"
  | "driveRequests"
  | "grievances"
  | "all";

export type ActionType = "CREATE" | "UPDATE" | "DELETE" | "REFRESH";

export interface RealtimeEvent {
  type: "DATA_CHANGED";
  entity: EntityType;
  action: ActionType;
  id?: string;
  data?: any;
  timestamp: string;
}

// Set of active SSE client response objects
const sseClients = new Set<Response>();

export function addSSEClient(res: Response) {
  sseClients.add(res);
}

export function removeSSEClient(res: Response) {
  sseClients.delete(res);
}

export function getConnectedClientCount(): number {
  return sseClients.size;
}

/**
 * Broadcasts an event to all connected SSE clients.
 * Must only be called AFTER database operations successfully succeed.
 */
export function broadcastEvent(event: {
  type?: "DATA_CHANGED";
  entity: EntityType;
  action: ActionType;
  id?: string;
  data?: any;
  timestamp?: string;
}) {
  const payload: RealtimeEvent = {
    type: "DATA_CHANGED",
    entity: event.entity,
    action: event.action,
    id: event.id,
    data: event.data,
    timestamp: event.timestamp || new Date().toISOString(),
  };

  const message = `data: ${JSON.stringify(payload)}\n\n`;

  for (const client of Array.from(sseClients)) {
    try {
      client.write(message);
    } catch (err) {
      sseClients.delete(client);
    }
  }
}
