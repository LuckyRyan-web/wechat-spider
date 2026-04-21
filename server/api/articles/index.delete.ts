import { deleteArticlesWithRelatedData } from '~/server/db/articles';

interface DeleteArticleQuery {
  link?: string;
}

export default defineEventHandler(event => {
  const query = getQuery<DeleteArticleQuery>(event);

  if (!query.link) {
    throw createError({ statusCode: 400, statusMessage: 'link is required' });
  }

  const deleted_count = deleteArticlesWithRelatedData([query.link]);
  return { success: true, deleted_count };
});
