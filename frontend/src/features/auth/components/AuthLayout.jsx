import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { setError } from "../slice/auth.slice";
import { Link } from "react-router";
import LogoIcon from "../../chat/shared/LogoIcon";
import ThemeToggle from "../../chat/components/ui/ThemeToggle";
import "./auth-layout.css";

const AuthLayout = ({ children, title, description }) => {
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(setError(null));
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [dispatch]);

  return (
    <main className="auth-page">
      <header className="auth-topbar">
        <Link to="/" className="brand" aria-label="ResearchAI home">
          <LogoIcon />ResearchAI
        </Link>
        <ThemeToggle />
      </header>
      <section className="auth-card">
        <h1>{title}</h1>
        {description && <p className="auth-description">{description}</p>}
        {children}
      </section>
      <div className="auth-art" aria-hidden="true" />
    </main>
  );
};

export default AuthLayout;
