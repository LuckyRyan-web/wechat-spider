export type CandidateArticleSourceType = 'watch' | 'search' | 'import' | 'album' | 'single';

export type CandidateSourceColor = 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error' | 'neutral';

export const candidateSourceLabels: Record<CandidateArticleSourceType, string> = {
    watch: '监控',
    search: '搜索',
    import: '导入',
    album: '合集',
    single: '单篇发现',
};

export const candidateSourceColors: Record<CandidateArticleSourceType, CandidateSourceColor> = {
    watch: 'info',
    search: 'warning',
    import: 'neutral',
    album: 'success',
    single: 'primary',
};

export function getCandidateSourceLabel(source: string): string {
    return candidateSourceLabels[source as CandidateArticleSourceType] || source;
}

export function getCandidateSourceColor(source: string): CandidateSourceColor {
    return candidateSourceColors[source as CandidateArticleSourceType] || 'neutral';
}
