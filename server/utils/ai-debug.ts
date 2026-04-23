const DEFAULT_DEBUG_PREVIEW_LENGTH = 800;

export function isAiAnalysisDebugEnabled(
    enabled: unknown,
    isDevelopment = process.env.NODE_ENV === 'development'
): boolean {
    return (enabled === true || enabled === 'true') && isDevelopment;
}

export function formatSecretStatus(value: string | null | undefined): string {
    return value ? '[configured]' : '[not configured]';
}

export function formatDebugPreview(value: unknown, maxLength = DEFAULT_DEBUG_PREVIEW_LENGTH): string {
    if (value === null || value === undefined) {
        return '';
    }

    const text =
        typeof value === 'string'
            ? value
            : (() => {
                  try {
                      return JSON.stringify(value, null, 2) || String(value);
                  } catch {
                      return String(value);
                  }
              })();

    if (text.length <= maxLength) {
        return text;
    }

    return `${text.slice(0, maxLength)}...(truncated, total ${text.length} chars)`;
}
