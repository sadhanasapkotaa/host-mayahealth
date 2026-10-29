import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { Model, Types } from 'mongoose';

import { RefreshToken, RefreshTokenDocument } from './refresh-token.schema.js';

@Injectable()
export class RefreshTokenService {
  private readonly refreshTokenExpiresInDays = 30;

  constructor(
    @InjectModel(RefreshToken.name)
    private readonly refreshTokenModel: Model<RefreshTokenDocument>,
  ) {}

  async create(memberId: string, sessionId?: string, passwordVersion = 0) {
    const rawToken = randomBytes(64).toString('hex');

    const currentSessionId = sessionId ?? randomUUID();

    const tokenHash = this.hashToken(rawToken);

    const expiresAt = new Date();

    expiresAt.setDate(expiresAt.getDate() + this.refreshTokenExpiresInDays);

    await this.refreshTokenModel.create({
      memberId: new Types.ObjectId(memberId),
      passwordVersion,
      sessionId: currentSessionId,
      tokenHash,
      expiresAt,
      revokedAt: null,
      replacedByTokenHash: null,
    });

    return {
      token: rawToken,
      expiresAt,
      sessionId: currentSessionId,
    };
  }

  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  async validate(token: string) {
    const tokenHash = this.hashToken(token);

    const refreshToken = await this.refreshTokenModel.findOne({
      tokenHash,
      revokedAt: null,
    });

    if (!refreshToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (refreshToken.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Refresh token has expired');
    }

    return refreshToken;
  }

  async rotate(token: string) {
    const storedToken = await this.validate(token);

    const newToken = await this.create(
      storedToken.memberId.toString(),
      storedToken.sessionId,
      storedToken.passwordVersion ?? 0,
    );

    storedToken.revokedAt = new Date();

    storedToken.replacedByTokenHash = this.hashToken(newToken.token);

    await storedToken.save();

    return {
      refreshToken: newToken.token,
      expiresAt: newToken.expiresAt,
      memberId: storedToken.memberId.toString(),
      passwordVersion: storedToken.passwordVersion ?? 0,
      sessionId: storedToken.sessionId,
    };
  }

  async revoke(token: string) {
    const tokenHash = this.hashToken(token);

    const refreshToken = await this.refreshTokenModel.findOne({
      tokenHash,
      revokedAt: null,
    });

    if (!refreshToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    refreshToken.revokedAt = new Date();

    await refreshToken.save();

    return {
      success: true,
    };
  }

  async revokeAllForMember(memberId: string) {
    await this.refreshTokenModel.updateMany(
      {
        memberId: new Types.ObjectId(memberId),
        revokedAt: null,
      },
      {
        $set: {
          revokedAt: new Date(),
        },
      },
    );

    return {
      success: true,
    };
  }

  async validateSession(memberId: string, sessionId: string) {
    const activeSession = await this.refreshTokenModel.findOne({
      memberId: new Types.ObjectId(memberId),
      sessionId,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });

    if (!activeSession) {
      throw new UnauthorizedException(
        'Session has expired. Please log in again.',
      );
    }

    return true;
  }
}
