'use client';

import type { ComponentType } from 'react';
import { cn } from '@/lib/utils';

/**
 * Barre d'onglets commune aux panneaux du studio.
 *
 * Avant : trois barres copiées (palette, inspecteur, résultats), avec des
 * tailles et des libellés qui ne se répondaient pas. Une seule implémentation
 * désormais, un seul style, et un point d'état facultatif pour signaler un
 * panneau qui demande une action (l'assistant sans clé, par exemple).
 */
export function PanelTabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  compact = false,
}: {
  tabs: ReadonlyArray<{
    id: T;
    label: string;
    icon?: ComponentType<{ size?: number; className?: string }>;
    badge?: 'ok' | 'off';
    title?: string;
  }>;
  value: T;
  onChange: (id: T) => void;
  label: string;
  compact?: boolean;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex shrink-0 gap-1 border-b border-line/50 p-1.5">
      {tabs.map(({ id, label: tabLabel, icon: Icon, badge, title }) => {
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            title={title}
            onClick={() => onChange(id)}
            className={cn(
              'flex flex-1 items-center justify-center gap-1 rounded-md px-1 py-1 font-medium transition',
              compact ? 'text-[10px]' : 'text-[10.5px]',
              active
                ? compact
                  ? 'bg-spark-cyan/12 text-spark-cyan'
                  : 'bg-ink-800 text-fg'
                : 'text-fg-mute hover:text-fg-soft',
            )}
          >
            {Icon ? <Icon size={11} className="shrink-0" /> : null}
            <span className="truncate">{tabLabel}</span>
            {badge ? (
              <span
                className={cn('h-1 w-1 shrink-0 rounded-full', badge === 'ok' ? 'bg-spark-green' : 'bg-spark-amber/70')}
                aria-hidden
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
