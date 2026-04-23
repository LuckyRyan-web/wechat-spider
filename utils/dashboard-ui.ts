export const dashboardTableUi = {
  root: 'relative overflow-auto rounded-2xl border border-muted bg-default',
  base: 'min-w-full border-separate border-spacing-0',
  thead: 'sticky top-0 inset-x-0 z-10 bg-elevated/95 backdrop-blur supports-[backdrop-filter]:bg-elevated/86',
  tbody:
    'divide-y divide-muted [&>tr]:transition-colors [&>tr]:data-[selectable=true]:hover:bg-elevated/60 [&>tr]:data-[selected=true]:bg-primary/10',
  tr: 'group',
  th: 'px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.22em] text-muted rtl:text-right',
  td: 'px-4 py-4 align-middle text-sm text-toned whitespace-nowrap',
  separator: 'bg-muted',
  empty: 'py-12 text-center text-sm text-muted',
  loading: 'py-12 text-center text-sm text-muted',
};

export const dashboardTabsUi = {
  root: 'flex flex-col gap-5',
  list: 'w-fit rounded-full border border-muted bg-elevated/80 p-1.5 shadow-sm',
  indicator: 'rounded-full bg-default shadow-[0_8px_20px_rgba(15,23,42,0.08)] ring-1 ring-muted',
  trigger:
    'min-w-[140px] justify-center rounded-full px-4 py-2 text-sm font-semibold text-muted transition-all data-[state=active]:text-highlighted',
  leadingIcon: 'size-4.5',
  label: 'truncate',
  content: 'w-full focus:outline-none',
};
