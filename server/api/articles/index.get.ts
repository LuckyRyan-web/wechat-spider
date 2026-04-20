import { getArticlesByFakeid, getAllArticles, getArticleCount, getAllArticleCount } from '~/server/db/articles';

interface ArticlesQuery {
  fakeid?: string;
  limit?: number;
  offset?: number;
}

export default defineEventHandler((event) => {
  const query = getQuery<ArticlesQuery>(event);
  const limit = Number(query.limit) || 100;
  const offset = Number(query.offset) || 0;

  if (query.fakeid) {
    const articles = getArticlesByFakeid(query.fakeid, limit, offset);
    const total = getArticleCount(query.fakeid);
    return { articles, total, limit, offset };
  }

  const articles = getAllArticles(limit, offset);
  const total = getAllArticleCount();
  return { articles, total, limit, offset };
});
