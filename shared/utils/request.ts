import { $fetch as ofetch } from 'ofetch';

function getRuntimeFetch() {
    return globalThis.$fetch || ofetch;
}

/**
 * 封装 $fetch 无重试请求
 * shared/ 下的模块不会注入 Nuxt auto-import，因此需要在运行时取全局 $fetch。
 */
export function request<T>(url: Parameters<typeof ofetch>[0], options: Parameters<typeof ofetch<T>>[1] = {}) {
    const runtimeFetch = getRuntimeFetch();

    return runtimeFetch<T>(url, {
        retry: 0,
        method: 'GET',
        ...options,
    });
}
