import { Hexagon } from "lucide-react";

export function PublicFormHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header className="mb-6 flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#12784f] ring-1 ring-inset ring-white/20">
        <Hexagon className="h-5 w-5 text-[#f7d574]" strokeWidth={2.3} />
      </span>
      <div>
        <p className="text-[14px] font-semibold text-ink">{title}</p>
        <p className="text-[12px] text-ink2">{subtitle}</p>
      </div>
    </header>
  );
}
