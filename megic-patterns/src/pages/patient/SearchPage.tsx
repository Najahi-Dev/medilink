import React, { useState } from 'react';
import { SearchIcon, SearchXIcon, SlidersHorizontalIcon } from 'lucide-react';
import { DoctorResultCard } from '../../components/patient/DoctorResultCard';
import { PageContainer } from '../../components/patient/PageContainer';
import { SearchFilters } from '../../components/patient/SearchFilters';
import { ServiceResultCard } from '../../components/patient/ServiceResultCard';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Tabs } from '../../components/ui/Tabs';
import { useDoctorSearch } from '../../hooks/useDoctorSearch';

export function SearchPage() {
  const s = useDoctorSearch();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const isDoctors = s.tab === 'doctors';
  const results = isDoctors ? s.doctors.length : s.services.length;

  const filterProps = { ...s, showDoctorFilters: isDoctors };

  return (
    <PageContainer>
      <h1 className="text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl">Find care</h1>
      <div className="mt-4 flex gap-2">
        <div className="flex-1">
          <Input aria-label="Search doctors or services" placeholder="Search a doctor, specialty or service" leftIcon={<SearchIcon />} value={s.query} onChange={(e) => s.setQuery(e.target.value)} className="h-12 text-base" />
        </div>
        <Button variant="outline" className="relative h-12 md:hidden" onClick={() => setFiltersOpen(true)} aria-label={`Filters${s.activeFilters ? `, ${s.activeFilters} active` : ''}`}>
          <SlidersHorizontalIcon />
          {s.activeFilters > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-[20px] place-items-center rounded-full bg-primary-600 px-1 text-[11px] font-semibold text-white">{s.activeFilters}</span>}
        </Button>
      </div>

      <Tabs
        className="mt-5"
        ariaLabel="Search results type"
        value={s.tab}
        onChange={s.setTab}
        tabs={[
        { id: 'doctors', label: 'Doctors', count: s.doctors.length },
        { id: 'services', label: 'Services', count: s.services.length }]
        } />
      

      <div className="mt-5 hidden rounded-card border border-line bg-white p-4 shadow-card md:block">
        <SearchFilters {...filterProps} layout="row" />
        {s.activeFilters > 0 &&
        <button type="button" onClick={s.clearFilters} className="mt-3 text-sm font-semibold text-primary-700 hover:underline">
            Clear {s.activeFilters} filter{s.activeFilters > 1 ? 's' : ''}
          </button>
        }
      </div>

      <p className="mt-5 text-sm text-ink-600" aria-live="polite">
        {results} {isDoctors ? `doctor${results === 1 ? '' : 's'}` : `service${results === 1 ? '' : 's'}`} found
      </p>

      {results === 0 ?
      <div className="mt-3 rounded-card border border-line bg-white shadow-card">
          <EmptyState
          icon={SearchXIcon}
          title={isDoctors ? 'No doctors match these filters' : 'No services match your search'}
          description="Try a broader search, a different clinic, or a later date."
          action={
          <Button
            variant="outline"
            onClick={() => {
              s.clearFilters();
              s.setQuery('');
            }}>
            
                Clear search and filters
              </Button>
          } />
        
        </div> :
      isDoctors ?
      <ul className="mt-3 grid gap-4 xl:grid-cols-2">
          {s.doctors.map((d) =>
        <li key={d.id}>
              <DoctorResultCard doctor={d} />
            </li>
        )}
        </ul> :

      <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {s.services.map((service) =>
        <li key={service.id}>
              <ServiceResultCard
            service={service}
            onFindDoctors={() => {
              s.setSpecialization(service.specialization);
              s.setTab('doctors');
            }} />
          
            </li>
        )}
        </ul>
      }

      <Modal
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        footer={
        <>
            <Button variant="outline" onClick={s.clearFilters}>
              Clear all
            </Button>
            <Button onClick={() => setFiltersOpen(false)}>Show {results} results</Button>
          </>
        }>
        
        <SearchFilters {...filterProps} layout="stack" />
      </Modal>
    </PageContainer>);

}