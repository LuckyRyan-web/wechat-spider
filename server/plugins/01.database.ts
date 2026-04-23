import { getDb, closeDb } from '~/server/db';

export default defineNitroPlugin(nitroApp => {
    // Initialize database and run migrations on startup
    getDb();

    // Close database on shutdown
    nitroApp.hooks.hook('close', () => {
        closeDb();
    });
});
