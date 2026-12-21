import dns from 'node:dns';
import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';

const CREDENTIAL_URI_PATTERN = /mongodb(\+srv)?:\/\/[^\s]+/gi;
const LOOPBACK_DNS = new Set(['127.0.0.1', '::1', '[::1]']);
const PUBLIC_DNS_SERVERS = ['1.1.1.1', '8.8.8.8'];

function configureSrvDnsIfNeeded(uri: string): void {
  if (!uri.startsWith('mongodb+srv://')) return;
  const current = dns.getServers();
  const onlyLoopback = current.length === 0 || current.every((host) => LOOPBACK_DNS.has(host));
  if (onlyLoopback) {
    // Windows c-ares sirf loopback DNS pick kare to Atlas SRV lookup fail hota hai, public DNS fallback lagao
    dns.setServers(PUBLIC_DNS_SERVERS);
  }
}

export function sanitizeMongoTarget(uri: string, dbName?: string): {
  scheme: string;
  host: string;
  dbName: string;
} {
  try {
    const parsed = new URL(uri);
    const pathDb = parsed.pathname.replace(/^\//, '').trim();
    return {
      scheme: parsed.protocol.replace(':', ''),
      host: parsed.host || 'unknown',
      dbName: dbName || pathDb || 'default',
    };
  } catch {
    return {
      scheme: uri.startsWith('mongodb+srv://') ? 'mongodb+srv' : 'mongodb',
      host: 'redacted',
      dbName: dbName || 'default',
    };
  }
}

export function scrubConnectionUri(message: string): string {
  return message.replace(CREDENTIAL_URI_PATTERN, '[REDACTED_MONGODB_URI]');
}

export async function connectDatabase(uri: string, dbName?: string): Promise<void> {
  mongoose.set('strictQuery', true);
  const target = sanitizeMongoTarget(uri, dbName);
  const connectOptions = {
    ...(dbName ? { dbName } : {}),
    serverSelectionTimeoutMS: 10_000,
    connectTimeoutMS: 10_000,
    socketTimeoutMS: 45_000,
    maxPoolSize: 10,
    retryWrites: true,
    retryReads: true,
  };

  configureSrvDnsIfNeeded(uri);

  try {
    try {
      await mongoose.connect(uri, connectOptions);
    } catch (firstErr) {
      const msg = firstErr instanceof Error ? firstErr.message : '';
      if (uri.startsWith('mongodb+srv://') && /querySrv\s+(ECONNREFUSED|ETIMEOUT|ESERVFAIL)/i.test(msg)) {
        dns.setServers(PUBLIC_DNS_SERVERS);
        await mongoose.connect(uri, connectOptions);
      } else {
        throw firstErr;
      }
    }

    if (!mongoose.connection.db) {
      throw new Error('MongoDB connection established without active database handle');
    }

    await mongoose.connection.db.admin().command({ ping: 1 });

    logger.info('Connected to MongoDB and verified readiness ping', {
      scheme: target.scheme,
      host: target.host,
      dbName: mongoose.connection.name || target.dbName,
    });
  } catch (err) {
    const safeReason = scrubConnectionUri(
      err instanceof Error ? err.message : 'Unknown database connection error',
    );
    logger.error('Failed to connect to MongoDB', {
      scheme: target.scheme,
      host: target.host,
      dbName: target.dbName,
      reason: safeReason,
    });
    throw new Error(
      `Database connection failed (${target.scheme}://${target.host}/${target.dbName}): ${safeReason}`,
    );
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('Disconnected from MongoDB');
  }
}

export function isDatabaseReady(): boolean {
  return mongoose.connection.readyState === 1;
}

export async function pingDatabase(): Promise<{ ready: boolean; dbName: string | null }> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return { ready: false, dbName: null };
  }
  try {
    await mongoose.connection.db.admin().command({ ping: 1 });
    return { ready: true, dbName: mongoose.connection.name || null };
  } catch {
    return { ready: false, dbName: null };
  }
}
