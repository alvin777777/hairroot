import { useEffect, useState } from "react";
import { BookingEvent, formatDay, formatRange, formatTime } from "../api.js";

type Viewer = "customer" | "staff";

// F-14 (AC-88): one sentence per event, oldest first, in Bangkok time.
export function describeEvent(event: BookingEvent, viewer: Viewer): string {
  const range = (times: BookingEvent["to"]) => (times ? formatRange(times.startAt, times.endAt) : "an unknown time");
  switch (event.type) {
    case "CREATED": return `Booked for ${range(event.to)}`;
    case "RESCHEDULED": return `Moved from ${range(event.from)} to ${range(event.to)}`;
    case "CANCELLED":
      if (event.actor === "STAFF") return event.reason ? `Cancelled by the clinic: ${event.reason}` : "Cancelled by the clinic";
      if (event.actor === "CUSTOMER") return viewer === "customer" ? "Cancelled by you" : "Cancelled by the customer";
      return "Cancelled";
    case "COMPLETED": return "Marked completed";
    case "NO_SHOW": return "Marked no-show";
  }
}

export default function BookingHistory({ load, viewer, refreshKey }: {
  load: () => Promise<{ events: BookingEvent[] }>;
  viewer: Viewer;
  refreshKey?: unknown;
}) {
  const [events, setEvents] = useState<BookingEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    setEvents(null);
    setError(null);
    load()
      .then((response) => { if (current) setEvents(Array.isArray(response?.events) ? response.events : []); })
      .catch((err: Error) => { if (current) setError(err.message || "Unable to load the history."); });
    return () => { current = false; };
    // `load` is recreated on every render; the caller changes refreshKey when the history must reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  return (
    <section aria-label="History" className="mt-2">
      {error && <div className="alert alert-danger py-2 mb-0" role="alert">{error}</div>}
      {!events && !error && <p className="text-body-secondary mb-0" role="status">Loading history…</p>}
      {events?.length === 0 && <p className="mb-0">No history recorded for this booking.</p>}
      {events && events.length > 0 && (
        <ol className="list-unstyled mb-0 small" aria-label="History">
          {events.map((event, index) => (
            <li key={index} className="py-1 border-bottom">
              <span className="text-body-secondary">{formatDay(event.at)}, {formatTime(event.at)}</span>{" — "}{describeEvent(event, viewer)}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
