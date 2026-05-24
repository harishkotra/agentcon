export function MinimizeButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Minimize panel"
      title="Minimize"
      className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-slate-600 text-sm font-semibold leading-none text-slate-200 transition hover:border-slate-400 hover:bg-slate-800"
    >
      -
    </button>
  );
}

export function RestorePanelButton({ label, detail, className = '', onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`fixed z-30 flex max-w-[min(300px,calc(100vw-32px))] items-center gap-2 rounded-md border border-slate-700 bg-slate-950/88 px-3 py-2 text-left shadow-xl backdrop-blur transition hover:border-cyan-300/50 hover:bg-slate-900 ${className}`}
    >
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-cyan-400 text-xs font-black text-slate-950">
        +
      </span>
      <span className="min-w-0">
        <span className="block truncate text-xs font-semibold uppercase tracking-wide text-slate-100">
          {label}
        </span>
        {detail ? <span className="block truncate text-[11px] text-slate-400">{detail}</span> : null}
      </span>
    </button>
  );
}
