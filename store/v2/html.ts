import { saveServerArticleHtml } from '~/apis/server';
import { db } from './db';

export interface HtmlAsset {
  fakeid: string;
  url: string;
  file: Blob;
  title: string;
  commentID: string | null;
}

/**
 * 更新 html 缓存
 * @param html 缓存
 */
export async function updateHtmlCache(html: HtmlAsset): Promise<boolean> {
  const saved = await db.transaction('rw', 'html', async () => {
    await db.html.put(html);
    return true;
  });

  try {
    await saveServerArticleHtml(html.url, await html.file.text(), {
      fakeid: html.fakeid,
      title: html.title,
    });
  } catch (e) {
    console.error('写入服务端 HTML 缓存失败:', e);
  }

  return saved;
}

/**
 * 获取 asset 缓存
 * @param url
 */
export async function getHtmlCache(url: string): Promise<HtmlAsset | undefined> {
  return db.html.get(url);
}
