
function AuthInput({
  id,
  label,
  name,
  type = 'text',
  placeholder,
  autoComplete,
  value,
  onChange,
  error,
  required = true,
  disabled = false
}) {
  const errorId = `${id}-error`;

  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>

      <input
        id={id}
        name={name}
        type={type}
        placeholder={placeholder}
        autoComplete={autoComplete}
        value={value}
        onChange={onChange}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        required={required}
        disabled={disabled}
      />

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

export default AuthInput;
