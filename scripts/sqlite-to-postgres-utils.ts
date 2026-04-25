export function normalizeJsonValue(value: unknown): unknown {
    if (value === null || value === undefined || value === '') {
        return {};
    }

    if (typeof value !== 'string') {
        return value;
    }

    try {
        return JSON.parse(value);
    } catch {
        return { _raw: value };
    }
}

export function sqliteBooleanToPostgres(value: unknown): boolean {
    return value === true || value === 1 || value === '1';
}
