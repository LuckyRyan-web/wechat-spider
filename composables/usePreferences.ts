import { StorageSerializers } from '@vueuse/core';
import {
    DEFAULT_ACCOUNT_SYNC_SECONDS,
    DEFAULT_WATCH_ARTICLE_LIST_INTERVAL_SECONDS,
    DEFAULT_WATCH_HTML_FETCH_INTERVAL_SECONDS,
} from '#shared/utils/sync-intervals';
import { MP_ORIGIN_TIMESTAMP } from '~/config';
import type { Preferences } from '~/types/preferences';

const defaultOptions: Partial<Preferences> = {
    hideDeleted: true,
    privateProxyList: [],
    privateProxyAuthorization: '',
    exportConfig: {
        dirname: '${title}',
        maxlength: 0,
        exportExcelIncludeContent: true,
        exportJsonIncludeComments: true,
        exportJsonIncludeContent: true,
        exportHtmlIncludeComments: true,
    },
    downloadConfig: {
        forceDownloadContent: false,
        metadataOverrideContent: false,
    },
    accountSyncSeconds: DEFAULT_ACCOUNT_SYNC_SECONDS,
    watchArticleListIntervalSeconds: DEFAULT_WATCH_ARTICLE_LIST_INTERVAL_SECONDS,
    watchHtmlFetchIntervalSeconds: DEFAULT_WATCH_HTML_FETCH_INTERVAL_SECONDS,
    syncDateRange: 'all',
    syncDatePoint: MP_ORIGIN_TIMESTAMP,
};

export default () => {
    //@ts-ignore
    return useLocalStorage<Preferences>('preferences', defaultOptions, {
        serializer: StorageSerializers.object,
        mergeDefaults: true,
    });
};
