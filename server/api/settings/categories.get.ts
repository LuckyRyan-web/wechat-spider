import { getAiCategories } from '~/server/repositories/settings';

export default defineEventHandler(async () => ({
    categories: await getAiCategories(),
}));
