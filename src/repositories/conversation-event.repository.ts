import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  ConversationEvent,
  ConversationEventDocument,
} from '../schemas/conversation-event.schema';

@Injectable()
export class ConversationEventRepository {
  constructor(
    @InjectModel(ConversationEvent.name)
    private eventModel: Model<ConversationEventDocument>,
  ) {}

  async findBySessionIdAndEventId(
    sessionId: string,
    eventId: string,
  ): Promise<ConversationEventDocument | null> {
    return this.eventModel.findOne({ sessionId, eventId }).exec();
  }

  async create(
    event: Partial<ConversationEvent>,
  ): Promise<ConversationEventDocument> {
    const newEvent = new this.eventModel(event);
    return newEvent.save();
  }

  async findBySessionId(
    sessionId: string,
    limit: number,
    offset: number,
  ): Promise<ConversationEventDocument[]> {
    return this.eventModel
      .find({ sessionId })
      .sort({ timestamp: 1 })
      .skip(offset)
      .limit(limit)
      .exec();
  }

  async countBySessionId(sessionId: string): Promise<number> {
    return this.eventModel.countDocuments({ sessionId }).exec();
  }
}

