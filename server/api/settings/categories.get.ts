import { getAiCategories } from '~/server/db/settings';

export default defineEventHandler(() => ({
    categories: getAiCategories(),
}));
