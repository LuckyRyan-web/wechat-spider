import dayjs from 'dayjs';
import PQueue from 'p-queue';
import { sleep } from '#shared/utils/helpers';
import usePreferences from '~/composables/usePreferences';
import { PUBLIC_PROXY_LIST } from '~/config/public-proxy';
import type { Preferences } from '~/types/preferences';
import type { DownloadableArticle } from '~/types/types';
import type { AudioResource, VideoResource } from '~/types/video';
import { ProxyManager } from '~/utils/download/ProxyManager';
import type { ProxyDebugSource } from '~/utils/download/proxy-debug';

// 使用代理下载的资源类型
type DownloadResource =
    | string
    | HTMLLinkElement
    | HTMLImageElement
    | DownloadableArticle
    | AudioResource
    | VideoResource;

// 资源下载函数，返回资源大小
type DownloadFn<T extends DownloadResource> = (
    resource: T,
    proxy: string,
    proxySource: ProxyDebugSource
) => Promise<number>;

// 资源下载结果
export interface DownloadResult {
    // 总耗时 (s)
    totalTime: number;

    // 是否成功
    success: boolean;

    // 重试次数
    attempts: number;

    // 资源url
    url: string;

    // 资源大小
    size: number;
}

function now() {
    return dayjs(new Date()).format('HH:mm:ss.SSS');
}

const preferences: Ref<Preferences> = usePreferences() as unknown as Ref<Preferences>;

function getConfiguredProxyList(): { proxies: string[]; source: ProxyDebugSource } {
    const privateProxy = ((preferences.value as Preferences).privateProxyList || []).filter(
        proxy => proxy.length > 0 && proxy.startsWith('http')
    );

    if (privateProxy.length > 0) {
        return { proxies: privateProxy, source: 'private' };
    }

    return { proxies: PUBLIC_PROXY_LIST, source: 'public' };
}

/**
 * 使用代理 proxy 下载资源
 * @param proxy
 * @param resource
 * @param downloadFn
 */
async function downloadResource<T extends DownloadResource>(
    proxy: string,
    proxySource: ProxyDebugSource,
    resource: T,
    downloadFn: DownloadFn<T>
): Promise<[boolean, number]> {
    try {
        // 执行下载任务
        const size = await downloadFn(resource, proxy, proxySource);
        return [true, size];
    } catch (error) {
        return [false, 0];
    }
}

/**
 * 使用代理池下载资源
 * @param pool
 * @param resource
 * @param downloadFn
 * @param useProxy
 * @param maxRetries
 */
async function downloadWithRetry<T extends DownloadResource>(
    proxyManager: ProxyManager,
    resource: T,
    downloadFn: DownloadFn<T>,
    proxySource: ProxyDebugSource,
    useProxy = true,
    maxRetries = 10
): Promise<DownloadResult> {
    let attempts = 0;
    let isSuccess = false;
    let size: number = 0;

    let resourceURL: string;
    if (resource instanceof HTMLLinkElement) {
        resourceURL = resource.href;
    } else if (resource instanceof HTMLImageElement) {
        resourceURL = resource.src || resource.dataset.src!;
    } else if (typeof resource === 'string') {
        resourceURL = resource;
    } else {
        resourceURL = resource.url;
    }

    const startTime = Date.now();

    while (attempts < maxRetries) {
        let success: boolean;

        if (useProxy) {
            // 使用代理下载
            const proxy = proxyManager.getBestProxy();
            [success, size] = await downloadResource<T>(proxy, proxySource, resource, downloadFn);
            if (success) {
                proxyManager.recordSuccess(proxy);
            } else {
                proxyManager.recordFailure(proxy);
            }
        } else {
            // 不使用代理下载
            [success, size] = await downloadResource<T>('', 'direct', resource, downloadFn);
        }

        if (success) {
            isSuccess = true;
            break;
        } else {
            attempts++;
            await sleep(200);
            console.log(`[${now()}] Retrying ${resourceURL} (attempt ${attempts}/${maxRetries})`);
        }
    }

    const endTime = Date.now();
    const totalTime = (endTime - startTime) / 1000;

    if (!isSuccess) {
        console.warn(`[${now()}] Failed to download ${resourceURL} after ${maxRetries} attempts`);
    }

    return {
        totalTime,
        success: isSuccess,
        attempts,
        url: resourceURL,
        size,
    };
}

/**
 * 使用代理池下载单个资源
 * @param resource
 * @param downloadFn
 * @param useProxy
 */
async function download<T extends DownloadResource>(
    proxyManager: ProxyManager,
    resource: T,
    downloadFn: DownloadFn<T>,
    proxySource: ProxyDebugSource,
    useProxy = true
) {
    return await downloadWithRetry<T>(proxyManager, resource, downloadFn, proxySource, useProxy);
}

/**
 * 使用代理池下载多个资源
 * @param resources
 * @param downloadFn
 * @param useProxy
 */
export async function downloads<T extends DownloadResource>(
    resources: T[],
    downloadFn: DownloadFn<T>,
    useProxy = true
) {
    const { proxies, source } = getConfiguredProxyList();
    const proxyManager = new ProxyManager(proxies);

    const queue = new PQueue({ concurrency: proxies.length });

    const tasks = resources.map(resource =>
        queue.add(() => download<T>(proxyManager, resource, downloadFn, source, useProxy))
    );
    await Promise.all(tasks);
}
