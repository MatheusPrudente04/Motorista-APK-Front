import { ReactNode, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { ICONS } from './assets3d'

export const cx = (...a: (string | false | undefined | null)[]) => a.filter(Boolean).join(' ')

export function Icon3D({ name, className = 'w-10 h-10', blend = true, float = false }: { name: string; className?: string; blend?: boolean; float?: boolean }) {
  return (
    <img
      src={ICONS[name]}
      alt=""
      draggable={false}
      className={cx('object-contain select-none', float && 'anim-float', className)}
      style={blend ? { mixBlendMode: 'multiply' } : undefined}
    />
  )
}

export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setOn(true)
          io.disconnect()
        }
      },
      { threshold: 0.08 }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <div ref={ref} className={cx('reveal', on && 'in', className)} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  )
}

export function SectionTitle({ icon, children, extra }: { icon: string; children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 mb-3 mt-7">
      <Icon3D name={icon} className="w-10 h-10 shrink-0" float />
      <h2 className="text-[18px] font-bold text-ink leading-tight flex-1 min-w-0">{children}</h2>
      {extra}
    </div>
  )
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('bg-white rounded-[26px] border border-line shadow-[0_1px_0_rgba(0,0,0,.02),0_6px_18px_-10px_rgba(26,122,58,.25)] p-4', className)}>{children}</div>
}

export function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <p className="text-[14px] leading-6 text-ink">
      <span className="font-bold text-brand-dark">{label}:</span> {value}
    </p>
  )
}

export function Chip({ label, value, className }: { label: string; value: ReactNode; className?: string }) {
  return (
    <div className={cx('rounded-2xl bg-chip px-3 py-2 min-w-[72px] shrink-0', className)}>
      <div className="text-[11px] text-[#7d917a] leading-4">{label}</div>
      <div className="text-[18px] font-bold text-ink leading-6 tabular-nums">{value}</div>
    </div>
  )
}

export function Btn({
  children,
  onClick,
  variant = 'primary',
  className,
  disabled,
  type = 'button',
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'outline' | 'soft' | 'danger'
  className?: string
  disabled?: boolean
  type?: 'button' | 'submit'
}) {
  const styles = {
    primary: 'bg-brand text-[#0c2a14] border border-transparent shadow-[0_8px_16px_-8px_rgba(48,209,88,.9)]',
    outline: 'bg-white text-brand-dark border border-[#bfe0b6]',
    soft: 'bg-chip text-brand-dark border border-transparent',
    danger: 'bg-[#ffe3e3] text-[#c62828] border border-transparent',
  }[variant]
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={cx('press relative overflow-hidden h-12 rounded-full px-5 inline-flex items-center justify-center gap-2 text-[14px] font-bold disabled:opacity-50', styles, className)}
    >
      {children}
    </button>
  )
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
  numeric,
  readOnly,
  className,
  invalid,
}: {
  label?: string
  value: string
  onChange?: (v: string) => void
  placeholder?: string
  numeric?: boolean
  readOnly?: boolean
  className?: string
  invalid?: boolean
}) {
  return (
    <label className={cx('block', className)}>
      {label && <span className="block text-[12px] font-medium text-[#51654f] mb-1.5">{label}</span>}
      <input
        value={value}
        readOnly={readOnly}
        inputMode={numeric ? 'numeric' : undefined}
        onChange={(e) => onChange?.(numeric ? e.target.value.replace(/\D/g, '').slice(0, 4) : e.target.value)}
        placeholder={placeholder}
        className={cx(
          'w-full h-12 rounded-xl bg-[#f1f8ee] border px-3.5 text-[14px] text-ink placeholder:text-[#a9bba6] transition focus:border-brand focus:bg-white focus:shadow-[0_0_0_3px_rgba(48,209,88,.2)]',
          invalid ? 'border-red-300' : 'border-line'
        )}
      />
    </label>
  )
}

export function Modal({
  open,
  onClose,
  title,
  icon,
  children,
  max = 380,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  icon?: ReactNode
  children: ReactNode
  max?: number
}) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 anim-fade" style={{ background: 'rgba(8,20,10,.55)', backdropFilter: 'blur(3px)' }} onClick={onClose}>
      <div
        className="anim-pop w-full bg-white rounded-[28px] p-5 max-h-[92vh] overflow-y-auto no-scrollbar shadow-2xl"
        style={{ maxWidth: max }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 mb-4">
          {icon}
          <h3 className="flex-1 text-[17px] font-bold text-ink leading-snug pt-0.5">{title}</h3>
          <button onClick={onClose} aria-label="Fechar" className="press w-8 h-8 -mr-1 rounded-full flex items-center justify-center text-[#3a4a39] hover:bg-chip">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
