import { IsString, IsOptional, IsObject, IsEnum, IsDateString } from 'class-validator';
import { SessionStatus } from '../schemas/conversation-session.schema';

export class CreateSessionDto {
  @IsString()
  sessionId: string;

  @IsOptional()
  @IsEnum(SessionStatus)
  status?: SessionStatus;

  @IsString()
  language: string;

  @IsDateString()
  startedAt: string;

  @IsOptional()
  @IsDateString()
  endedAt?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}

