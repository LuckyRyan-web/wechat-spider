// local-proxy.mjs
import http from 'node:http';

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '127.0.0.1';
const PROXY_AUTH = process.env.PROXY_AUTH || '';

const allowedHosts = new Set([
    'mp.weixin.qq.com',
    'mmbiz.qpic.cn',
    'mmbiz.qlogo.cn',
    'res.wx.qq.com',
    'mpvideo.qpic.cn',
    'vweixinthumb.tc.qq.com',
]);

function writeJson(res, status, data) {
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,OPTIONS',
        'Access-Control-Allow-Headers': '*',
        'Cache-Control': 'no-store',
    });
    res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
    if (!req.url) {
        return writeJson(res, 400, { error: 'missing request url' });
    }

    if (req.method === 'OPTIONS') {
        res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET,OPTIONS',
            'Access-Control-Allow-Headers': '*',
            'Cache-Control': 'no-store',
        });
        res.end();
        return;
    }

    if (req.method !== 'GET') {
        return writeJson(res, 405, { error: 'method not allowed' });
    }

    try {
        const incoming = new URL(req.url, `http://${req.headers.host}`);
        const target = incoming.searchParams.get('url');
        const headersRaw = incoming.searchParams.get('headers');
        const authorization = incoming.searchParams.get('authorization') || '';

        if (!target) {
            return writeJson(res, 400, { error: 'missing query parameter: url' });
        }

        if (PROXY_AUTH && authorization !== PROXY_AUTH) {
            return writeJson(res, 403, { error: 'invalid authorization' });
        }

        const targetUrl = new URL(target);

        if (!['http:', 'https:'].includes(targetUrl.protocol)) {
            return writeJson(res, 400, { error: 'unsupported protocol' });
        }

        if (!allowedHosts.has(targetUrl.hostname)) {
            return writeJson(res, 403, {
                error: 'target host is not allowed',
                host: targetUrl.hostname,
            });
        }

        let extraHeaders = {};
        if (headersRaw) {
            try {
                extraHeaders = JSON.parse(headersRaw);
            } catch {
                return writeJson(res, 400, { error: 'invalid headers json' });
            }
        }

        const upstreamHeaders = new Headers();

        for (const [key, value] of Object.entries(extraHeaders)) {
            if (typeof value === 'string' && value.length > 0) {
                upstreamHeaders.set(key, value);
            }
        }

        if (!upstreamHeaders.has('user-agent')) {
            upstreamHeaders.set(
                'user-agent',
                'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
            );
        }

        if (!upstreamHeaders.has('referer')) {
            upstreamHeaders.set('referer', 'https://mp.weixin.qq.com/');
        }

        if (!upstreamHeaders.has('origin')) {
            upstreamHeaders.set('origin', 'https://mp.weixin.qq.com');
        }

        const upstream = await fetch(targetUrl, {
            method: 'GET',
            headers: upstreamHeaders,
            redirect: 'follow',
        });

        const responseHeaders = {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET,OPTIONS',
            'Access-Control-Allow-Headers': '*',
            'Cache-Control': 'no-store',
            'Content-Type': upstream.headers.get('content-type') || 'application/octet-stream',
        };

        res.writeHead(upstream.status, responseHeaders);

        const arrayBuffer = await upstream.arrayBuffer();
        res.end(Buffer.from(arrayBuffer));
    } catch (error) {
        return writeJson(res, 500, {
            error: 'proxy request failed',
            detail: error instanceof Error ? error.message : String(error),
        });
    }
});

server.listen(PORT, HOST, () => {
    console.log(`local proxy listening on http://${HOST}:${PORT}`);
});
