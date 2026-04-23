import { type AiAnalysisResult, type AiAnalysisType, fetchAiAnalysisResult, triggerAiAnalysis } from '~/apis/server';

export default (initialUrl = '') => {
    const url = ref(initialUrl);
    const loading = ref(false);
    const analyzing = ref(false);
    const error = ref<string | null>(null);
    const results = ref<AiAnalysisResult[]>([]);

    const hasResults = computed(() => results.value.length > 0);
    const resultMap = computed<Partial<Record<AiAnalysisType, AiAnalysisResult>>>(() => {
        return results.value.reduce<Partial<Record<AiAnalysisType, AiAnalysisResult>>>((acc, item) => {
            acc[item.type] = item;
            return acc;
        }, {});
    });

    async function loadResult(targetUrl = url.value) {
        if (!targetUrl) {
            error.value = 'url is required';
            results.value = [];
            return [];
        }

        loading.value = true;
        error.value = null;
        url.value = targetUrl;

        try {
            const response = await fetchAiAnalysisResult(targetUrl);
            results.value = response;
            return response;
        } catch (e) {
            const message = e instanceof Error ? e.message : String(e);
            error.value = message;
            throw e;
        } finally {
            loading.value = false;
        }
    }

    async function analyze(targetUrl = url.value, force = false) {
        if (!targetUrl) {
            error.value = 'url is required';
            return [];
        }

        analyzing.value = true;
        error.value = null;
        url.value = targetUrl;

        try {
            await triggerAiAnalysis(targetUrl, force);
            return await loadResult(targetUrl);
        } catch (e) {
            const message = e instanceof Error ? e.message : String(e);
            error.value = message;
            throw e;
        } finally {
            analyzing.value = false;
        }
    }

    function reset() {
        error.value = null;
        results.value = [];
    }

    return {
        url,
        loading,
        analyzing,
        error,
        results,
        hasResults,
        resultMap,
        loadResult,
        analyze,
        reset,
    };
};
