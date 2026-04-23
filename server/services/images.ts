import { createHash } from 'node:crypto';
import { mkdir, writeFile, access } from 'node:fs/promises';
import { resolve, join } from 'node:path';

const USER_AGENT =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

/**
 * Get the image storage directory for a given account.
 * Path: {dataDir}/images/{fakeid}/
 */
export function getImageDir(fakeid: string): string {
    const runtimeConfig = useRuntimeConfig();
    const dbPath = runtimeConfig.dbPath || '.data/db.sqlite';
    const dataDir = resolve(dbPath, '..');
    return join(dataDir, 'images', fakeid);
}

function hashUrl(url: string): string {
    return createHash('sha256').update(url).digest('hex').slice(0, 16);
}

function getExtFromUrl(url: string): string {
    try {
        const u = new URL(url);
        const wxFmt = u.searchParams.get('wx_fmt');
        if (wxFmt) return wxFmt === 'jpeg' ? 'jpg' : wxFmt;
    } catch {}
    const match = url.match(/\.(jpg|jpeg|png|gif|webp|svg|bmp)/i);
    return match ? match[1].toLowerCase() : 'jpg';
}

/**
 * Download an image and save it to local filesystem.
 * Returns the filename and local path, or null if download failed.
 * Skips download if the file already exists (dedup by URL hash).
 */
export async function downloadAndSaveImage(
    url: string,
    fakeid: string
): Promise<{ filename: string; localPath: string } | null> {
    try {
        const dir = getImageDir(fakeid);
        await mkdir(dir, { recursive: true });

        const ext = getExtFromUrl(url);
        const filename = `${hashUrl(url)}.${ext}`;
        const localPath = join(dir, filename);

        // Skip if already downloaded
        try {
            await access(localPath);
            return { filename, localPath };
        } catch {
            // File doesn't exist, proceed to download
        }

        const response = await fetch(url, {
            headers: {
                'User-Agent': USER_AGENT,
                Referer: 'https://mp.weixin.qq.com/',
            },
            signal: AbortSignal.timeout(15000),
        });

        if (!response.ok) {
            console.warn(`[images] Failed to download ${url}: HTTP ${response.status}`);
            return null;
        }

        const buffer = Buffer.from(await response.arrayBuffer());
        await writeFile(localPath, buffer);

        return { filename, localPath };
    } catch (err: any) {
        console.warn(`[images] Download error for ${url}:`, err?.message);
        return null;
    }
}
