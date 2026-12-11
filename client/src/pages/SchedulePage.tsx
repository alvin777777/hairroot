import { FormEvent, useCallback, useEffect, useState } from "react";
import { ApiError, BookingFilters, BookingStatus, Schedule, ScheduleBooking, ScheduleSlot, SeriesResult, addMinutes, bangkokToIso, cancelStaffBooking, createSlot, createSlotSeries, dayKey, formatDay, formatRange, formatTime, getMySchedules, ScheduleSummary, getScheduleBookingHistory, getScheduleBookings, getScheduleSlots, getScheduleSummary, groupByDay, recordBookingOutcome, removeSlot, updateSlot } from "../api.js";

import BookingHistory from "../components/BookingHistory.js";

const DURATIONS = [30, 45, 60, 90, 120];

export default function SchedulePage() {
  const [schedules, setSchedules] = useState<Schedule[] | null>(null);
  const [scheduleId, setScheduleId] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [slots, setSlots] = useState<ScheduleSlot[] | null>(null);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [duration, setDuration] = useState(30);
  const [repeatWeekly, setRepeatWeekly] = useState(false);
  const [weeks, setWeeks] = useState(4);
  const [skipped, setSkipped] = useState<SeriesResult["skipped"]>([]);
  const [nothingAdded, setNothingAdded] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editTime, setEditTime] = useState("");
  const [editDuration, setEditDuration] = useState(30);
  const [busySlotId, setBusySlotId] = useState<number | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<number, string>>({});
  const [cancelBookingId, setCancelBookingId] = useState<number | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelReasonError, setCancelReasonError] = useState("");
  const [bookings, setBookings] = useState<ScheduleBooking[] | null>(null);
  const [bookingsError, setBookingsError] = useState<string | null>(null);
  const [bookingStatus, setBookingStatus] = useState("");
  const [bookingFrom, setBookingFrom] = useState("");
  const [bookingTo, setBookingTo] = useState("");
  const [bookingFilters, setBookingFilters] = useState<BookingFilters>({});
  const [bookingFilterFields, setBookingFilterFields] = useState<Record<string, string>>({});
  const [historyBookingId, setHistoryBookingId] = useState<number | null>(null);
  const [summary, setSummary] = useState<ScheduleSummary | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  useEffect(() => {
    getMySchedules()
      .then((r) => {
        setSchedules(r.schedules);
        setScheduleId(r.schedules[0]?.id ?? null);
      })
      .catch((err: Error) => setLoadError(err.message));
  }, []);

  useEffect(() => {
    if (scheduleId !== null) loadSlots(scheduleId);
  }, [scheduleId]);

  const loadBookings = useCallback((id: number, filters: BookingFilters = bookingFilters) => {
    setBookings(null);
    setBookingsError(null);
    return getScheduleBookings(id, filters)
      .then((response) => setBookings(response.bookings))
      .catch((err: Error) => {
        if (err instanceof ApiError && Object.keys(err.fields).length) {
          setBookingFilterFields(err.fields);
          setBookings([]);
        } else setBookingsError(err.message);
      });
  }, [bookingFilters]);

  useEffect(() => {
    if (scheduleId !== null) void loadBookings(scheduleId);
  }, [scheduleId, loadBookings]);

  // F-15: the Summary uses the Bookings date range (inclusive Bangkok days, as in F-12).
  const summaryRange = { ...(bookingFilters.from ? { from: bookingFilters.from } : {}), ...(bookingFilters.to ? { to: bookingFilters.to } : {}) };
  const summaryRangeKey = JSON.stringify(summaryRange);
  const loadSummary = useCallback((id: number) => {
    setSummary(null);
    setSummaryError(null);
    return getScheduleSummary(id, JSON.parse(summaryRangeKey))
      .then((response) => setSummary(response.summary))
      .catch((err: Error) => setSummaryError(err instanceof ApiError && Object.keys(err.fields).length ? "Fix the highlighted filters to load the summary." : err.message));
  }, [summaryRangeKey]);

  useEffect(() => {
    if (scheduleId !== null) void loadSummary(scheduleId);
  }, [scheduleId, loadSummary]);

  // Every action on the page that changes slots or bookings reloads the slots, so the summary refreshes with them.
  function loadSlots(id: number) {
    if (slots !== null) void loadSummary(id);
    setSlots(null);
    setSlotsError(null);
    return getScheduleSlots(id)
      .then((r) => setSlots(r.slots))
      .catch((err: Error) => setSlotsError(err.message));
  }

  function applyBookingFilters(event: FormEvent) {
    event.preventDefault();
    const next: BookingFilters = {
      ...(bookingStatus ? { status: bookingStatus as BookingStatus } : {}),
      ...(bookingFrom ? { from: bookingFrom } : {}),
      ...(bookingTo ? { to: bookingTo } : {}),
    };
    setBookingFilterFields({});
    setBookingFilters(next);
  }

  function clearBookingFilters() {
    setBookingStatus("");
    setBookingFrom("");
    setBookingTo("");
    setBookingFilterFields({});
    setBookingFilters({});
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    if (scheduleId === null) return;
    setFields({});
    setError(null);
    setNotice(null);
    setSkipped([]);
    setNothingAdded(false);
    setSubmitting(true);
    try {
      const startAt = bangkokToIso(date, time);
      const endAt = addMinutes(startAt, duration);
      if (repeatWeekly) {
        const result = await createSlotSeries(scheduleId, startAt, endAt, weeks);
        setSkipped(result.skipped);
        setNotice(`Added ${result.created.length} of ${weeks} times.`);
        setNothingAdded(result.created.length === 0);
      } else {
        await createSlot(scheduleId, startAt, endAt);
        setNotice("Time added.");
      }
      setTime("");
      await loadSlots(scheduleId);
    } catch (err) {
      setFields(err instanceof ApiError ? err.fields : {});
      setError(err instanceof Error ? err.message : "Unable to add this time.");
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(slot: ScheduleSlot) {
    setEditingId(slot.id);
    setEditDate(dayKey(slot.startAt));
    setEditTime(formatTime(slot.startAt));
    const minutes = (new Date(slot.endAt).getTime() - new Date(slot.startAt).getTime()) / 60_000;
    setEditDuration(DURATIONS.includes(minutes) ? minutes : 30);
    setRowErrors((current) => ({ ...current, [slot.id]: "" }));
  }

  async function onEdit(e: FormEvent, slotId: number) {
    e.preventDefault();
    if (scheduleId === null) return;
    setBusySlotId(slotId);
    setNotice(null);
    setRowErrors((current) => ({ ...current, [slotId]: "" }));
    try {
      const startAt = bangkokToIso(editDate, editTime);
      await updateSlot(scheduleId, slotId, startAt, addMinutes(startAt, editDuration));
      setEditingId(null);
      setNotice("Time updated.");
      await loadSlots(scheduleId);
    } catch (err) {
      setRowErrors((current) => ({ ...current, [slotId]: err instanceof Error ? err.message : "Unable to update this time." }));
      if (err instanceof ApiError && err.code === "SLOT_BOOKED") await loadSlots(scheduleId);
    } finally {
      setBusySlotId(null);
    }
  }

  async function onRemove(slot: ScheduleSlot) {
    if (scheduleId === null || !window.confirm(`Remove ${formatTime(slot.startAt)}?`)) return;
    setBusySlotId(slot.id);
    setNotice(null);
    setRowErrors((current) => ({ ...current, [slot.id]: "" }));
    try {
      await removeSlot(scheduleId, slot.id);
      if (editingId === slot.id) setEditingId(null);
      setNotice("Time removed.");
      await loadSlots(scheduleId);
    } catch (err) {
      setRowErrors((current) => ({ ...current, [slot.id]: err instanceof Error ? err.message : "Unable to remove this time." }));
      if (err instanceof ApiError && err.code === "SLOT_BOOKED") await loadSlots(scheduleId);
    } finally {
      setBusySlotId(null);
    }
  }

  function startStaffCancel(slot: ScheduleSlot) {
    setCancelBookingId(slot.booking!.id);
    setCancelReason("");
    setCancelReasonError("");
    setRowErrors((current) => ({ ...current, [slot.id]: "" }));
  }

  async function onStaffCancel(event: FormEvent, slot: ScheduleSlot) {
    event.preventDefault();
    if (scheduleId === null || !slot.booking) return;
    setBusySlotId(slot.id);
    setCancelReasonError("");
    setRowErrors((current) => ({ ...current, [slot.id]: "" }));
    try {
      await cancelStaffBooking(scheduleId, slot.booking.id, cancelReason);
      setCancelBookingId(null);
      setNotice("Booking cancelled. The customer can see your reason.");
      await Promise.all([loadSlots(scheduleId), loadBookings(scheduleId)]);
    } catch (err) {
      if (err instanceof ApiError && err.fields.reason) setCancelReasonError(err.fields.reason);
      else setRowErrors((current) => ({ ...current, [slot.id]: err instanceof Error ? err.message : "Unable to cancel this booking." }));
      if (err instanceof ApiError && err.code === "BOOKING_NOT_ACTIVE") {
        await Promise.all([loadSlots(scheduleId), loadBookings(scheduleId)]);
      }
    } finally {
      setBusySlotId(null);
    }
  }

  async function onOutcome(slot: ScheduleSlot, outcome: "COMPLETED" | "NO_SHOW") {
    if (scheduleId === null || !slot.booking) return;
    const label = outcome === "COMPLETED" ? "Completed" : "No-show";
    if (!window.confirm(`Record ${label} for ${slot.booking.customer.name} at ${formatTime(slot.startAt)}?`)) return;
    setBusySlotId(slot.id);
    setNotice(null);
    setRowErrors((current) => ({ ...current, [slot.id]: "" }));
    try {
      await recordBookingOutcome(scheduleId, slot.booking.id, outcome);
      setNotice("Outcome recorded.");
      await Promise.all([loadSlots(scheduleId), loadBookings(scheduleId)]);
    } catch (err) {
      setRowErrors((current) => ({ ...current, [slot.id]: err instanceof Error ? err.message : "Unable to record this outcome." }));
      if (err instanceof ApiError && err.code === "BOOKING_NOT_ACTIVE") {
        await Promise.all([loadSlots(scheduleId), loadBookings(scheduleId)]);
      }
    } finally {
      setBusySlotId(null);
    }
  }

  if (loadError) return <div className="alert alert-danger" role="alert">{loadError}</div>;
  if (!schedules) return <p className="text-body-secondary" role="status">Loading schedules…</p>;
  if (schedules.length === 0) return <p>No schedules are assigned to you yet.</p>;

  return (
    <div style={{ maxWidth: 720 }}>
      <h1 className="h4 mb-3">My schedule</h1>
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {nothingAdded && <p role="status">No times were added. See the skipped dates below.</p>}
      {skipped.length > 0 && (
        <ul className="list-group mb-3" aria-label="Skipped weekly times">
          {skipped.map((item) => <li className="list-group-item" key={item.startAt}>
            {formatDay(item.startAt)}, {formatTime(item.startAt)}: {item.code === "SLOT_OVERLAP" ? "Overlaps another slot" : "Already in the past"}
          </li>)}
        </ul>
      )}
      <div className="mb-3">
        <label htmlFor="schedule" className="form-label">Service</label>
        <select id="schedule" className="form-select" value={scheduleId ?? ""} onChange={(e) => { setScheduleId(Number(e.target.value)); setBookingFilters({}); setBookingFilterFields({}); }}>
          {schedules.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>

      <section className="card mb-4">
        <div className="card-body">
          <h2 className="h6">Add an available time</h2>
          {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
          <form onSubmit={onCreate} noValidate className="row g-2">
            <div className="col-sm-4">
              <label htmlFor="date" className="form-label">Date</label>
              <input id="date" type="date" className={`form-control ${fields.startAt ? "is-invalid" : ""}`} value={date} onChange={(e) => setDate(e.target.value)} />
              {fields.startAt && <div className="invalid-feedback">{fields.startAt}</div>}
            </div>
            <div className="col-sm-4">
              <label htmlFor="time" className="form-label">Start time (Bangkok)</label>
              <input id="time" type="time" className={`form-control ${fields.startAt ? "is-invalid" : ""}`} value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
            <div className="col-sm-4">
              <label htmlFor="duration" className="form-label">Duration</label>
              <select id="duration" className={`form-select ${fields.endAt ? "is-invalid" : ""}`} value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                {DURATIONS.map((d) => <option key={d} value={d}>{d} minutes</option>)}
              </select>
              {fields.endAt && <div className="invalid-feedback">{fields.endAt}</div>}
            </div>
            <div className="col-12">
              <div className="form-check">
                <input id="repeat-weekly" className="form-check-input" type="checkbox" checked={repeatWeekly} onChange={(event) => setRepeatWeekly(event.target.checked)} />
                <label htmlFor="repeat-weekly" className="form-check-label">Repeat weekly</label>
              </div>
            </div>
            {repeatWeekly && <div className="col-sm-4">
              <label htmlFor="weeks" className="form-label">Number of weeks</label>
              <input id="weeks" type="number" min={2} max={12} step={1} className={`form-control ${fields.weeks ? "is-invalid" : ""}`} value={weeks} onChange={(event) => setWeeks(Number(event.target.value))} />
              {fields.weeks && <div className="invalid-feedback">{fields.weeks}</div>}
            </div>}
            <div className="col-12">
              <button type="submit" className="btn btn-primary" disabled={submitting}>{submitting ? "Saving…" : repeatWeekly ? `Add ${weeks} weekly times` : "Add time"}</button>
            </div>
          </form>
        </div>
      </section>

      <h2 className="h5">Times and bookings</h2>
      {slotsError && <div className="alert alert-danger" role="alert">{slotsError}</div>}
      {!slots && !slotsError && <p className="text-body-secondary" role="status">Loading slots…</p>}
      {slots?.length === 0 && <p>No slots on this schedule yet. Add an available time above.</p>}
      {slots && groupByDay(slots).map((day) => (
        <section key={day.key} className="mb-3">
          <h3 className="h6 text-body-secondary">{day.label}</h3>
          <div className="list-group">
            {day.items.map((slot) => (
              <div key={slot.id} className="list-group-item" data-testid="schedule-slot">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                  <span className="fw-semibold">{formatTime(slot.startAt)} to {formatTime(slot.endAt)}</span>
                  {slot.booking ? (
                    <span><span className="badge text-bg-primary me-2">{slot.booking.status === "COMPLETED" ? "Completed" : slot.booking.status === "NO_SHOW" ? "No-show" : "Booked"}</span>{slot.booking.customer.name}: {slot.booking.topic}</span>
                  ) : (
                    <span className="badge text-bg-light border">Available</span>
                  )}
                  {slot.booking && new Date(slot.startAt).getTime() > Date.now() && (
                    <button type="button" className="btn btn-sm btn-outline-danger" disabled={busySlotId !== null} onClick={() => startStaffCancel(slot)}>Cancel booking</button>
                  )}
                  {slot.booking?.status === "ACTIVE" && new Date(slot.startAt).getTime() <= Date.now() && (
                    <span className="d-flex flex-wrap gap-2">
                      <button type="button" className="btn btn-sm btn-outline-success" disabled={busySlotId !== null} onClick={() => void onOutcome(slot, "COMPLETED")}>Completed</button>
                      <button type="button" className="btn btn-sm btn-outline-secondary" disabled={busySlotId !== null} onClick={() => void onOutcome(slot, "NO_SHOW")}>No-show</button>
                    </span>
                  )}
                  {!slot.booking && new Date(slot.startAt).getTime() > Date.now() && (
                    <span className="d-flex gap-2">
                      <button type="button" className="btn btn-sm btn-outline-primary" disabled={busySlotId !== null} onClick={() => startEdit(slot)}>Edit</button>
                      <button type="button" className="btn btn-sm btn-outline-danger" disabled={busySlotId !== null} onClick={() => void onRemove(slot)}>Remove</button>
                    </span>
                  )}
                </div>
                {rowErrors[slot.id] && <div className="alert alert-danger mt-2 mb-0" role="alert">{rowErrors[slot.id]}</div>}
                {slot.booking && cancelBookingId === slot.booking.id && (
                  <form className="mt-2" onSubmit={(event) => void onStaffCancel(event, slot)} noValidate>
                    <label className="form-label" htmlFor={`cancel-reason-${slot.id}`}>Reason</label>
                    <input id={`cancel-reason-${slot.id}`} className={`form-control ${cancelReasonError ? "is-invalid" : ""}`} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} />
                    {cancelReasonError && <div className="invalid-feedback">{cancelReasonError}</div>}
                    <div className="d-flex gap-2 mt-2">
                      <button type="submit" className="btn btn-danger btn-sm" disabled={busySlotId !== null}>{busySlotId === slot.id ? "Cancelling…" : "Confirm cancellation"}</button>
                      <button type="button" className="btn btn-outline-secondary btn-sm" disabled={busySlotId !== null} onClick={() => setCancelBookingId(null)}>Keep booking</button>
                    </div>
                  </form>
                )}
                {editingId === slot.id && (
                  <form className="row g-2 mt-2" onSubmit={(event) => void onEdit(event, slot.id)} noValidate>
                    <div className="col-sm-4">
                      <label className="form-label" htmlFor={`edit-date-${slot.id}`}>Edit date</label>
                      <input className="form-control" id={`edit-date-${slot.id}`} type="date" value={editDate} onChange={(event) => setEditDate(event.target.value)} />
                    </div>
                    <div className="col-sm-4">
                      <label className="form-label" htmlFor={`edit-time-${slot.id}`}>Edit start time</label>
                      <input className="form-control" id={`edit-time-${slot.id}`} type="time" value={editTime} onChange={(event) => setEditTime(event.target.value)} />
                    </div>
                    <div className="col-sm-4">
                      <label className="form-label" htmlFor={`edit-duration-${slot.id}`}>Edit duration</label>
                      <select className="form-select" id={`edit-duration-${slot.id}`} value={editDuration} onChange={(event) => setEditDuration(Number(event.target.value))}>
                        {DURATIONS.map((minutes) => <option key={minutes} value={minutes}>{minutes} minutes</option>)}
                      </select>
                    </div>
                    <div className="col-12 d-flex gap-2">
                      <button type="submit" className="btn btn-primary btn-sm" disabled={busySlotId !== null}>{busySlotId === slot.id ? "Saving…" : "Save changes"}</button>
                      <button type="button" className="btn btn-outline-secondary btn-sm" disabled={busySlotId !== null} onClick={() => setEditingId(null)}>Cancel edit</button>
                    </div>
                  </form>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}

      <section className="card mt-5" aria-label="Summary">
        <div className="card-body">
          <h2 className="h5">Summary</h2>
          <p className="small text-body-secondary mb-2">
            {summaryRange.from || summaryRange.to ? `Dates from the Bookings filter: ${summaryRange.from ?? "start"} to ${summaryRange.to ?? "end"}` : "All dates. Use the Bookings filter below to choose a date range."}
          </p>
          {summaryError && <div className="alert alert-danger mb-0" role="alert">{summaryError}</div>}
          {!summary && !summaryError && <p className="text-body-secondary mb-0" role="status">Loading summary…</p>}
          {summary && <dl className="row mb-0">
            <dt className="col-6 col-sm-4">Slots</dt><dd className="col-6 col-sm-2">{summary.slots}</dd>
            <dt className="col-6 col-sm-4">Booked</dt><dd className="col-6 col-sm-2">{summary.booked}</dd>
            <dt className="col-6 col-sm-4">Cancelled</dt><dd className="col-6 col-sm-2">{summary.cancelled}</dd>
            <dt className="col-6 col-sm-4">Completed</dt><dd className="col-6 col-sm-2">{summary.completed}</dd>
            <dt className="col-6 col-sm-4">No-show</dt><dd className="col-6 col-sm-2">{summary.noShow}</dd>
            <dt className="col-6 col-sm-4">Utilisation</dt><dd className="col-6 col-sm-2">{summary.utilisation === null ? "No slots in this period" : `${(summary.utilisation * 100).toFixed(1)}%`}</dd>
          </dl>}
        </div>
      </section>

      <section className="mt-5" aria-labelledby="schedule-bookings-heading">
        <h2 className="h5" id="schedule-bookings-heading">Bookings</h2>
        <form className="card card-body mb-3" onSubmit={applyBookingFilters} noValidate aria-label="Filter schedule bookings">
          <div className="row g-2 align-items-end">
            <div className="col-sm-4">
              <label className="form-label" htmlFor="booking-status">Status</label>
              <select id="booking-status" className={`form-select ${bookingFilterFields.status ? "is-invalid" : ""}`} value={bookingStatus} onChange={(event) => setBookingStatus(event.target.value)}>
                <option value="">All</option>
                <option value="ACTIVE">Active</option>
                <option value="CANCELLED">Cancelled</option>
                <option value="COMPLETED">Completed</option>
                <option value="NO_SHOW">No-show</option>
              </select>
              {bookingFilterFields.status && <div className="invalid-feedback">{bookingFilterFields.status}</div>}
            </div>
            <div className="col-sm-3">
              <label className="form-label" htmlFor="booking-from">From</label>
              <input id="booking-from" type="date" className={`form-control ${bookingFilterFields.from ? "is-invalid" : ""}`} value={bookingFrom} onChange={(event) => setBookingFrom(event.target.value)} />
              {bookingFilterFields.from && <div className="invalid-feedback">{bookingFilterFields.from}</div>}
            </div>
            <div className="col-sm-3">
              <label className="form-label" htmlFor="booking-to">To</label>
              <input id="booking-to" type="date" className={`form-control ${bookingFilterFields.to ? "is-invalid" : ""}`} value={bookingTo} onChange={(event) => setBookingTo(event.target.value)} />
              {bookingFilterFields.to && <div className="invalid-feedback">{bookingFilterFields.to}</div>}
            </div>
            <div className="col-sm-2 d-flex gap-2">
              <button type="submit" className="btn btn-primary">Apply</button>
              <button type="button" className="btn btn-outline-secondary" onClick={clearBookingFilters}>Clear</button>
            </div>
          </div>
        </form>
        {bookingsError && <div className="alert alert-danger" role="alert">{bookingsError}</div>}
        {!bookings && !bookingsError && <p className="text-body-secondary" role="status">Loading bookings…</p>}
        {Object.keys(bookingFilterFields).length > 0 && <p role="status">Fix the highlighted filters to load bookings.</p>}
        {bookings?.length === 0 && Object.keys(bookingFilterFields).length === 0 && <p>No bookings match these filters.</p>}
        {bookings && bookings.length > 0 && <div className="list-group">
          {bookings.map((booking) => <article className="list-group-item" data-testid="schedule-booking" key={booking.id}>
            <div className="d-flex flex-wrap justify-content-between gap-2">
              <strong>{formatRange(booking.slot.startAt, booking.slot.endAt)}</strong>
              <span className={`badge ${booking.status === "ACTIVE" ? "text-bg-primary" : booking.status === "CANCELLED" ? "text-bg-secondary" : "text-bg-success"}`}>
                {booking.status === "NO_SHOW" ? "No-show" : booking.status === "ACTIVE" ? "Active" : booking.status === "CANCELLED" ? "Cancelled" : "Completed"}
              </span>
            </div>
            <div>{booking.customer.name} · {booking.topic}</div>
            {booking.cancelledBy === "STAFF" && booking.cancelReason && <div className="small text-body-secondary">Clinic cancellation reason: {booking.cancelReason}</div>}
            <button type="button" className="btn btn-link btn-sm px-0" aria-expanded={historyBookingId === booking.id}
              onClick={() => setHistoryBookingId(historyBookingId === booking.id ? null : booking.id)}>
              {historyBookingId === booking.id ? "Hide history" : "History"}
            </button>
            {historyBookingId === booking.id && scheduleId !== null && (
              <BookingHistory load={() => getScheduleBookingHistory(scheduleId, booking.id)} viewer="staff" refreshKey={`${scheduleId}:${booking.id}:${booking.status}`} />
            )}
          </article>)}
        </div>}
      </section>
    </div>
  );
}
