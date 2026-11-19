import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ClinicBranches } from '../components/home/ClinicBranches';
import { FeaturedDoctors } from '../components/home/FeaturedDoctors';
import { HeroSection } from '../components/home/HeroSection';
import { HowItWorks } from '../components/home/HowItWorks';
import { PublicFooter } from '../components/home/PublicFooter';
import { PublicNavbar } from '../components/home/PublicNavbar';
import { ServicesSection } from '../components/home/ServicesSection';

const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

export function PublicHome() {
  const [doctorFilter, setDoctorFilter] = useState<string | null>(null);
  const location = useLocation();

  useEffect(() => {
    const target = (location.state as {scrollTo?: string;} | null)?.scrollTo;
    if (target && target !== 'top') window.setTimeout(() => scrollToId(target), 50);
  }, [location.state]);

  return (
    <div id="top" className="min-h-screen w-full bg-white">
      <PublicNavbar />
      <main>
        <HeroSection />
        <ServicesSection
          onViewDoctors={(spec) => {
            setDoctorFilter(spec);
            scrollToId('doctors');
          }} />
        
        <HowItWorks />
        <FeaturedDoctors filter={doctorFilter} onClearFilter={() => setDoctorFilter(null)} onShowClinics={() => scrollToId('clinics')} />
        <ClinicBranches />
      </main>
      <PublicFooter />
    </div>);

}