import { forwardRef, useId, type InputHTMLAttributes, type SelectHTMLAttributes } from 'react'

const CONTROL_CLASS =
  'rounded-md border border-emerald-300 bg-white px-3 py-2 text-emerald-950 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-200'

function describedBy(ids: (string | null)[]): string | undefined {
  return ids.filter(Boolean).join(' ') || undefined
}

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  help?: string
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, error, help, ...props },
  ref,
) {
  const id = useId()
  const helpId = `${id}-help`
  const errorId = `${id}-error`

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-emerald-900">
        {label}
      </label>
      <input
        id={id}
        ref={ref}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy([help ? helpId : null, error ? errorId : null])}
        className={CONTROL_CLASS}
        {...props}
      />
      {help && (
        <p id={helpId} className="text-xs text-emerald-700">
          {help}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  )
})

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  error?: string
}

export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  { label, error, children, ...props },
  ref,
) {
  const id = useId()
  const errorId = `${id}-error`

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-emerald-900">
        {label}
      </label>
      <select
        id={id}
        ref={ref}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={CONTROL_CLASS}
        {...props}
      >
        {children}
      </select>
      {error && (
        <p id={errorId} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  )
})
