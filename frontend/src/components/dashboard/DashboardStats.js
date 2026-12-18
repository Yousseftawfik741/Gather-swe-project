
import { EVENT_STATUSES } from '../../utils/eventCollectionStorage';
import './DashboardStats.css';

export function getDashboardStats(events = []) {
  const records = Array.isArray(events)
    ? events.filter((record) => record?.event)
    : [];

  const now = Date.now();

  const upcomingEvents = records.filter((record) => {
    const startDate = new Date(
      record.event.startDate
    ).getTime();

    return (
      Number.isFinite(startDate) &&
      startDate >= now &&
      record.status !== EVENT_STATUSES.COMPLETED
    );
  }).length;

  const planningEvents = records.filter(
    (record) => record.status === EVENT_STATUSES.DRAFT
  ).length;

  const totalBudget = records.reduce((total, record) => {
    const budget = Number(record.event.plannedBudget);

    return Number.isFinite(budget) && budget >= 0
      ? total + budget
      : total;
  }, 0);

  return {
    totalEvents: records.length,
    upcomingEvents,
    planningEvents,
    totalBudget
  };
}

function formatBudget(amount) {
  return new Intl.NumberFormat('en-EG', {
    style: 'currency',
    currency: 'EGP',
    maximumFractionDigits: 2,
    minimumFractionDigits: 0
  }).format(amount);
}

function StatsIcon({ name }) {
  const icons = {
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
        <path d="M8 15h2M14 15h2" />
      </>
    ),

    upcoming: (
      <>
        <path d="M21 11V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5" />
        <path d="M16 3v4M8 3v4M3 10h18" />
        <circle cx="17" cy="17" r="5" />
        <path d="M17 14v3l2 1" />
      </>
    ),

    planning: (
      <>
        <rect x="5" y="4" width="14" height="17" rx="2" />
        <rect x="9" y="2" width="6" height="4" rx="1" />
        <path d="m8 11 1 1 2-2M13 11h3" />
        <path d="m8 16 1 1 2-2M13 16h3" />
      </>
    ),

    wallet: (
      <>
        <path d="M20 8V6a2 2 0 0 0-2-2H6a3 3 0 0 0 0 6h14" />
        <path d="M3 7v11a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1" />
        <path d="M21 13h-5a2 2 0 0 0 0 4h5" />
        <path d="M16 15h.01" />
      </>
    )
  };

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  );
}

function DashboardStats({ events = [] }) {
  const stats = getDashboardStats(events);

  const cards = [
    {
      id: 'total',
      title: 'Total events',
      value: stats.totalEvents,
      description: 'All your celebrations',
      icon: 'calendar',
      theme: 'gold'
    },
    {
      id: 'upcoming',
      title: 'Upcoming events',
      value: stats.upcomingEvents,
      description: 'Exciting moments ahead',
      icon: 'upcoming',
      theme: 'green'
    },
    {
      id: 'planning',
      title: 'Events in planning',
      value: stats.planningEvents,
      description: 'Plans taking shape',
      icon: 'planning',
      theme: 'rose'
    },
    {
      id: 'budget',
      title: 'Total planned budget',
      value: formatBudget(stats.totalBudget),
      description: 'Across all your events',
      icon: 'wallet',
      theme: 'brown'
    }
  ];

  return (
    <section
      className="gather-dashboard-stats"
      aria-label="Event statistics"
    >
      {cards.map((card) => (
        <article
          key={card.id}
          className={`gather-stat-card gather-stat-${card.theme}`}
        >
          <div className="gather-stat-icon">
            <StatsIcon name={card.icon} />
          </div>

          <div className="gather-stat-content">
            <h3>{card.title}</h3>

            <strong className="gather-stat-value">
              {card.value}
            </strong>

            <p>{card.description}</p>
          </div>
        </article>
      ))}
    </section>
  );
}

export default DashboardStats;
