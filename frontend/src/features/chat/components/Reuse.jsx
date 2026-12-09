export const FeatureCard = ({ icon, title, desc }) => (
  <div className="feature-card">
    <div className="feature-card__icon" aria-hidden="true">
      <i className={icon} />
    </div>
    <h3 className="feature-card__title">{title}</h3>
    <p className="feature-card__desc">{desc}</p>
  </div>
);
