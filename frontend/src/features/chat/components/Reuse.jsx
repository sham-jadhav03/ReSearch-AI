export const FeatureCard = ({ icon, title, desc }) => (
  <div className="feature-card">
    <div className="feature-card__icon">
      <i className={icon} />
    </div>
    <p className="feature-card__title">{title}</p>
    <p className="feature-card__desc">{desc}</p>
  </div>
);
