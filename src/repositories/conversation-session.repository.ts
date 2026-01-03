import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  ConversationSession,
  ConversationSessionDocument,
} from '../schemas/conversation-session.schema';

@Injectable()
export class ConversationSessionRepository {
  constructor(
    @InjectModel(ConversationSession.name)
    private sessionModel: Model<ConversationSessionDocument>,
  ) {}

  async findById(sessionId: string): Promise<ConversationSessionDocument | null> {
    return this.sessionModel.findOne({ sessionId }).exec();
  }

  async createOrUpdate(
    sessionId: string,
    data: Partial<ConversationSession>,
  ): Promise<ConversationSessionDocument> {
    return this.sessionModel
      .findOneAndUpdate(
        { sessionId },
        { $set: data },
        { upsert: true, new: true, runValidators: true },
      )
      .exec();
  }

  async updateStatus(
    sessionId: string,
    status: string,
    endedAt?: Date,
  ): Promise<ConversationSessionDocument | null> {
    const updateData: any = { status };
    if (endedAt !== undefined) {
      updateData.endedAt = endedAt;
    }
    return this.sessionModel
      .findOneAndUpdate({ sessionId }, { $set: updateData }, { new: true })
      .exec();
  }
}

