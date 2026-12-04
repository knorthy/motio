export default function AutoToggle({ auto, onChange, disabled, label = "Auto countdown" }: { auto: boolean; onChange: (auto: boolean) => void; disabled?: boolean; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={auto}
      onClick={() => onChange(!auto)}
      disabled={disabled}
      className="flex cursor-pointer items-center gap-3 font-bold disabled:cursor-default disabled:opacity-45"
    >
      <span className={`flex h-7 w-12 items-center rounded-full border-[3px] border-wine px-0.5 transition-colors ${auto ? "bg-wine" : ""}`} aria-hidden>
        <span className={`size-4 rounded-full transition-transform ${auto ? "translate-x-5 bg-background" : "bg-wine"}`} />
      </span>
      {label}
    </button>
  );
}
