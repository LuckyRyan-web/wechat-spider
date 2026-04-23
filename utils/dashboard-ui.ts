export const dashboardTableUi = {
  root: 'relative overflow-auto',
  base: 'min-w-full border-separate border-spacing-0',
  thead:
    'sticky top-0 inset-x-0 z-10 bg-[linear-gradient(180deg,rgba(248,250,252,0.96),rgba(255,255,255,0.92))] backdrop-blur supports-[backdrop-filter]:bg-white/86',
  tbody:
    'divide-y divide-slate-200/70 [&>tr]:transition-colors [&>tr]:data-[selectable=true]:hover:bg-sky-50/55 [&>tr]:data-[selected=true]:bg-sky-50/70',
  tr: 'group',
  th: 'px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500 rtl:text-right',
  td: 'px-4 py-4 align-middle text-sm text-slate-700 whitespace-nowrap',
  separator: 'bg-slate-200/80',
  empty: 'py-12 text-center text-sm text-slate-400',
  loading: 'py-12 text-center text-sm text-slate-400',
};

export const dashboardTabsUi = {
  root: 'flex flex-col gap-5',
  list: 'w-fit rounded-full border border-slate-200/80 bg-slate-100/80 p-1.5 shadow-sm',
  indicator: 'rounded-full bg-white shadow-[0_8px_20px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/70',
  trigger:
    'min-w-[140px] justify-center rounded-full px-4 py-2 text-sm font-semibold text-slate-500 transition-all data-[state=active]:text-slate-950',
  leadingIcon: 'size-4.5',
  label: 'truncate',
  content: 'w-full focus:outline-none',
};
