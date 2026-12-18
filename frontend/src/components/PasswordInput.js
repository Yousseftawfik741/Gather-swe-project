
import { useState } from 'react';

function PasswordInput({
  id,
  label,
  name,
  placeholder,
  autoComplete,
  value,
  onChange,
  error,
  required = true,
  disabled = false
}) {
  const [visible, setVisible] = useState(false);
  const errorId = `${id}-error`;

  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>

      <div className="auth-password-wrapper">
        <input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          placeholder={placeholder}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          required={required}
          disabled={disabled}
        />

        <button
          type="button"
          className="auth-password-toggle"
          onClick={() => setVisible((current) => !current)}
          aria-label={
            visible
              ? `Hide ${label.toLowerCase()}`
              : `Show ${label.toLowerCase()}`
          }
          aria-controls={id}
          disabled={disabled}
        >
          <svg
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />

            {visible && <path d="M3 3l18 18" />}
          </svg>
        </button>
      </div>

      {error && (
        <span
          id={errorId}
          className="auth-field-error"
          role="alert"
        >
          {error}
        </span>
      )}
    </div>
  );
}

export default PasswordInput;
