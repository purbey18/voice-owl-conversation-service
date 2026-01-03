import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  ValidationPipe,
  UsePipes,
} from '@nestjs/common';
import { ConversationSessionService } from '../services/conversation-session.service';
import { CreateSessionDto } from '../dto/create-session.dto';
import { CreateEventDto } from '../dto/create-event.dto';
import { SessionResponseDto } from '../dto/session-response.dto';
import { PaginationQueryDto } from '../dto/pagination-query.dto';

@Controller('sessions')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class ConversationSessionController {
  constructor(
    private readonly sessionService: ConversationSessionService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async createOrGetSession(
    @Body() createSessionDto: CreateSessionDto,
  ): Promise<SessionResponseDto> {
    return this.sessionService.createOrGetSession(createSessionDto);
  }

  @Post(':sessionId/events')
  @HttpCode(HttpStatus.CREATED)
  async addEvent(
    @Param('sessionId') sessionId: string,
    @Body() createEventDto: CreateEventDto,
  ): Promise<SessionResponseDto> {
    await this.sessionService.addEvent(sessionId, createEventDto);
    // Return the full session with events
    return this.sessionService.getSession(sessionId);
  }

  @Get(':sessionId')
  async getSession(
    @Param('sessionId') sessionId: string,
    @Query() paginationQuery: PaginationQueryDto,
  ): Promise<SessionResponseDto> {
    const limit = paginationQuery.limit || 100;
    const offset = paginationQuery.offset || 0;
    return this.sessionService.getSession(sessionId, limit, offset);
  }

  @Post(':sessionId/complete')
  @HttpCode(HttpStatus.OK)
  async completeSession(
    @Param('sessionId') sessionId: string,
  ): Promise<SessionResponseDto> {
    return this.sessionService.completeSession(sessionId);
  }
}

