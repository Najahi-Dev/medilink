import { getDate, getDay, isBefore, startOfDay } from 'date-fns';
import { TODAY } from '../data/clinic';
import { slotGroups } from '../data/timeSlots';
import type { SlotGroup, TimeSlot } from '../types/medilink';

const FULLY_BOOKED_DAYS = [12, 20, 26];

export function isDateUnavailable(date: Date) {
  return (
    getDay(date) === 0 ||
    isBefore(startOfDay(date), startOfDay(TODAY)) ||
    FULLY_BOOKED_DAYS.includes(getDate(date)));

}

export function getSlotsForDate(date: Date): SlotGroup[] {
  const seed = getDate(date);
  return slotGroups.map((group) => ({
    ...group,
    slots: group.slots.map((slot, i): TimeSlot => {
      if (slot.state === 'unavailable') return slot;
      const flip = (i + seed) % 5 === 0;
      if (!flip) return slot;
      return { ...slot, state: slot.state === 'booked' ? 'available' : 'booked' };
    })
  }));
}