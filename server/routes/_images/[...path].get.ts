import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { getImageDir } from '~/server/services/images';

const MIME_MAP: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.bmp': 'image/bmp',
};

export default defineEventHandler(async event => {
    const path = getRouterParam(event, 'path');
    if (!path) {
        throw createError({ statusCode: 400, statusMessage: 'path is required' });
    }

    // path format: {fakeid}/{filename}
    const parts = path.split('/');
    if (parts.length !== 2) {
        throw createError({ statusCode: 400, statusMessage: 'Invalid path format' });
    }

    const [fakeid, filename] = parts;

    // Prevent path traversal
    if (filename.includes('..') || fakeid.includes('..')) {
        throw createError({ statusCode: 403, statusMessage: 'Forbidden' });
    }

    const filePath = join(getImageDir(fakeid), filename);

    try {
        const data = await readFile(filePath);
        const ext = extname(filename).toLowerCase();
        const contentType = MIME_MAP[ext] || 'application/octet-stream';

        setResponseHeader(event, 'Content-Type', contentType);
        setResponseHeader(event, 'Cache-Control', 'public, max-age=31536000');
        return data;
    } catch {
        throw createError({ statusCode: 404, statusMessage: 'Image not found' });
    }
});
