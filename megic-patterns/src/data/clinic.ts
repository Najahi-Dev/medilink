export const TODAY = new Date(2026, 10, 9);
export const NOW = new Date(2026, 10, 9, 9, 41);

export const branches = [
{ value: 'riverside', label: 'MediLink Riverside', description: '14 Riverside Ave, Suite 200' },
{ value: 'northgate', label: 'MediLink Northgate', description: '88 Northgate Blvd' },
{ value: 'harbour', label: 'MediLink Harbour Point', description: '3 Quay Street, Level 2' }];


export const branchFilterOptions = [
{ value: 'all', label: 'All branches' },
{ value: 'Riverside', label: 'Riverside' },
{ value: 'Northgate', label: 'Northgate' },
{ value: 'Harbour Point', label: 'Harbour Point' }];


export const doctors = [
{ value: 'd1', label: 'Dr. Amelia Hart', description: 'Cardiology · Riverside', initials: 'AH', specialty: 'Cardiology', branch: 'MediLink Riverside', duration: '45 min' },
{ value: 'd2', label: 'Dr. Rahul Menon', description: 'General Practice · Northgate', initials: 'RM', specialty: 'General Practice', branch: 'MediLink Northgate', duration: '20 min' },
{ value: 'd3', label: 'Dr. Sofia Alvarez', description: 'Dermatology · Riverside', initials: 'SA', specialty: 'Dermatology', branch: 'MediLink Riverside', duration: '30 min' },
{ value: 'd4', label: 'Dr. Kenji Watanabe', description: 'Pediatrics · Harbour Point', initials: 'KW', specialty: 'Pediatrics', branch: 'MediLink Harbour Point', duration: '30 min' },
{ value: 'd5', label: 'Dr. Grace Okafor', description: 'Orthopedics · Northgate', initials: 'GO', specialty: 'Orthopedics', branch: 'MediLink Northgate', duration: '40 min' }];


export const services = [
{ value: 's1', label: 'General consultation', description: '20 min · $65' },
{ value: 's2', label: 'Cardiac check-up', description: '45 min · $180' },
{ value: 's3', label: 'Skin screening', description: '30 min · $120' },
{ value: 's4', label: 'Child wellness visit', description: '30 min · $90' },
{ value: 's5', label: 'Physiotherapy session', description: '50 min · $110' },
{ value: 's6', label: 'Blood test panel', description: '15 min · $45' }];


export const timeOptions = [
{ value: '09:00', label: '09:00' },
{ value: '09:30', label: '09:30' },
{ value: '10:30', label: '10:30' },
{ value: '14:30', label: '14:30' },
{ value: '15:00', label: '15:00' }];