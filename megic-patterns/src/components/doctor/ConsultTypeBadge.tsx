import React from 'react';
import { BuildingIcon, VideoIcon } from 'lucide-react';
import type { ConsultType } from '../../types/medilink';

export function ConsultTypeBadge({ type }: {type: ConsultType;}) {
  const online = type === 'online';
  const Icon = online ? VideoIcon : BuildingIcon;
  return (
    <span className="inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full border border-line bg-white px-2 text-xs font-medium text-ink-700">
      <Icon className="h-3 w-3 text-ink-500" aria-hidden />
      {online ? 'Online' : 'In-person'}
    </span>);

}