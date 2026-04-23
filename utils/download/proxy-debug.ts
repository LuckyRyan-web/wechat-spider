export type ProxyDebugSource = 'private' | 'public' | 'direct' | 'unknown';

interface ProxyDebugRequestOptions {
    context: string;
    targetUrl: string;
    proxy?: string;
    proxySource?: ProxyDebugSource;
    authorization?: string;
    headers?: Record<string, string>;
}

interface ProxyDebugResponseOptions extends ProxyDebugRequestOptions {
    response: Response;
    startedAt?: number;
}

interface ProxyDebugSuccessOptions extends ProxyDebugRequestOptions {
    startedAt?: number;
}

interface ProxyDebugErrorOptions extends ProxyDebugRequestOptions {
    error: unknown;
    startedAt?: number;
}

export function isPrivateProxyDebugEnabled(): boolean {
    try {
        const config = useRuntimeConfig();
        return config.public.debugPrivateProxy === true || String(config.public.debugPrivateProxy) === '1';
    } catch {
        return false;
    }
}

function now(): number {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
        return performance.now();
    }

    return Date.now();
}

function durationMs(startedAt?: number): number | undefined {
    if (startedAt === undefined) {
        return undefined;
    }

    return Math.round(now() - startedAt);
}

function sanitizeUrl(rawUrl?: string): { url: string; origin: string } {
    if (!rawUrl) {
        return { url: '', origin: '' };
    }

    try {
        const parsed = new URL(rawUrl);
        return {
            url: `${parsed.origin}${parsed.pathname}`,
            origin: parsed.origin,
        };
    } catch {
        return {
            url: rawUrl.split('?')[0],
            origin: '',
        };
    }
}

function buildRequestPayload(options: ProxyDebugRequestOptions) {
    const proxy = sanitizeUrl(options.proxy);
    const target = sanitizeUrl(options.targetUrl);

    return {
        context: options.context,
        viaProxy: Boolean(options.proxy),
        proxySource: options.proxy ? options.proxySource || 'unknown' : 'direct',
        proxy: proxy.url || undefined,
        proxyOrigin: proxy.origin || undefined,
        target: target.url,
        targetOrigin: target.origin,
        authorization: Boolean(options.authorization),
        headerKeys: Object.keys(options.headers || {}).sort(),
    };
}

export function logPrivateProxyRequest(options: ProxyDebugRequestOptions): number | undefined {
    if (!isPrivateProxyDebugEnabled()) {
        return undefined;
    }

    const startedAt = now();
    console.debug('[private-proxy] request', buildRequestPayload(options));

    return startedAt;
}

export function logPrivateProxySelection(options: ProxyDebugRequestOptions): void {
    if (!isPrivateProxyDebugEnabled()) {
        return;
    }

    console.log('[private-proxy] selected', buildRequestPayload(options));
}

export function logPrivateProxyResponse(options: ProxyDebugResponseOptions): void {
    if (!isPrivateProxyDebugEnabled()) {
        return;
    }

    console.debug('[private-proxy] response', {
        ...buildRequestPayload(options),
        ok: options.response.ok,
        status: options.response.status,
        statusText: options.response.statusText,
        durationMs: durationMs(options.startedAt),
    });
}

export function logPrivateProxySuccess(options: ProxyDebugSuccessOptions): void {
    if (!isPrivateProxyDebugEnabled()) {
        return;
    }

    console.debug('[private-proxy] response', {
        ...buildRequestPayload(options),
        ok: true,
        durationMs: durationMs(options.startedAt),
    });
}

export function logPrivateProxyError(options: ProxyDebugErrorOptions): void {
    if (!isPrivateProxyDebugEnabled()) {
        return;
    }

    const message = options.error instanceof Error ? options.error.message : String(options.error);
    console.debug('[private-proxy] error', {
        ...buildRequestPayload(options),
        message,
        durationMs: durationMs(options.startedAt),
    });
}
