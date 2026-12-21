export const categories = ["Tech", "Music", "Arts", "Sports", "Workshops", "Business"];
export const statuses = ["Live", "Upcoming", "Draft", "Ended"];

const cairoDayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Cairo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function cairoDate(now, daysFromToday, time) {
  const [year, month, day] = cairoDayFormat.format(now).split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + daysFromToday));
  return date.toISOString().slice(0, 10) + "T" + time;
}

function ticketTier(name, price, quantity, sold = 0) {
  return { name, price, quantity, sold, gross: price * sold };
}

export function createMockWorkspace(now = new Date()) {
  // Dates are relative to today so the example always has upcoming events.
  const events = [
    {
      id: "cairo-after-dark",
      title: "Cairo After Dark",
      category: "Music",
      status: "Live",
      date: cairoDate(now, 0, "20:00"),
      venue: "The Greek Campus, Downtown",
      ticketTypes: [
        ticketTier("General Admission", 350, 400, 332),
        ticketTier("Backstage", 550, 100, 80),
      ],
      checkedIn: 276,
    },
    {
      id: "frontend-cairo",
      title: "Frontend Cairo",
      category: "Tech",
      status: "Upcoming",
      date: cairoDate(now, 5, "10:00"),
      venue: "Consoleya, Downtown",
      ticketTypes: [
        ticketTier("General Admission", 450, 200, 151),
        ticketTier("Workshop Pass", 650, 50, 33),
      ],
      checkedIn: 0,
    },
    {
      id: "zamalek-print-fair",
      title: "Zamalek Print Fair",
      category: "Arts",
      status: "Upcoming",
      date: cairoDate(now, 12, "12:00"),
      venue: "Townhouse Gallery, Downtown",
      ticketTypes: [
        ticketTier("Day Pass", 120, 200, 126),
        ticketTier("Weekend Pass", 200, 100, 30),
      ],
      checkedIn: 0,
    },
    {
      id: "nile-run-club",
      title: "Nile Run Club 10K",
      category: "Sports",
      status: "Ended",
      date: cairoDate(now, -7, "07:00"),
      venue: "Gezira Youth Center, Zamalek",
      ticketTypes: [ticketTier("Race Entry", 280, 280, 248)],
      checkedIn: 221,
    },
    {
      id: "clay-in-the-city",
      title: "Clay in the City",
      category: "Workshops",
      status: "Draft",
      date: cairoDate(now, 18, "16:00"),
      venue: "Darb 1718, Old Cairo",
      ticketTypes: [ticketTier("Studio Pass", 550, 32)],
      checkedIn: 0,
    },
    {
      id: "founders-table",
      title: "Founders’ Table",
      category: "Business",
      status: "Draft",
      date: cairoDate(now, 24, "18:30"),
      venue: "MQR, New Cairo",
      ticketTypes: [ticketTier("General Admission", 400, 80)],
      checkedIn: 0,
    },
  ];

  const sampleActivity = [
    { eventId: "cairo-after-dark", type: "Check-in", tier: "General Admission", quantity: 1, minutesAgo: 3 },
    { eventId: "frontend-cairo", type: "Order", tier: "Workshop Pass", quantity: 2, minutesAgo: 14 },
    { eventId: "zamalek-print-fair", type: "Order", tier: "Day Pass", quantity: 4, minutesAgo: 26 },
    { eventId: "cairo-after-dark", type: "Order", tier: "Backstage", quantity: 2, minutesAgo: 48 },
    { eventId: "frontend-cairo", type: "Order", tier: "General Admission", quantity: 3, minutesAgo: 62 },
  ];
  const activity = sampleActivity.map(({ minutesAgo, ...entry }, index) => {
    const timestamp = now.getTime() - minutesAgo * 60_000;
    return { ...entry, id: "activity-" + index, at: new Date(timestamp).toISOString() };
  });

  return { events, activity };
}
