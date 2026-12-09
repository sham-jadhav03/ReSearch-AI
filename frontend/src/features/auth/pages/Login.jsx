import React, { useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { useSelector } from "react-redux";
import GoogleIcon from "../components/GoogleIcon";
import { googleLoginUrl } from "../services/auth.api";
import AuthLayout from "../components/AuthLayout";


const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const submitting = useRef(false);

  const user = useSelector((state) => state.auth.user);
  const loading = useSelector((state) => state.auth.loading);
  const error = useSelector((state) => state.auth.error);

  const { handleLogin } = useAuth();

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const googleAuthFailed = searchParams.get("error") === "google_auth_failed";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting.current || loading) return;
    submitting.current = true;

    const payload = {
      email,
      password,
    };

    try {
      if (await handleLogin(payload)) navigate("/");
    } finally {
      submitting.current = false;
    }
  };

  if (!loading && user) {
    return <Navigate to="/" replace />;
  }

  return (
      <AuthLayout
        eyebrow="Your workspace"
        title="Sign in to ResearchAI"
        description="Sign in to return to your research and saved conversations."
      >
            <form onSubmit={handleSubmit} className="auth-form">
              {error && (
                <p id="login-error" role="alert" className="auth-alert">
                  {error}
                </p>
              )}
              {googleAuthFailed && (
                <p role="alert" className="auth-alert">
                  Google sign-in failed. Please try again.
                </p>
              )}
              <div className="auth-form__field">
                <label
                  htmlFor="email"
                >
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  aria-describedby={error ? "login-error" : undefined}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                  }}
                  placeholder="Enter your email"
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
                  autoComplete="current-password"
                  aria-describedby={error ? "login-error" : undefined}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                  }}
                  required
                />
              </div>

              <button type="submit" className="auth-form__submit" disabled={loading}>
                <span>{loading ? "Signing in…" : "Continue to your workspace"}</span>
                <i className="ri-arrow-right-line" aria-hidden="true" />
              </button>
            </form>

            <GoogleIcon googleLoginUrl={googleLoginUrl} />

            <p className="auth-switch">
              Don&apos;t have an account?{" "}
              <Link to="/register">
                Register
              </Link>
            </p>
      </AuthLayout>
  );
};

export default Login;
