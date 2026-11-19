import React, { useState } from 'react';
import { roleMenus, roleOrder, roleProfiles } from '../../../data/navigation';
import type { Role } from '../../../types/medilink';
import { PatientPreview } from '../../shell/PatientPreview';
import { StaffPreview } from '../../shell/StaffPreview';
import { Tabs } from '../../ui/Tabs';
import { DocSection } from '../DocSection';

export function AppShellSection() {
  const [role, setRole] = useState<Role>('doctor');
  const profile = roleProfiles[role];

  return (
    <DocSection
      id="app-shell"
      title="App shell & roles"
      description="Top navbar with notification bell and user menu on every screen. Staff get a left sidebar that collapses to a drawer below 1280px; patients get a bottom tab bar on mobile.">
      
      <div className="space-y-4">
        <Tabs
          variant="segmented"
          ariaLabel="Preview role"
          tabs={roleOrder.map((r) => ({ id: r, label: roleProfiles[r].label }))}
          value={role}
          onChange={(id) => setRole(id as Role)} />
        
        <p className="max-w-3xl text-sm text-ink-600">
          <span className="font-semibold text-ink-900">
            {profile.label} · {roleMenus[role].length} menu items.
          </span>{' '}
          {profile.description}
        </p>
      </div>
      {role === 'patient' ? <PatientPreview /> : <StaffPreview role={role} />}
    </DocSection>);

}