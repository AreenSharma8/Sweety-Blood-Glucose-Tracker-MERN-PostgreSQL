import { CircleAlert } from 'lucide-react';

/**
 * Label + control + hint + inline error. The error element's id is `${id}-error`
 * so controls can point at it with aria-describedby.
 */
export default function Field({ id, label, icon: Icon, hint, error, children, className = '' }) {
  return (
    <div className={`field${error ? ' has-error' : ''} ${className}`}>
      <label className="field-label" htmlFor={id}>
        {Icon && <Icon size={15} aria-hidden="true" />}
        {label}
      </label>
      {children}
      {hint && !error && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={`${id}-error`} role="alert">
          <CircleAlert size={14} aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

/** aria-describedby value for a field's control. */
export const describedBy = (id, { error, hint } = {}) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined);
