import { SessionStatus } from '../schemas/conversation-session.schema';
import { EventType } from '../schemas/conversation-event.schema';

export class EventResponseDto {
  eventId: string;
  sessionId: string;
  type: EventType;
  payload: Record<string, any>;
  timestamp: Date;
}

export class SessionResponseDto {
  sessionId: string;
  status: SessionStatus;
  language: string;
  startedAt: Date;
  endedAt: Date | null;
  metadata?: Record<string, any>;
  events: EventResponseDto[];
  totalEvents: number;
}

