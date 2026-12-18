import { useSelector } from "react-redux";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../../auth/hooks/useAuth";
import { useTheme } from "../../../APP/useTheme";
import LogoIcon from "../shared/LogoIcon";
import ThemeToggle from "../components/ui/ThemeToggle";
import "../styles/profile.css";

const Profile = () => {
  const { user, error } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  const { handleLogout } = useAuth();
  const { theme } = useTheme();
  const name = user?.username || "Researcher";

  const signOut = async () => {
    if (await handleLogout()) navigate("/", { replace: true });
  };

  return (
    <main className="profile-page">
      <header className="profile-topbar">
        <Link className="brand" to="/" aria-label="ResearchAI home"><LogoIcon />ResearchAI</Link>
        <Link to="/" className="profile-back">
          <i className="ri-arrow-left-line" aria-hidden="true" /> Back to research
        </Link>
      </header>

      <section className="profile-card">
        <div className="profile-cover" aria-hidden="true" />
        <div className="profile-content">
          <div className="profile-avatar" aria-hidden="true">{name.charAt(0).toUpperCase()}</div>
          <h1>Account settings</h1>
          <dl className="profile-details">
            <div>
              <dt><i className="ri-user-3-line" aria-hidden="true" />Username</dt>
              <dd>{name}</dd>
            </div>
            <div>
              <dt><i className="ri-mail-line" aria-hidden="true" />Email</dt>
              <dd>{user?.email || "No email address available"}</dd>
            </div>
            <div>
              <dt><i className="ri-palette-line" aria-hidden="true" />Appearance</dt>
              <dd>{theme === "light" ? "Light" : "Dark"} <ThemeToggle /></dd>
            </div>
          </dl>
          {error && <p role="alert" className="text-danger">{error}</p>}
          <button type="button" onClick={signOut} className="profile-signout">
            <i className="ri-logout-box-r-line" aria-hidden="true" /> Sign out
          </button>
        </div>
      </section>
    </main>
  );
};

export default Profile;
