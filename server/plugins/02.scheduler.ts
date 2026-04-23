import { startScheduler, stopScheduler } from '~/server/scheduler';

export default defineNitroPlugin(nitroApp => {
    // Start scheduler after database is ready
    startScheduler();

    // Stop scheduler on shutdown
    nitroApp.hooks.hook('close', () => {
        stopScheduler();
    });
});
