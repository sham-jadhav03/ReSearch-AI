import { useState } from "react";

export default function PasswordField({ value, onChange, errorId, registering = false }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="auth-form__field">
      <label htmlFor="password">Password</label>
      <div className="auth-password">
        <input
          id="password"
          type={visible ? "text" : "password"}
          autoComplete={registering ? "new-password" : "current-password"}
          aria-describedby={errorId}
          placeholder={registering ? "At least 6 characters" : "Enter your password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          minLength={registering ? 6 : undefined}
          maxLength={registering ? 72 : undefined}
          required
        />
        <button type="button" aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible(!visible)}>
          <i className={visible ? "ri-eye-off-line" : "ri-eye-line"} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
