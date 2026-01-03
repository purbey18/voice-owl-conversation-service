import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConversationSessionController } from './controllers/conversation-session.controller';
import { ConversationSessionService } from './services/conversation-session.service';
import { ConversationSessionRepository } from './repositories/conversation-session.repository';
import { ConversationEventRepository } from './repositories/conversation-event.repository';
import {
  ConversationSession,
  ConversationSessionSchema,
} from './schemas/conversation-session.schema';
import {
  ConversationEvent,
  ConversationEventSchema,
} from './schemas/conversation-event.schema';

@Module({
  imports: [
    MongooseModule.forRoot(
      process.env.MONGODB_URI || 'mongodb://localhost:27017/voice-owl',
    ),
    MongooseModule.forFeature([
      { name: ConversationSession.name, schema: ConversationSessionSchema },
      { name: ConversationEvent.name, schema: ConversationEventSchema },
    ]),
  ],
  controllers: [ConversationSessionController],
  providers: [
    ConversationSessionService,
    ConversationSessionRepository,
    ConversationEventRepository,
  ],
})
export class AppModule {}

