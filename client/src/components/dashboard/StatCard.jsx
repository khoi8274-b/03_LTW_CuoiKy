const StatCard = ({ title, value, subtitle, variant = 'primary' }) => {
  return (
    <article className={`m6-card m6-stat-card m6-stat-${variant}`}>
      <p className="m6-stat-title">{title}</p>
      <p className="m6-stat-value">{value}</p>
      {subtitle && <p className="m6-stat-sub">{subtitle}</p>}
    </article>
  );
};

export default StatCard;
