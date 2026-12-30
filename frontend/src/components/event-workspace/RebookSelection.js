import { useState } from 'react';
import { toEventFields } from '../../services/eventWorkspaceApi';
import { dateLabel, scheduleIso } from './shared';

// A cancelled booking can be booked again once, until its replacement is removed.
export function canRebook(item, items) {
  return item.status === 'SUBMITTED' && item.booking?.status === 'CANCELLED' &&
    !items.some(other => other.rebookedFromSelectionId === item.id && ['SELECTED', 'SUBMITTED'].includes(other.status));
}

export default function RebookSelection({ item, eventStartDate, disabled, onRebook }) {
  const isVenue = Boolean(item.venueId || item.venuePackageId);
  const [schedule, setSchedule] = useState(() => toEventFields({ startDate: item.scheduledAt || eventStartDate }).startDate);
  const scheduledAt = isVenue ? scheduleIso(eventStartDate) : scheduleIso(schedule);
  return <div>
    {isVenue ? <p>{scheduledAt ? 'New booking time: ' + dateLabel(scheduledAt) : 'Set the event start date first.'}</p> :
      <label>New service date and time<input type="datetime-local" value={schedule} onChange={e => setSchedule(e.target.value)} /></label>}
    <button type="button" disabled={disabled || !scheduledAt} onClick={() => onRebook(scheduledAt)}>Book again</button>
  </div>;
}
