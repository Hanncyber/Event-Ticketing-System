import { BarChart3, CalendarDays, ChartNoAxesColumnIncreasing, CircleCheck, Ticket, Wallet } from "lucide-react";
import CapacityBar from "../components/CapacityBar";
import { formatActivityTime, formatDay, formatEventDate, formatNumber } from "../data/formatters";
import { getEventTotals } from "../services/eventService";

export default function Dashboard({ user, workspace, dashboard, loading, error, onRetry }) {
  let eventsRevenue = 0;
  let eventsSold = 0;
  let activeEvents = 0;

  for (let i = 0; i < workspace.events.length; i++) {
    const event = workspace.events[i];
    const totals = getEventTotals(event);

    if (event.status !== "cancelled") {
      eventsRevenue += totals.gross;
      eventsSold += totals.sold;
    }

    if (isActiveEvent(event)) {
      activeEvents++;
    }
  }

  let revenue = eventsRevenue;
  let sold = eventsSold;
  const active = activeEvents;
  let rate = "—";

  if (dashboard && dashboard.summary) {
    const confirmedBookingsRevenue = dashboard.summary.bookings
      ? dashboard.summary.bookings.confirmedBookingValue || 0
      : 0;
    if (confirmedBookingsRevenue > revenue) {
      revenue = confirmedBookingsRevenue;
    }

    const validTickets = dashboard.summary.tickets ? dashboard.summary.tickets.valid || 0 : 0;
    const usedTickets = dashboard.summary.tickets ? dashboard.summary.tickets.used || 0 : 0;
    const totalActiveTickets = validTickets + usedTickets;

    if (totalActiveTickets > sold) {
      sold = totalActiveTickets;
    }

    if (totalActiveTickets > 0) {
      rate = Math.round((usedTickets / totalActiveTickets) * 100) + "%";
    } else if (sold > 0) {
      rate = "0%";
    }
  }

  const stats = [
    { name: "Total Revenue", value: formatNumber(revenue), unit: "EGP", icon: Wallet },
    { name: "Tickets Sold", value: formatNumber(sold), icon: Ticket },
    { name: "Active Events", value: active, icon: CalendarDays },
    { name: "Check-in Rate", value: rate, icon: ChartNoAxesColumnIncreasing },
  ];

  return (
    <div className="workspace-glow">
      <div className="container workspace-page">
        <header className="page-heading">
          <div>
            <span className="eyebrow">Organizer Dashboard</span>
            <h1>Welcome, {user.name}.</h1>
            <p>Track sales and ticket capacity for the events you organize.</p>
          </div>
          <span className="page-date">
            <CalendarDays size={16} aria-hidden="true" />{formatDay(new Date())} · Cairo
          </span>
        </header>

        {loading ? (
          <section className="panel empty-state">
            <p role="status">Loading your dashboard...</p>
          </section>
        ) : error ? (
          <section className="panel empty-state">
            <h2>Could not load dashboard</h2>
            <p role="alert">{error}</p>
            <button className="button button--primary" onClick={onRetry}>Try again</button>
          </section>
        ) : (
          <>
            <section className="stats-grid" aria-label="Organizer metrics">
              {stats.map(({ name, value, unit, icon: Icon }) => (
                <article className="panel stat-card" key={name}>
                  <div>
                    <h2>{name}</h2>
                    <Icon size={17} aria-hidden="true" />
                  </div>
                  <strong>{value} {unit && <span>{unit}</span>}</strong>
                </article>
              ))}
            </section>
            <DashboardCards workspace={workspace} revenue={revenue} />
          </>
        )}
      </div>
    </div>
  );
}

export function DashboardCards({ workspace, revenue }) {
  return (
    <div className="dashboard-cards">
      <RecentActivity activity={workspace.activity} events={workspace.events} />
      <RevenueOverview events={workspace.events} revenue={revenue} />
      <UpcomingEvents events={workspace.events} />
    </div>
  );
}

