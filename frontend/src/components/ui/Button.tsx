import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent'
type Size = 'sm' | 'md' | 'lg'

const variants: Record<Variant, string> = {
  primary: 'bg-brand-700 text-white hover:bg-brand-800 shadow-[0_1px_2px_rgb(13_36_31/0.2),0_6px_16px_-8px_rgb(13_36_31/0.45)]',
  accent: 'bg-accent-500 text-brand-950 hover:bg-accent-400 shadow-sm',
  secondary: 'border border-line bg-surface text-ink shadow-[0_1px_2px_rgb(32_36_32/0.05)] hover:border-ink-3/40 hover:bg-surface-2',
  ghost: 'text-ink-2 hover:bg-surface-3 hover:text-ink',
  danger: 'bg-red-600 text-white hover:bg-red-700 shadow-sm',
}

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-sm gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-6 text-base gap-2',
}

export function buttonClass(variant: Variant = 'primary', size: Size = 'md', extra = '') {
  // « rounded-full » dans extra donne un bouton en pilule (on ne met alors pas le rayon par défaut)
  const radius = extra.includes('rounded-full') ? '' : 'rounded-xl'
  return `inline-flex items-center justify-center ${radius} font-semibold transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-out active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100 disabled:opacity-60 whitespace-nowrap ${variants[variant]} ${sizes[size]} ${extra}`
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  icon?: ReactNode
}

export function Button({ variant = 'primary', size = 'md', loading, icon, children, className = '', disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  )
}

export function ButtonLink({ to, variant = 'primary', size = 'md', icon, children, className = '' }: {
  to: string; variant?: Variant; size?: Size; icon?: ReactNode; children: ReactNode; className?: string
}) {
  return (
    <Link to={to} className={buttonClass(variant, size, className)}>
      {icon}
      {children}
    </Link>
  )
}

export function IconButton({ label, children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={`inline-flex size-9 items-center justify-center rounded-xl text-ink-2 transition-colors duration-200 hover:bg-surface-3 hover:text-ink disabled:opacity-50 ${className}`} {...rest}>
      {children}
    </button>
  )
}
