import { closeDb, initializeDb } from '~/server/db';

export default defineNitroPlugin(async nitroApp => {
    // Initialize database and run migrations on startup
    await initializeDb();

    // Close database on shutdown
    nitroApp.hooks.hook('close', async () => {
        await closeDb();
    });
});
