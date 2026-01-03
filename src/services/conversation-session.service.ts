import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConversationSessionRepository } from '../repositories/conversation-session.repository';
import { ConversationEventRepository } from '../repositories/conversation-event.repository';
import { CreateSessionDto } from '../dto/create-session.dto';
import { CreateEventDto } from '../dto/create-event.dto';
import { SessionResponseDto, EventResponseDto } from '../dto/session-response.dto';
import { SessionStatus } from '../schemas/conversation-session.schema';

@Injectable()
export class ConversationSessionService {
  constructor(
    private readonly sessionRepository: ConversationSessionRepository,
    private readonly eventRepository: ConversationEventRepository,
  ) {}

  async createOrGetSession(
    createSessionDto: CreateSessionDto,
  ): Promise<SessionResponseDto> {
    const existingSession = await this.sessionRepository.findById(
      createSessionDto.sessionId,
    );

    if (existingSession) {
      // Idempotent: return existing session
      const events = await this.eventRepository.findBySessionId(
        createSessionDto.sessionId,
        100,
        0,
      );
      const totalEvents = await this.eventRepository.countBySessionId(
        createSessionDto.sessionId,
      );
      return this.mapToSessionResponse(existingSession, events, totalEvents);
    }

    // Create new session
    const sessionData = {
      sessionId: createSessionDto.sessionId,
      status: createSessionDto.status || SessionStatus.INITIATED,
      language: createSessionDto.language,
      startedAt: new Date(createSessionDto.startedAt),
      endedAt: createSessionDto.endedAt
        ? new Date(createSessionDto.endedAt)
        : null,
      metadata: createSessionDto.metadata || {},
    };

    // Use findOneAndUpdate with upsert for atomic operation (handles concurrency)
    const session = await this.sessionRepository.createOrUpdate(
      createSessionDto.sessionId,
      sessionData,
    );

    return this.mapToSessionResponse(session, [], 0);
  }

  async addEvent(
    sessionId: string,
    createEventDto: CreateEventDto,
  ): Promise<EventResponseDto> {
    // Check if session exists
    const session = await this.sessionRepository.findById(sessionId);
    if (!session) {
      throw new NotFoundException(`Session with ID ${sessionId} not found`);
    }

    // Check if event already exists (idempotency check)
    const existingEvent = await this.eventRepository.findBySessionIdAndEventId(
      sessionId,
      createEventDto.eventId,
    );

    if (existingEvent) {
      // Idempotent: return existing event
      return this.mapToEventResponse(existingEvent);
    }

    // Create new event
    // The unique compound index on (sessionId, eventId) ensures no duplicates
    // even under concurrent requests
    try {
      const event = await this.eventRepository.create({
        eventId: createEventDto.eventId,
        sessionId,
        type: createEventDto.type,
        payload: createEventDto.payload,
        timestamp: new Date(createEventDto.timestamp),
      });

      return this.mapToEventResponse(event);
    } catch (error: any) {
      // Handle duplicate key error (E11000) - concurrent request created the event
      if (error.code === 11000) {
        // Fetch the event that was created by the concurrent request
        const event = await this.eventRepository.findBySessionIdAndEventId(
          sessionId,
          createEventDto.eventId,
        );
        if (event) {
          return this.mapToEventResponse(event);
        }
      }
      throw error;
    }
  }

  async getSession(
    sessionId: string,
    limit: number = 100,
    offset: number = 0,
  ): Promise<SessionResponseDto> {
    const session = await this.sessionRepository.findById(sessionId);
    if (!session) {
      throw new NotFoundException(`Session with ID ${sessionId} not found`);
    }

    const events = await this.eventRepository.findBySessionId(
      sessionId,
      limit,
      offset,
    );
    const totalEvents = await this.eventRepository.countBySessionId(sessionId);

    return this.mapToSessionResponse(session, events, totalEvents);
  }

  async completeSession(sessionId: string): Promise<SessionResponseDto> {
    const session = await this.sessionRepository.findById(sessionId);
    if (!session) {
      throw new NotFoundException(`Session with ID ${sessionId} not found`);
    }

    // Idempotent: if already completed, return as-is
    if (session.status === SessionStatus.COMPLETED) {
      const events = await this.eventRepository.findBySessionId(sessionId, 100, 0);
      const totalEvents = await this.eventRepository.countBySessionId(sessionId);
      return this.mapToSessionResponse(session, events, totalEvents);
    }

    // Update status to completed
    const updatedSession = await this.sessionRepository.updateStatus(
      sessionId,
      SessionStatus.COMPLETED,
      new Date(),
    );

    if (!updatedSession) {
      throw new NotFoundException(`Session with ID ${sessionId} not found`);
    }

    const events = await this.eventRepository.findBySessionId(sessionId, 100, 0);
    const totalEvents = await this.eventRepository.countBySessionId(sessionId);

    return this.mapToSessionResponse(updatedSession, events, totalEvents);
  }

  private mapToSessionResponse(
    session: any,
    events: any[],
    totalEvents: number,
  ): SessionResponseDto {
    return {
      sessionId: session.sessionId,
      status: session.status,
      language: session.language,
      startedAt: session.startedAt,
      endedAt: session.endedAt,
      metadata: session.metadata,
      events: events.map((e) => this.mapToEventResponse(e)),
      totalEvents,
    };
  }

  private mapToEventResponse(event: any): EventResponseDto {
    return {
      eventId: event.eventId,
      sessionId: event.sessionId,
      type: event.type,
      payload: event.payload,
      timestamp: event.timestamp,
    };
  }
}

