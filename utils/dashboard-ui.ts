export const dashboardTableUi = {
    root: 'relative overflow-auto rounded-lg border border-muted bg-default',
    base: 'min-w-full border-separate border-spacing-0',
    thead: 'sticky top-0 inset-x-0 z-10 bg-elevated/95 backdrop-blur supports-[backdrop-filter]:bg-elevated/86',
    tbody: 'divide-y divide-muted [&>tr]:transition-colors [&>tr]:data-[selectable=true]:hover:bg-elevated/60 [&>tr]:data-[selected=true]:bg-primary/10',
    tr: 'group',
    th: 'px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.22em] text-muted rtl:text-right',
    td: 'px-4 py-4 align-middle text-sm text-toned whitespace-nowrap',
    separator: 'bg-muted',
    empty: 'py-12 text-center text-sm text-muted',
    loading: 'py-12 text-center text-sm text-muted',
};

export const dashboardTabsUi = {
    root: 'flex flex-col gap-4',
    list: 'w-fit rounded-lg border border-muted bg-elevated/50 p-1',
    indicator: 'rounded-md bg-default ring ring-muted',
    trigger:
        'min-w-[132px] justify-center rounded-md px-3 py-1.5 text-sm font-medium text-muted transition-all data-[state=active]:text-highlighted',
    leadingIcon: 'size-4.5',
    label: 'truncate',
    content: 'w-full focus:outline-none',
};

export const dashboardPageContentClass = 'flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-4 py-4 sm:px-6 sm:py-6';

export const dashboardIntroClass = 'flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between';

export const dashboardToolbarUi = {
    root: 'min-h-0 flex-wrap items-start justify-between gap-3 overflow-visible rounded-lg border border-default bg-elevated/30 px-4 py-3',
    left: 'min-w-0 flex-1 flex-wrap items-center gap-2',
    right: 'flex-wrap items-center justify-end gap-2',
};

export const dashboardCardUi = {
    root: 'rounded-lg',
    header: 'px-4 py-3 sm:px-5',
    body: 'p-4 sm:p-5',
    footer: 'px-4 py-3 sm:px-5',
};

export const dashboardTableCardUi = {
    root: 'flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg',
    header: 'px-4 py-3 sm:px-5',
    body: 'min-h-0 flex-1 overflow-auto p-4 sm:p-5',
    footer: 'px-4 py-3 sm:px-5',
};

export const dashboardStatCardClass = 'rounded-lg border border-muted bg-elevated/30 px-4 py-3';
