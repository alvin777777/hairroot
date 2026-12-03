import { FormEvent, useEffect, useState } from "react";
import { ApiError, Schedule, ScheduleSlot, SeriesResult, addMinutes, bangkokToIso, cancelStaffBooking, createSlot, createSlotSeries, dayKey, formatDay, formatTime, getMySchedules, getScheduleSlots, groupByDay, recordBookingOutcome, removeSlot, updateSlot } from "../api.js";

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

  function loadSlots(id: number) {
    setSlots(null);
    setSlotsError(null);
    return getScheduleSlots(id)
      .then((r) => setSlots(r.slots))
      .catch((err: Error) => setSlotsError(err.message));
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    if (scheduleId === null) return;
    setFields({});
    setError(null);
    setNotice(null);
    setSkipped([]);
    setSubmitting(true);
    try {
      const startAt = bangkokToIso(date, time);
      const endAt = addMinutes(startAt, duration);
      if (repeatWeekly) {
        const result = await createSlotSeries(scheduleId, startAt, endAt, weeks);
        setSkipped(result.skipped);
        setNotice(`Added ${result.created.length} of ${weeks} times.`);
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
      await loadSlots(scheduleId);
    } catch (err) {
      if (err instanceof ApiError && err.fields.reason) setCancelReasonError(err.fields.reason);
      else setRowErrors((current) => ({ ...current, [slot.id]: err instanceof Error ? err.message : "Unable to cancel this booking." }));
      if (err instanceof ApiError && err.code === "BOOKING_NOT_ACTIVE") await loadSlots(scheduleId);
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
      await loadSlots(scheduleId);
    } catch (err) {
      setRowErrors((current) => ({ ...current, [slot.id]: err instanceof Error ? err.message : "Unable to record this outcome." }));
      if (err instanceof ApiError && err.code === "BOOKING_NOT_ACTIVE") await loadSlots(scheduleId);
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
      {skipped.length > 0 && (
        <ul className="list-group mb-3" aria-label="Skipped weekly times">
          {skipped.map((item) => <li className="list-group-item" key={item.startAt}>
            {formatDay(item.startAt)}, {formatTime(item.startAt)}: {item.code === "SLOT_OVERLAP" ? "Overlaps another slot" : "Already in the past"}
          </li>)}
        </ul>
      )}
      <div className="mb-3">
        <label htmlFor="schedule" className="form-label">Service</label>
        <select id="schedule" className="form-select" value={scheduleId ?? ""} onChange={(e) => setScheduleId(Number(e.target.value))}>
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
                      <button type="submit" className="btn btn-danger btn-sm" disabled={busySlotId !== null}>Confirm cancellation</button>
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
                      <button type="submit" className="btn btn-primary btn-sm" disabled={busySlotId !== null}>Save changes</button>
                      <button type="button" className="btn btn-outline-secondary btn-sm" disabled={busySlotId !== null} onClick={() => setEditingId(null)}>Cancel edit</button>
                    </div>
                  </form>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
