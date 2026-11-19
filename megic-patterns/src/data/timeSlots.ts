import type { SlotGroup } from '../types/medilink';

export const slotGroups: SlotGroup[] = [
{
  label: 'Morning',
  slots: [
  { time: '08:30', state: 'booked' },
  { time: '09:00', state: 'available' },
  { time: '09:30', state: 'available' },
  { time: '10:00', state: 'booked' },
  { time: '10:30', state: 'available' },
  { time: '11:00', state: 'available' },
  { time: '11:30', state: 'available' },
  { time: '12:00', state: 'unavailable' }]

},
{
  label: 'Afternoon',
  slots: [
  { time: '13:30', state: 'available' },
  { time: '14:00', state: 'booked' },
  { time: '14:30', state: 'available' },
  { time: '15:00', state: 'available' },
  { time: '15:30', state: 'booked' },
  { time: '16:00', state: 'available' },
  { time: '16:30', state: 'unavailable' },
  { time: '17:00', state: 'unavailable' }]

}];