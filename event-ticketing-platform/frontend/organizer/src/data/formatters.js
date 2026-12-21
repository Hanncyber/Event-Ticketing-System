const numberFormat = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 });
const cairoDateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Cairo",
});

const localDateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const dateLabel = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const activityLabel = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Africa/Cairo",
});

export function formatNumber(number) {
  return numberFormat.format(number);
}

export function formatDay(date) {
  return cairoDateFormat.format(date);
}

export function formatEventDate(date, includeTime = true) {
  if (!date) return "";

  if (date.includes("Z") || date.includes("+") || date.length > 16) {
    const parsed = new Date(date);
    if (isNaN(parsed.getTime())) return "";

    const dayText = localDateFormat.format(parsed);
    if (!includeTime) {
      return dayText;
    }

    const hours = String(parsed.getHours()).padStart(2, "0");
    const minutes = String(parsed.getMinutes()).padStart(2, "0");
    return dayText + " · " + hours + ":" + minutes;
  }

  const [day, time] = date.split("T");
  const label = dateLabel.format(new Date(day + "T00:00:00Z"));
  return includeTime ? label + " · " + time : label;
}

export function formatDateForInput(dateString) {
  if (!dateString) return "";
  const parsed = new Date(dateString);
  if (isNaN(parsed.getTime())) return "";

  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  const hours = String(parsed.getHours()).padStart(2, "0");
  const minutes = String(parsed.getMinutes()).padStart(2, "0");
  return year + "-" + month + "-" + day + "T" + hours + ":" + minutes;
}

export function formatActivityTime(timestamp) {
  return activityLabel.format(new Date(timestamp));
}
