/**
 * 退出登录接口
 */

import dayjs from 'dayjs';
import { parseCookies } from 'h3';
import { clearActiveAuthKey, getActiveAuthKey } from '~/server/services/session';
import { cookieStore, getTokenFromStore } from '~/server/utils/CookieStore';
import { proxyMpRequest } from '~/server/utils/proxy-request';

export default defineEventHandler(async event => {
    const authKey = getRequestHeader(event, 'X-Auth-Key') || parseCookies(event)['auth-key'];
    const token = await getTokenFromStore(event);
    if (authKey) {
        await cookieStore.removeCookie(authKey);
    }

    const activeAuthKey = await getActiveAuthKey();
    if (activeAuthKey && activeAuthKey === authKey) {
        await clearActiveAuthKey();
    }

    setResponseHeader(
        event,
        'set-cookie',
        `auth-key=EXPIRED; Path=/; Expires=${dayjs().subtract(1, 'days').toString()}; Secure; HttpOnly`
    );

    if (!token) {
        return { statusCode: 200, statusText: '已退出登录' };
    }

    try {
        await proxyMpRequest({
            event: event,
            method: 'GET',
            endpoint: 'https://mp.weixin.qq.com/cgi-bin/logout',
            query: {
                t: 'wxm-logout',
                token: token,
                lang: 'zh_CN',
            },
        });
    } catch (error) {
        console.warn('微信侧 logout 请求失败，已执行本地退出:', error);
    }

    return {
        statusCode: 200,
        statusText: '已退出登录',
    };
});
