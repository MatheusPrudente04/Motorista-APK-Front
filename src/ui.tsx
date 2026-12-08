import { useEffect, useRef, useState, type ReactNode } from "react";
import { X, Check, AlertTriangle, Info, CheckCircle2 } from "lucide-react";
import { cn } from "./utils/cn";

/* ---------------- Logo (recriação fiel da marca enviada) ---------------- */
export function Logo({ size = 44, className }: { size?: number; className?: string }) {
  const id = useRef(`lg${Math.random().toString(36).slice(2, 7)}`).current;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-label="logo grupo jfc">
      <defs>
        <radialGradient id={id} cx="34%" cy="28%" r="80%">
          <stop offset="0%" stopColor="#33a952" />
          <stop offset="48%" stopColor="#157a38" />
          <stop offset="100%" stopColor="#043018" />
        </radialGradient>
        <clipPath id={`${id}c`}>
          <circle cx="32" cy="32" r="32" />
        </clipPath>
      </defs>
      <circle cx="32" cy="32" r="32" fill={`url(#${id})`} />
      <g clipPath={`url(#${id}c)`}>
        <rect x="29" y="30.3" width="36" height="3.4" rx="1.7" fill="#dff3e3" opacity="0.92" />
      </g>
    </svg>
  );
}

/* ---------------- scroll reveal ---------------- */
export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={cn("reveal", inView && "in", className)} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

/* ---------------- section title with emoji (fiel ao design) ---------------- */
export function SectionTitle({ emoji, title }: { emoji: string; title: string }) {
  return (
    <div className="flex items-center gap-2.5 mt-7 mb-3.5 px-1">
      <span className="text-[22px] leading-none drop-shadow-sm">{emoji}</span>
      <h2 className="font-display text-[19px] font-bold text-pine tracking-tight">{title}</h2>
    </div>
  );
}

/* ---------------- chips de quantidade ---------------- */
export function Chip({ label, value, small }: { label: string; value: number | string; small?: boolean }) {
  const [pop, setPop] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setPop(true);
    const t = setTimeout(() => setPop(false), 340);
    return () => clearTimeout(t);
  }, [value]);
  return (
    <div
      className={cn(
        "shrink-0 rounded-xl bg-chip border border-chip-line/70 text-center flex flex-col justify-center",
        small ? "px-2.5 py-1.5 min-w-[52px]" : "px-3 py-2 min-w-[64px]",
        pop && "pop"
      )}
    >
      <span className={cn("text-mist font-medium leading-tight", small ? "text-[10px]" : "text-[11px]")}>{label}</span>
      <span className={cn("font-display font-bold text-pine leading-tight", small ? "text-[14px]" : "text-[17px]")}>{value}</span>
    </div>
  );
}

/* ---------------- linha label verde + valor ---------------- */
export function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <p className="text-[13.5px] leading-relaxed">
      <span className="font-bold text-fern">{label}: </span>
      <span className="text-pine/85 font-medium">{value}</span>
    </p>
  );
}

/* ---------------- inputs ---------------- */
export function Field({
  label,
  placeholder,
  value,
  onChange,
  numeric,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  numeric?: boolean;
}) {
  return (
    <label className="block">
      <span className="block text-[12px] font-semibold text-mist mb-1.5">{label}</span>
      <input
        type={numeric ? "number" : "text"}
        inputMode={numeric ? "numeric" : "text"}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl bg-chip/60 border border-chip-line/60 px-3.5 py-3 text-[14px] text-pine font-medium placeholder:text-mist/55 outline-none focus:border-leaf focus:bg-white focus:ring-4 focus:ring-leaf/15 transition-all"
      />
    </label>
  );
}

/* ---------------- botões ---------------- */
export function BtnPrimary({
  children,
  onClick,
  className,
  icon,
}: {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  icon?: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "press w-full rounded-full bg-leaf hover:bg-leaf-dark text-white font-display font-bold text-[15px] py-3.5 px-5 flex items-center justify-center gap-2 shadow-[0_10px_24px_-10px_rgba(23,163,71,0.65)]",
        className
      )}
    >
      {icon}
      {children}
    </button>
  );
}

export function BtnOutline({
  children,
  onClick,
  className,
  icon,
}: {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  icon?: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "press w-full rounded-full border-[1.5px] border-leaf/60 text-fern font-display font-bold text-[14px] py-3 px-4 flex items-center justify-center gap-2 hover:bg-leaf/10 bg-white/40",
        className
      )}
    >
      {icon}
      {children}
    </button>
  );
}

/* ---------------- banners ---------------- */
export function Banner({ kind, children }: { kind: "ok" | "err"; children: ReactNode }) {
  return (
    <div
      className={cn(
        "toast-in flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[12.5px] font-bold",
        kind === "ok" ? "bg-chip text-fern border border-chip-line" : "bg-danger-soft text-danger border border-danger/20"
      )}
    >
      {kind === "ok" ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
      {children}
    </div>
  );
}

/* ---------------- modal ---------------- */
export function Modal({
  open,
  onClose,
  title,
  icon,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", h);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="backdrop-in absolute inset-0 bg-leaf-deep/45 backdrop-blur-[2px]" onClick={onClose} />
      <div className="sheet-up relative w-full max-w-[430px] max-h-[90dvh] overflow-y-auto no-scrollbar bg-card rounded-t-[26px] sm:rounded-[26px] sm:mx-4 p-5 pb-8 shadow-2xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            {icon}
            <h3 className="font-display font-bold text-[16.5px] text-pine leading-snug">{title}</h3>
          </div>
          <button onClick={onClose} className="press -mr-1 -mt-1 p-1.5 rounded-full text-mist hover:bg-moss" aria-label="fechar">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------------- toasts ---------------- */
export type Toast = { id: number; msg: string; kind: "ok" | "warn" | "info"; onTap?: () => void };

export function ToastHost({ toasts, dismiss }: { toasts: Toast[]; dismiss: (id: number) => void }) {
  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] flex flex-col gap-2 w-[calc(100%-40px)] max-w-[390px] pointer-events-none">
      {toasts.map((t) => (
        <button
          key={t.id}
          onClick={() => {
            t.onTap?.();
            dismiss(t.id);
          }}
          className={cn(
            "toast-in pointer-events-auto text-left flex items-center gap-2.5 rounded-2xl px-4 py-3 shadow-xl border backdrop-blur",
            t.kind === "ok" && "bg-leaf-deep/95 text-white border-leaf/40",
            t.kind === "warn" && "bg-danger-soft/95 text-danger border-danger/25",
            t.kind === "info" && "bg-card/95 text-pine border-line"
          )}
        >
          {t.kind === "ok" ? (
            <Check size={17} className="shrink-0" />
          ) : t.kind === "warn" ? (
            <AlertTriangle size={17} className="shrink-0" />
          ) : (
            <Info size={17} className="shrink-0 text-fern" />
          )}
          <span className="text-[13px] font-bold leading-snug">{t.msg}</span>
        </button>
      ))}
    </div>
  );
}
