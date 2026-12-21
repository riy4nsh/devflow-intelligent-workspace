import bcrypt from 'bcryptjs';
import { pickAvatarId, type LoginInput, type RegisterInput, type UserDto } from '@devflow/shared';
import { getEnv } from '../../config/env.js';
import { RefreshSessionModel } from '../../models/RefreshSession.js';
import { UserModel, pickAvatarColor, type UserDocument } from '../../models/User.js';
import { conflict, forbidden, unauthorized } from '../../utils/appError.js';
import { logger } from '../../utils/logger.js';
import { serializeUser } from '../../utils/serializers.js';
import {
  generateRefreshToken,
  generateTokenFamily,
  hashOpaqueToken,
  parseDurationToMs,
  signAccessToken,
} from '../../utils/tokens.js';
import { withTransaction } from '../../utils/transactions.js';

export interface SessionClientMeta {
  userAgent: string;
  ipAddress: string;
}

export interface AuthResult {
  user: UserDto;
  accessToken: string;
  refreshToken: string;
}

function getBcryptRounds(): number {
  return getEnv().NODE_ENV === 'test' ? 6 : 12;
}

function computeRefreshExpiry(): Date {
  const ttlMs = parseDurationToMs(getEnv().REFRESH_TOKEN_TTL);
  return new Date(Date.now() + ttlMs);
}

async function createSessionForUser(
  user: UserDocument,
  meta: SessionClientMeta,
): Promise<AuthResult> {
  const refreshToken = generateRefreshToken();
  const tokenHash = hashOpaqueToken(refreshToken);
  const tokenFamily = generateTokenFamily();

  await RefreshSessionModel.create({
    userId: user._id,
    tokenFamily,
    tokenHash,
    expiresAt: computeRefreshExpiry(),
    userAgent: meta.userAgent.slice(0, 300),
    ipAddress: meta.ipAddress.slice(0, 100),
  });

  const accessToken = signAccessToken({
    sub: user._id.toString(),
    globalRole: user.globalRole,
    tv: user.tokenVersion,
  });

  return {
    user: serializeUser(user),
    accessToken,
    refreshToken,
  };
}

export async function registerUser(
  input: RegisterInput,
  meta: SessionClientMeta,
): Promise<AuthResult> {
  const existing = await UserModel.findOne({ email: input.email });
  if (existing) {
    throw conflict('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, getBcryptRounds());
  const user = await UserModel.create({
    name: input.name,
    email: input.email,
    passwordHash,
    globalRole: 'user',
    status: 'active',
    avatarId: pickAvatarId(input.email),
    avatarColor: pickAvatarColor(input.email),
  });

  return createSessionForUser(user, meta);
}

export async function loginUser(
  input: LoginInput,
  meta: SessionClientMeta,
): Promise<AuthResult> {
  const user = await UserModel.findOne({ email: input.email }).select('+passwordHash');
  if (!user) {
    throw unauthorized('Invalid email or password');
  }

  const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!isPasswordValid) {
    throw unauthorized('Invalid email or password');
  }

  if (user.status !== 'active') {
    throw forbidden('Account is suspended');
  }

  return createSessionForUser(user, meta);
}

export async function rotateRefreshSession(
  rawRefreshToken: string | undefined,
  meta: SessionClientMeta,
): Promise<AuthResult> {
  if (!rawRefreshToken) {
    throw unauthorized('Refresh token missing');
  }

  const tokenHash = hashOpaqueToken(rawRefreshToken);
  const existingSession = await RefreshSessionModel.findOne({ tokenHash });
  if (!existingSession) {
    throw unauthorized('Invalid refresh session');
  }

  const now = new Date();

  if (existingSession.revokedAt) {
    // Purana ya revoked refresh token dobara aaya matlab token leak ho sakta hai, poori family revoke karo
    await RefreshSessionModel.updateMany(
      { tokenFamily: existingSession.tokenFamily, revokedAt: null },
      { $set: { revokedAt: now, revokedReason: 'reuse_detected' } },
    );
    logger.warn('Refresh token reuse detected; revoked token family', {
      userId: existingSession.userId.toString(),
      tokenFamily: existingSession.tokenFamily,
    });
    throw unauthorized('Refresh token reuse detected. Please sign in again.');
  }

  if (existingSession.expiresAt <= now) {
    existingSession.revokedAt = now;
    existingSession.revokedReason = 'expired';
    await existingSession.save();
    throw unauthorized('Refresh session expired');
  }

  const user = await UserModel.findById(existingSession.userId);
  if (!user) {
    existingSession.revokedAt = now;
    existingSession.revokedReason = 'user_deleted';
    await existingSession.save();
    throw unauthorized('User account no longer exists');
  }

  if (user.status !== 'active') {
    await RefreshSessionModel.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: now, revokedReason: 'user_suspended' } },
    );
    throw forbidden('Account is suspended');
  }

  const nextRefreshToken = generateRefreshToken();
  const nextTokenHash = hashOpaqueToken(nextRefreshToken);

  await withTransaction(async (session) => {
    const [nextSession] = await RefreshSessionModel.create(
      [
        {
          userId: user._id,
          tokenFamily: existingSession.tokenFamily,
          tokenHash: nextTokenHash,
          expiresAt: computeRefreshExpiry(),
          userAgent: meta.userAgent.slice(0, 300),
          ipAddress: meta.ipAddress.slice(0, 100),
        },
      ],
      { session },
    );

    const updated = await RefreshSessionModel.updateOne(
      { _id: existingSession._id, revokedAt: null },
      {
        $set: {
          revokedAt: now,
          revokedReason: 'rotated',
          replacedBySessionId: nextSession._id,
        },
      },
      { session },
    );

    if (updated.modifiedCount !== 1) {
      throw unauthorized('Refresh session was already rotated');
    }
  });

  const accessToken = signAccessToken({
    sub: user._id.toString(),
    globalRole: user.globalRole,
    tv: user.tokenVersion,
  });

  return {
    user: serializeUser(user),
    accessToken,
    refreshToken: nextRefreshToken,
  };
}

export async function revokeSingleSession(rawRefreshToken: string | undefined): Promise<void> {
  if (!rawRefreshToken) {
    return;
  }
  const tokenHash = hashOpaqueToken(rawRefreshToken);
  await RefreshSessionModel.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: 'logout' } },
  );
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await Promise.all([
    RefreshSessionModel.updateMany(
      { userId, revokedAt: null },
      { $set: { revokedAt: new Date(), revokedReason: 'logout_all' } },
    ),
    UserModel.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } }),
  ]);
}
