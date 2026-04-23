import { cookieStore } from '~/server/utils/CookieStore';

const SESSION_KV_KEY = 'scheduler:active_auth_key';

/**
 * Save the active auth key for scheduled tasks.
 * Called after successful login.
 */
export async function setActiveAuthKey(authKey: string): Promise<void> {
    const kv = useStorage('kv');
    await kv.set(SESSION_KV_KEY, authKey);
    console.log('[session] Active auth key updated');
}

/**
 * Get the active auth key for scheduled tasks.
 */
export async function getActiveAuthKey(): Promise<string | null> {
    const kv = useStorage('kv');
    return await kv.get<string>(SESSION_KV_KEY);
}

export async function clearActiveAuthKey(): Promise<void> {
    const kv = useStorage('kv');
    await kv.removeItem(SESSION_KV_KEY);
}

/**
 * Validate the active session by checking if the cookie still exists in CookieStore.
 * Returns the cookie string if valid, null if expired.
 */
export async function getActiveCookie(): Promise<string | null> {
    const authKey = await getActiveAuthKey();
    if (!authKey) {
        return null;
    }
    return await cookieStore.getCookie(authKey);
}

/**
 * Get the MP platform token for the active session.
 */
export async function getActiveToken(): Promise<string | null> {
    const authKey = await getActiveAuthKey();
    if (!authKey) {
        return null;
    }
    return await cookieStore.getToken(authKey);
}

/**
 * Check if the active session is valid by making a probe request.
 * Uses the /cgi-bin/home endpoint — if nick_name is returned, session is alive.
 */
export async function isSessionValid(): Promise<boolean> {
    const cookie = await getActiveCookie();
    const token = await getActiveToken();
    if (!cookie || !token) {
        return false;
    }

    try {
        const response = await fetch(
            'https://mp.weixin.qq.com/cgi-bin/home?' +
                new URLSearchParams({
                    t: 'home/index',
                    token: token,
                    lang: 'zh_CN',
                }),
            {
                headers: {
                    Cookie: cookie,
                    Referer: 'https://mp.weixin.qq.com/',
                    'User-Agent':
                        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36',
                },
            }
        );

        const html = await response.text();
        const match = html.match(/wx\.cgiData\.nick_name\s*?=\s*?"(?<nick_name>[^"]+)"/);
        return !!match?.groups?.nick_name;
    } catch {
        return false;
    }
}
