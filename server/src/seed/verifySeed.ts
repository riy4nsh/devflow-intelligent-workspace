import assert from 'node:assert/strict';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { resetEnvCache } from '../config/env.js';
import { assertSafeSeedEnvironment, seedDemoData } from './seedDemo.js';

async function main() {
  assert.throws(
    () => assertSafeSeedEnvironment('production', 'mongodb://localhost:27017/devflow', 'devflow'),
    /production/i,
    'Seed must refuse production NODE_ENV',
  );

  assert.throws(
    () =>
      assertSafeSeedEnvironment('development', 'mongodb://localhost:27017/devflow_prod', 'devflow'),
    /production/i,
    'Seed must refuse production database URI',
  );

  assert.throws(
    () => assertSafeSeedEnvironment('development', 'mongodb://localhost:27017/devflow', 'prod_db'),
    /production/i,
    'Seed must refuse production database name',
  );

  const replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });

  try {
    const uri = replSet.getUri('devflow_seed_verify');
    process.env.NODE_ENV = 'test';
    process.env.MONGODB_URI = uri;
    process.env.MONGODB_DB_NAME = 'devflow_seed_verify';
    process.env.JWT_ACCESS_SECRET = 'seed-verify-access-secret-minimum-32-chars-ok';
    process.env.JWT_REFRESH_SECRET = 'seed-verify-refresh-secret-minimum-32-chars-ok';
    resetEnvCache();

    await connectDatabase(uri, 'devflow_seed_verify');

    const firstRun = await seedDemoData();
    const secondRun = await seedDemoData();

    assert.deepEqual(
      secondRun,
      firstRun,
      'Repeated seed execution must be strictly idempotent and create zero duplicates',
    );

    assert.ok(firstRun.users >= 5, 'Expected seeded fictional users');
    assert.ok(firstRun.projects >= 3, 'Expected seeded sample projects');
    assert.ok(firstRun.workItems >= 15, 'Expected seeded tasks and bugs');
    assert.ok(firstRun.comments >= 3, 'Expected seeded comments');
    assert.ok(firstRun.activities >= 6, 'Expected seeded activity events');

    console.log('Seed verification passed (production guard + idempotency confirmed):');
    console.log(JSON.stringify(secondRun, null, 2));
  } finally {
    await disconnectDatabase();
    await replSet.stop();
  }
}

main().catch((err) => {
  console.error('Seed verification failed:', err);
  process.exit(1);
});
