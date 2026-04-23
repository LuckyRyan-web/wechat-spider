export interface DisplayColumn {
    key: string;
    label: string;
    required?: boolean;
    visible?: boolean;
}

export type ColumnVisibilityState = Record<string, boolean>;

export function createColumnVisibilityState(columns: DisplayColumn[]): ColumnVisibilityState {
    return columns.reduce<ColumnVisibilityState>((state, column) => {
        state[column.key] = column.required ? true : column.visible !== false;
        return state;
    }, {});
}

export function sanitizeColumnVisibility(
    columns: DisplayColumn[],
    visibility?: ColumnVisibilityState | null
): ColumnVisibilityState {
    const defaults = createColumnVisibilityState(columns);

    if (!visibility) {
        return defaults;
    }

    return columns.reduce<ColumnVisibilityState>((state, column) => {
        state[column.key] = column.required ? true : (visibility[column.key] ?? defaults[column.key]);
        return state;
    }, {});
}

export function getVisibleTableColumns<T extends DisplayColumn>(
    columns: T[],
    visibility?: ColumnVisibilityState | null
): T[] {
    const normalized = sanitizeColumnVisibility(columns, visibility);
    return columns.filter(column => column.required || normalized[column.key] !== false);
}
