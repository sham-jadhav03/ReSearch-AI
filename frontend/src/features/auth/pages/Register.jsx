import React, { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { useSelector } from "react-redux";
import AuthLayout from "../components/AuthLayout";

const Register = () => {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [registered, setRegistered] = useState(false);

  const { handleRegister } = useAuth();
  const error = useSelector((state) => state.auth.error);
  const loading = useSelector((state) => state.auth.loading);

  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();

    const payload = { username, email, password };
    const result = await handleRegister(payload);

    // verified:false + no cookie → show the "check your inbox" screen;
    // only error-free registrations reach the dashboard silently if already verified.
    if (result?.success && result?.verified === false) {
      setRegistered(true);
      return;
    }
    if (result?.success && result?.verified) {
      navigate("/");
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
            <p>
              The link expires in 1 hour. If it doesn&apos;t arrive, you can
              request a new one from the login page.
            </p>
            <Link to="/login" className="auth-form__submit mt-6">
              Go to login <i className="ri-arrow-right-line" aria-hidden="true" />
            </Link>
            </div>
      </AuthLayout>
    );
  }

  return (
      <AuthLayout
        eyebrow="Join the research desk"
        title="Make room for curiosity."
        description="Create an account to keep your research and conversations together."
      >
            <form onSubmit={handleSubmit} className="auth-form">
              {error && (
                <p role="alert" className="auth-alert">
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
