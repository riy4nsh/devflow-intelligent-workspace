import fs from 'node:fs';
import path from 'node:path';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const dataDir = path.resolve(process.cwd(), '.mongo-data');
fs.mkdirSync(dataDir, { recursive: true });

const port = Number(process.env.MONGO_PORT || 27017);

async function start() {
  const replSet = await MongoMemoryReplSet.create({
    replSet: {
      name: 'rs0',
      count: 1,
      storageEngine: 'wiredTiger',
      dbName: 'devflow_dev',
    },
    instanceOpts: [
      {
        port,
        dbPath: dataDir,
        storageEngine: 'wiredTiger',
      },
    ],
  });

  const uri = replSet.getUri('devflow_dev');
  console.log(`Local MongoDB replica set running at: ${uri}`);
  console.log(`Data directory: ${dataDir}`);
  console.log('Press Ctrl+C to stop.');

  const shutdown = async () => {
    console.log('\nStopping local MongoDB replica set...');
    await replSet.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start local MongoDB replica set:', err);
  process.exit(1);
});
