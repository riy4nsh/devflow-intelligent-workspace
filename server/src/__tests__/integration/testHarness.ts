import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import type { Express } from 'express';
import { createApp } from '../../app.js';
import { connectDatabase, disconnectDatabase } from '../../config/database.js';
import { resetEnvCache } from '../../config/env.js';

export interface IntegrationContext {
  app: Express;
  replSet: MongoMemoryReplSet;
}

export async function setupIntegrationDb(): Promise<IntegrationContext> {
  const replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });

  const uri = replSet.getUri('devflow_integration_test');
  process.env.NODE_ENV = 'test';
  process.env.APP_URL = 'http://localhost:5000';
  process.env.MONGODB_URI = uri;
  process.env.MONGODB_DB_NAME = 'devflow_integration_test';
  process.env.JWT_ACCESS_SECRET = 'integration-test-access-secret-minimum-32-chars';
  process.env.JWT_REFRESH_SECRET = 'integration-test-refresh-secret-minimum-32-chars';
  process.env.ACCESS_TOKEN_TTL = '15m';
  process.env.REFRESH_TOKEN_TTL = '7d';
  process.env.CORS_ORIGIN = 'http://localhost:5173';
  process.env.COOKIE_SECURE = 'false';
  process.env.COOKIE_SAME_SITE = 'lax';
  process.env.CLIENT_URL = 'http://localhost:5173';
  process.env.API_BASE_URL = 'http://localhost:5000/api/v1';
  process.env.RATE_LIMIT_MAX = '10000';
  process.env.AUTH_RATE_LIMIT_MAX = '1000';
  process.env.LOG_LEVEL = 'silent';
  resetEnvCache();

  await connectDatabase(uri, 'devflow_integration_test');
  const app = createApp();
  return { app, replSet };
}

export async function clearIntegrationDb(): Promise<void> {
  const collections = mongoose.connection.collections;
  for (const collection of Object.values(collections)) {
    await collection.deleteMany({});
  }
}

export async function teardownIntegrationDb(ctx: IntegrationContext): Promise<void> {
  await disconnectDatabase();
  await ctx.replSet.stop();
}
