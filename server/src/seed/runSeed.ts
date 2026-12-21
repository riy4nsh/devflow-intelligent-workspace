import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { getEnv } from '../config/env.js';
import { seedDemoData } from './seedDemo.js';

async function main() {
  const env = getEnv();
  await connectDatabase(env.MONGODB_URI, env.MONGODB_DB_NAME);
  try {
    const summary = await seedDemoData();
    console.log('DevFlow sample workspace seeded successfully:');
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await disconnectDatabase();
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
