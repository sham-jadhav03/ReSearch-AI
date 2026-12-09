import React, { useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { useSelector } from "react-redux";
import AuthLayout from "../components/AuthLayout";
import { resendVerification } from "../services/auth.api";

const Register = () => {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [registered, setRegistered] = useState(false);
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
      if (result?.success && result.verified === false) setRegistered(true);
      else if (result?.success && result.verified) navigate("/");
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
      <AuthLayout
        eyebrow="One last step"
        title="Check your inbox."
        description="Confirm your email address to activate your ResearchAI account."
      >
            <div className="auth-confirmation">
              <div className="auth-confirmation__icon"><i className="ri-mail-send-line" /></div>
              <p>
              We sent a verification link to{" "}
              <strong>{email}</strong>.
              Open it to activate your account — then log in.
              </p>
            <p>The link expires in 1 hour. Check your spam folder if the email hasn’t arrived.</p>
            <button type="button" className="auth-resend" disabled={resending} onClick={handleResend}>
              {resending ? "Sending link…" : "Resend verification email"}
            </button>
            <p role="status">{resendNotice}</p>
            <Link to="/login" className="auth-form__submit mt-6">
              Go to login <i className="ri-arrow-right-line" aria-hidden="true" />
            </Link>
            </div>
      </AuthLayout>
    );
  }

  return (
      <AuthLayout
        eyebrow="Your workspace"
        title="Create an account"
        description="Create an account to keep your research and conversations together."
      >
            <form onSubmit={handleSubmit} className="auth-form">
              {error && (
                <p id="register-error" role="alert" className="auth-alert">
                  {error}
                </p>
              )}
              <div className="auth-form__field">
                <label
                  htmlFor="username"
                >
                  Username
                </label>
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  aria-describedby={error ? "register-error" : undefined}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                  }}
                  placeholder="Choose your username"
                  required
                />
              </div>
              <div className="auth-form__field">
                <label
                  htmlFor="email"
                >
                  Email
                </label>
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

              <div className="auth-form__field">
                <label
                  htmlFor="password"
                >
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  aria-describedby={error ? "register-error" : undefined}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                  }}
                  required
                />
              </div>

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
                Login
              </Link>
            </p>
      </AuthLayout>
  );
};

export default Register;
