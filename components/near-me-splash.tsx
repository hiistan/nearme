/** Quick load screen: the "near me" wordmark on a plain cream page */
export function NearMeSplash({ hidden = false }: { hidden?: boolean }) {
  return (
    <div
      role="status"
      aria-label="Loading Near Me"
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-[#FDF9F3] transition-opacity duration-300 ease-out ${hidden ? "pointer-events-none opacity-0" : "opacity-100"}`}
    >
      <div className="nm-splash-in flex items-center gap-2.5">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-[#95002A] text-white shadow-sm">
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="currentColor">
            <path d="M21 3 3 10.53v.98l6.84 2.65L12.48 21h.98L21 3z" />
          </svg>
        </span>
        <span className="font-[family-name:var(--pa-display)] text-[30px] font-semibold leading-none tracking-[-0.2px] text-[#1C1C18]">near me</span>
      </div>
    </div>
  )
}