function RecentActivity({ activity, events }) {
  const recentActivity = activity.slice(0, 3);

  return (
    <section className="panel activity-panel">
      <header className="card-heading">
        <div>
          <h2>Recent Activity</h2>
          <p>Ticket orders &amp; check-ins</p>
        </div>
        <span className="card-icon"><Ticket size={18} aria-hidden="true" /></span>
      </header>
      {recentActivity.length === 0 ? (
        <p className="empty-copy">No recent ticket activity.</p>
      ) : (
        <ul className="activity-list">
          {recentActivity.map((entry) => {
            const event = events.find((item) => item.id === entry.eventId);
            const Icon = entry.type === "Check-in" ? CircleCheck : Ticket;
            const activityTime = formatActivityTime(entry.at);
            const title = entry.eventTitle || (event ? event.title : "Event");

            return (
              <li key={entry.id} className="activity-row">
                <span className="activity-icon"><Icon size={15} aria-hidden="true" /></span>
                <div>
                  <strong>{title}</strong>
                  <span>{entry.type} · {entry.quantity} × {entry.tier}</span>
                </div>
                <time dateTime={entry.at} title={activityTime}>{activityTime.slice(-5)}</time>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function RevenueOverview({ events, revenue }) {
  const eventsWithRevenue = [];
  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    if (event.status === "cancelled") continue;

    const gross = getEventTotals(event).gross;
    if (gross > 0) {
      eventsWithRevenue.push({
        id: event.id,
        title: event.title,
        date: event.date,
        gross: gross,
      });
    }
  }

  const chartEvents = eventsWithRevenue
    .sort((first, second) => new Date(first.date) - new Date(second.date))
    .slice(-4);
  const highestRevenue = Math.max(0, ...chartEvents.map((event) => event.gross));

  return (
    <section className="panel sales-panel">
      <header className="card-heading">
        <div>
          <h2>Revenue Overview</h2>
          <p>Gross sales by event</p>
        </div>
        <span className="card-icon"><BarChart3 size={18} aria-hidden="true" /></span>
      </header>
      <div className="sales-total">{formatNumber(revenue)} <span>EGP</span></div>

      {chartEvents.length === 0 ? (
        <p className="empty-copy">No recorded ticket sales.</p>
      ) : (
        <ul className="sales-chart" aria-label="Gross revenue for recent events">
          {chartEvents.map((event) => {
            const barHeight = (event.gross / highestRevenue) * 100 + "%";
            const eventRevenue = formatNumber(event.gross) + " EGP";

            return (
              <li key={event.id}>
                <div className="chart-track">
                  <div
                    className="chart-bar"
                    style={{ height: barHeight }}
                    title={event.title + " · " + eventRevenue}
                    aria-hidden="true"
                  />
                </div>
                <span className="chart-label" aria-hidden="true">{event.title.split(" ")[0]}</span>
                <span className="sr-only">{event.title}: {eventRevenue}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function UpcomingEvents({ events }) {
  const nextEvents = events
    .filter(isActiveEvent)
    .sort((first, second) => new Date(first.date) - new Date(second.date))
    .slice(0, 3);

  return (
    <section className="panel schedule-panel">
      <header className="card-heading">
        <div>
          <h2>Upcoming Events</h2>
          <p>Schedule &amp; ticket capacity</p>
        </div>
        <span className="card-icon"><CalendarDays size={18} aria-hidden="true" /></span>
      </header>
      {nextEvents.length === 0 ? (
        <p className="empty-copy">Create an active event to show it here.</p>
      ) : (
        <ul className="schedule-list">
          {nextEvents.map((event) => {
            const { sold, capacity } = getEventTotals(event);
            const [day, month] = formatEventDate(event.date, false).split(" ");

            return (
              <li className="schedule-row" key={event.id}>
                <time className="date-tile" dateTime={event.date}>
                  <strong>{day}</strong><span>{month}</span>
                </time>
                <div>
                  <div className="schedule-name">
                    <strong>{event.title}</strong>
                    {event.status === "Live" && <span>Live</span>}
                    {event.status === "active" && <span>Active</span>}
                  </div>
                  <CapacityBar sold={sold} capacity={capacity} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function isActiveEvent(event) {
  return event.status === "active" || event.status === "Live" || event.status === "Upcoming";
}

export function dashboardStats(events) {
  let revenue = 0;
  let sold = 0;
  let active = 0;
  let eligibleTickets = 0;
  let checkedIn = 0;

  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    const totals = getEventTotals(event);

    if (event.status !== "cancelled") {
      revenue += totals.gross;
      sold += totals.sold;
    }

    if (isActiveEvent(event)) active++;

    if (event.status === "Live" || event.status === "Ended") {
      eligibleTickets += totals.sold;
      checkedIn += event.checkedIn || 0;
    }
  }

  const rate = eligibleTickets ? Math.round(100 * checkedIn / eligibleTickets) + "%" : "—";
  return { revenue, sold, active, rate };
}
