import React, { useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { useSelector } from "react-redux";
import PasswordField from "../components/PasswordField";
import AuthLayout from "../components/AuthLayout";
import { resendVerification } from "../services/auth.api";

const Register = () => {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [registered, setRegistered] = useState(false);
  const [mailFailed, setMailFailed] = useState(false);
  const requestPending = useRef(false);
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState("");

  const { handleRegister } = useAuth();
  const error = useSelector((state) => state.auth.error);
  const loading = useSelector((state) => state.auth.loading);

  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (requestPending.current || loading) return;
    requestPending.current = true;
    try {
      const result = await handleRegister({ username, email, password });
      if (result?.success && result.verified === false) {
        setMailFailed(result.verificationEmailSent === false);
        setRegistered(true);
      } else if (result?.success && result.verified) navigate("/");
    } finally {
      requestPending.current = false;
    }
  };

  const handleResend = async () => {
    if (requestPending.current) return;
    requestPending.current = true;
    setResending(true);
    setResendNotice("");
    try {
      await resendVerification(email);
      setMailFailed(false);
      setResendNotice("Check your inbox for a new verification link.");
    } catch {
      setResendNotice("The link could not be sent. Wait a moment and try again.");
    } finally {
      setResending(false);
      requestPending.current = false;
    }
  };

  if (registered) {
    return (
      <AuthLayout title={mailFailed ? "Verify your email" : "Check your inbox"}>
        <div className="auth-confirmation">
          <p>
            {mailFailed ? "We couldn’t send the verification link to " : "We sent a verification link to "}
            <strong>{email}</strong>.
          </p>
          <p>{mailFailed ? "Resend the link to activate your account." : "Open the link within one hour to activate your account. Check your spam folder if it hasn’t arrived."}</p>
          <button type="button" className="auth-resend" disabled={resending} onClick={handleResend}>
            <i className="ri-mail-send-line" aria-hidden="true" />
            {resending ? "Sending link…" : "Resend verification email"}
          </button>
          <p role="status">{resendNotice}</p>
          <Link to="/login" className="auth-form__submit">
            Go to sign in <i className="ri-arrow-right-line" aria-hidden="true" />
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Create an account" description="Keep your research and sources together.">
      <form onSubmit={handleSubmit} className="auth-form">
        {error && (
          <p id="register-error" role="alert" className="auth-alert">
            {error}
          </p>
        )}
        <div className="auth-form__field">
          <label htmlFor="username">Username</label>
          <input
            id="username"
            type="text"
            autoComplete="username"
            aria-describedby={error ? "register-error" : undefined}
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
            }}
            placeholder="Letters, numbers, or underscores"
            minLength={3}
            maxLength={30}
            pattern="[a-zA-Z0-9_]+"
            title="Use 3 to 30 letters, numbers, or underscores"
            required
          />
        </div>
        <div className="auth-form__field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            aria-describedby={error ? "register-error" : undefined}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
            }}
            placeholder="Enter your email address"
            required
          />
        </div>

        <PasswordField registering value={password} onChange={setPassword} errorId={error ? "register-error" : undefined} />

        <button
          type="submit"
          disabled={loading}
          className="auth-form__submit"
        >
          {loading ? "Creating account..." : "Create account"}
          {!loading && <i className="ri-arrow-right-line" aria-hidden="true" />}
        </button>
      </form>
      <p className="auth-switch">
        Already have an account?{" "}
        <Link to="/login">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
};

export default Register;
