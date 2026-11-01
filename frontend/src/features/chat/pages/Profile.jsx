import { useSelector } from "react-redux";
import { useNavigate } from "react-router";
import { useAuth } from "../../auth/hooks/useAuth";
import LogoIcon from "../shared/LogoIcon";
import ThemeToggle from "../components/ui/ThemeToggle";
import "../styles/profile.css";

const Profile = () => {
  const user = useSelector((state) => state.auth.user);
  const { handleLogout } = useAuth();
  const navigate = useNavigate();
  const name = user?.username || "Researcher";
  const initial = name.charAt(0).toUpperCase();

  const onLogout = async () => {
    await handleLogout();
    navigate("/");
  };

  return (
    <main className="profile-page">
      <header className="profile-topbar">
        <button type="button" className="profile-brand" onClick={() => navigate("/")}>
          <span><LogoIcon size={15} color="var(--color-primary-fg)" /></span>
          <strong>ResearchAI</strong>
        </button>
        <div className="profile-topbar__actions">
          <ThemeToggle />
          <button type="button" onClick={() => navigate("/")} className="profile-back">
            <i className="ri-arrow-left-line" aria-hidden="true" />
            <span>Research desk</span>
          </button>
        </div>
      </header>

      <section className="profile-content">
        <div className="profile-heading">
          <p>YOUR SPACE</p>
          <h1>Account details</h1>
          <span>Manage your identity for the ResearchAI workspace.</span>
        </div>

        <article className="profile-card">
          <div className="profile-card__identity">
            <div className="profile-avatar">{initial}</div>
            <div>
              <span className="profile-card__eyebrow">PERSONAL WORKSPACE</span>
              <h2>{name}</h2>
              <p>{user?.email || "No email address available"}</p>
            </div>
          </div>

          <div className="profile-details">
            <div>
              <span>Display name</span>
              <strong>{name}</strong>
            </div>
            <div>
              <span>Email address</span>
              <strong>{user?.email || "Not provided"}</strong>
            </div>
            <div>
              <span>Workspace</span>
              <strong>ResearchAI personal</strong>
            </div>
          </div>

          <div className="profile-card__actions">
            <button type="button" onClick={() => navigate("/")} className="profile-primary">
              <i className="ri-arrow-left-line" aria-hidden="true" />
              Return to research
            </button>
            <button type="button" onClick={onLogout} className="profile-signout">
              <i className="ri-logout-box-r-line" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </article>
        <p className="profile-footnote"><i className="ri-shield-check-line" /> Your account details are used to keep your research workspace connected.</p>
      </section>
    </main>
  );
};

export default Profile;
