const { env, assertEnv } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const app = require('./app');

const startServer = async () => {
  assertEnv();

  await connectDB();

  const server = app.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`[server] PortfolioGenie API listening on http://localhost:${env.port}`);
    // eslint-disable-next-line no-console
    console.log(`[server] Environment: ${env.nodeEnv}`);
  });

  const shutdown = (signal) => {
    // eslint-disable-next-line no-console
    console.log(`\n[server] ${signal} received. Shutting down gracefully...`);

    server.close(async () => {
      try {
        await disconnectDB();
        // eslint-disable-next-line no-console
        console.log('[server] Closed remaining connections. Bye.');
        process.exit(0);
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error('[server] Error during shutdown:', error.message);
        process.exit(1);
      }
    });

    // Force exit if connections refuse to close.
    setTimeout(() => process.exit(1), 10000).unref();
  };

  ['SIGINT', 'SIGTERM'].forEach((signal) => {
    process.on(signal, () => shutdown(signal));
  });

  return server;
};

process.on('unhandledRejection', (reason) => {
  // eslint-disable-next-line no-console
  console.error('[server] Unhandled promise rejection:', reason);
});

process.on('uncaughtException', (error) => {
  // eslint-disable-next-line no-console
  console.error('[server] Uncaught exception:', error);
  process.exit(1);
});

startServer().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('[server] Failed to start:', error.message);
  process.exit(1);
});
