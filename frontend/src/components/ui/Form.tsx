import { Eye, EyeOff } from 'lucide-react'
import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'

const control =
  'w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink shadow-[0_1px_2px_rgb(32_36_32/0.04)] placeholder:text-ink-3 transition-[border-color,box-shadow] duration-200 hover:border-ink-3/40 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/12 disabled:opacity-60 aria-[invalid=true]:border-red-500'

interface FieldProps {
  label: string
  error?: string
  hint?: string
  required?: boolean
  children: (id: string, describedBy: string | undefined) => ReactNode
  className?: string
}

// Champ de formulaire : libellé + contrôle + message d'aide ou d'erreur (relié par aria-describedby)
export function Field({ label, error, hint, required, children, className = '' }: FieldProps) {
  const id = useId()
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label} {required && <span className="text-red-600" aria-hidden>*</span>}
      </label>
      {children(id, describedBy)}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 text-xs text-ink-3">{hint}</p>
      ) : null}
    </div>
  )
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string }

export function Input({ label, error, hint, className, required, ...rest }: InputProps) {
  return (
    <Field label={label} error={error} hint={hint} required={required} className={className}>
      {(id, describedBy) => (
        <input id={id} required={required} aria-invalid={!!error} aria-describedby={describedBy} className={`${control} h-10`} {...rest} />
      )}
    </Field>
  )
}

// Mot de passe avec bouton « afficher / masquer »
export function PasswordInput({ label, error, hint, className, required, ...rest }: Omit<InputProps, 'type'>) {
  const [visible, setVisible] = useState(false)
  return (
    <Field label={label} error={error} hint={hint} required={required} className={className}>
      {(id, describedBy) => (
        <div className="relative">
          <input id={id} type={visible ? 'text' : 'password'} required={required} aria-invalid={!!error} aria-describedby={describedBy} className={`${control} h-10 pr-11`} {...rest} />
          <button type="button" onClick={() => setVisible(!visible)} aria-pressed={visible} aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            className="absolute right-1 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-ink-3 hover:text-ink">
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      )}
    </Field>
  )
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string; hint?: string; children: ReactNode }

export function Select({ label, error, hint, className, required, children, ...rest }: SelectProps) {
  return (
    <Field label={label} error={error} hint={hint} required={required} className={className}>
      {(id, describedBy) => (
        <select id={id} required={required} aria-invalid={!!error} aria-describedby={describedBy} className={`${control} select-chevron h-10 pr-9`} {...rest}>
          {children}
        </select>
      )}
    </Field>
  )
}

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string; hint?: string }

export function Textarea({ label, error, hint, className, required, ...rest }: TextareaProps) {
  return (
    <Field label={label} error={error} hint={hint} required={required} className={className}>
      {(id, describedBy) => (
        <textarea id={id} required={required} aria-invalid={!!error} aria-describedby={describedBy} className={`${control} min-h-24 py-2`} {...rest} />
      )}
    </Field>
  )
}

export function Checkbox({ label, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink">
      <input type="checkbox" className="size-4 rounded border-line accent-brand-600" {...rest} />
      {label}
    </label>
  )
}

// Petit champ de recherche / filtre sans libellé visible (libellé accessible via aria-label)
export function SearchInput({ value, onChange, placeholder, className = '' }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return (
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className={`${control} h-10 ${className}`}
    />
  )
}

export function FilterSelect({ value, onChange, label, children, className = '' }: { value: string; onChange: (v: string) => void; label: string; children: ReactNode; className?: string }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className={`${control.replace('w-full ', '')} select-chevron h-10 w-auto pr-9 ${className}`}>
      {children}
    </select>
  )
}

export const controlClass = control
