// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
    compatibilityDate: '2025-10-30',
    css: ['~/assets/css/main.css'],
    devtools: {
        enabled: false,
    },
    ui: {
        fonts: false,
    },
    modules: ['@vueuse/nuxt', '@nuxt/ui', 'nuxt-monaco-editor', '@sentry/nuxt/module', 'nuxt-umami'],
    ssr: false,
    runtimeConfig: {
        databaseUrl: process.env.DATABASE_URL || 'postgres://wechat:wechat@127.0.0.1:5432/wechat_article_exporter',
        dataDir: process.env.DATA_DIR || '.data',
        legacySqlitePath: process.env.NITRO_DB_PATH || '.data/db.sqlite',
        schedulerEnabled: process.env.SCHEDULER_ENABLED !== 'false',
        aiProvider: process.env.AI_PROVIDER || 'openai',
        aiModel: process.env.AI_MODEL || 'gpt-4o-mini',
        aiApiKey: process.env.AI_API_KEY || '',
        aiBaseUrl: process.env.AI_BASE_URL || '',
        public: {
            sentry: {
                dsn: process.env.NUXT_SENTRY_DSN,
            },
            debugPrivateProxy: process.env.NUXT_PUBLIC_DEBUG_PRIVATE_PROXY === '1',
        },
        debugMpRequest: false,
        debugAiAnalysis: process.env.NUXT_DEBUG_AI_ANALYSIS === 'true',
    },
    app: {
        head: {
            meta: [
                {
                    name: 'referrer',
                    content: 'no-referrer',
                },
            ],
            script: [
                {
                    src: '/vendors/html-docx-js@0.3.1/html-docx.js',
                    defer: true,
                },
            ],
        },
    },
    sourcemap: {
        client: 'hidden',
    },
    nitro: {
        minify: process.env.NODE_ENV === 'production',
        storage: {
            kv: {
                driver: process.env.NITRO_KV_DRIVER || 'memory',
                base: process.env.NITRO_KV_BASE,
            },
        },
    },
    monacoEditor: {
        locale: 'en',
        componentName: {
            codeEditor: 'MonacoEditor', // 普通编辑器组件名
            diffEditor: 'MonacoDiffEditor', // 差异编辑器组件名
        },
    },

    // https://docs.sentry.io/platforms/javascript/guides/nuxt/manual-setup/
    sentry: {
        org: process.env.NUXT_SENTRY_ORG,
        project: process.env.NUXT_SENTRY_PROJECT,
        authToken: process.env.NUXT_SENTRY_AUTH_TOKEN,
        telemetry: false,
    },

    // https://umami.nuxt.dev/api/configuration
    umami: {
        enabled: true,
        id: process.env.NUXT_UMAMI_ID,
        host: process.env.NUXT_UMAMI_HOST,
        domains: ['down.mptext.top'],
        ignoreLocalhost: true,
        autoTrack: true,
        logErrors: true,
    },
});
