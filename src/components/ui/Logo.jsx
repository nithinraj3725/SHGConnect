export function Logo({ collapsed = false, light = true }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#123D35] border border-[#C6A66B]/40 shadow-sm">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <circle cx="9.5" cy="12" r="5.5" stroke="#C6A66B" strokeWidth="1.8" />
          <circle cx="14.5" cy="12" r="5.5" stroke="#F6F4ED" strokeWidth="1.8" strokeOpacity="0.9" />
          <path
            d="M12 8.2C12.8 9.25 13.25 10.57 13.25 12C13.25 13.43 12.8 14.75 12 15.8C11.2 14.75 10.75 13.43 10.75 12C10.75 10.57 11.2 9.25 12 8.2Z"
            fill="#C6A66B"
            fillOpacity="0.45"
          />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex flex-col leading-tight">
          <span
            className={`text-[16px] font-semibold tracking-tight ${
              light ? 'text-white' : 'text-[#123D35]'
            }`}
          >
            SHG<span className="text-[#C6A66B]">Connect</span>
          </span>
          <span
            className={`text-[10px] font-medium tracking-wider uppercase ${
              light ? 'text-white/60' : 'text-[#77817A]'
            }`}
          >
            Community Finance
          </span>
        </div>
      )}
    </div>
  );
}
