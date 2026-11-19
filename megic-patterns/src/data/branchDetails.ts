import type { BranchDetail } from '../types/medilink';

export const branchDetails: BranchDetail[] = [
{
  id: 'riverside',
  name: 'MediLink Riverside',
  shortName: 'Riverside',
  address: '14 Riverside Avenue, Suite 200, Colombo 03',
  phone: '+94 11 245 7800',
  email: 'riverside@medilink.health',
  hours: [
  { days: 'Mon – Fri', time: '07:00 – 21:00' },
  { days: 'Saturday', time: '08:00 – 18:00' },
  { days: 'Sunday', time: 'Closed' }],

  openNow: true,
  mapUrl: 'https://maps.google.com/?q=Colombo+03',
  lat: 6.901,
  lng: 79.853
},
{
  id: 'northgate',
  name: 'MediLink Northgate',
  shortName: 'Northgate',
  address: '88 Northgate Boulevard, Kandy',
  phone: '+94 81 222 4410',
  email: 'northgate@medilink.health',
  hours: [
  { days: 'Mon – Fri', time: '08:00 – 20:00' },
  { days: 'Saturday', time: '08:00 – 16:00' },
  { days: 'Sunday', time: 'Closed' }],

  openNow: true,
  mapUrl: 'https://maps.google.com/?q=Kandy',
  lat: 7.2906,
  lng: 80.6337
},
{
  id: 'harbour',
  name: 'MediLink Harbour Point',
  shortName: 'Harbour Point',
  address: '3 Quay Street, Level 2, Galle',
  phone: '+94 91 223 6650',
  email: 'harbour@medilink.health',
  hours: [
  { days: 'Mon – Fri', time: '08:00 – 18:00' },
  { days: 'Saturday', time: '09:00 – 13:00' },
  { days: 'Sunday', time: 'Closed' }],

  openNow: false,
  mapUrl: 'https://maps.google.com/?q=Galle',
  lat: 6.0329,
  lng: 80.2168
}];


export const branchSearchOptions = [
{ value: '', label: 'Any clinic' },
{ value: 'riverside', label: 'MediLink Riverside', description: 'Colombo 03' },
{ value: 'northgate', label: 'MediLink Northgate', description: 'Kandy' },
{ value: 'harbour', label: 'MediLink Harbour Point', description: 'Galle' }];