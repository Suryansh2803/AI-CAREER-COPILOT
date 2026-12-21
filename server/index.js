import 'dotenv/config';
import app from './app.js';
import { connectDB, disconnectDB } from './config/database.js';

const port = process.env.PORT || 5000;

try {
  await connectDB();
  const server = app.listen(port, () => console.log(`API listening on port ${port}`));
  let stopping = false;
  function shutdown() {
    if (stopping) return;
    stopping = true;
    setTimeout(() => process.exit(1), 10000).unref();
    server.close(async (error) => {
      try {
        await disconnectDB();
        if (error) process.exitCode = 1;
      } catch {
        process.exitCode = 1;
      }
    });
  }
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
} catch (error) {
  console.error('Failed to start API:', error.message);
  await disconnectDB();
  process.exitCode = 1;
}
