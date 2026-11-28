'use client';

import { memo } from 'react';
// import explicite : les tests de rendu (tsx) n'appliquent pas le JSX automatique
import React from 'react';
import type { LiveCursor } from '@/hooks/useCollaboration';
import { cellToPoint } from '@/lib/studio/geometry';
import type { CircuitDoc } from '@/lib/engine/types';

/**
 * « Ce que fait l'autre », dessiné sur le plan lui-même :
 *
 * - **sélection partagée** : un cadre aux couleurs du pair autour du dipôle qu'il
 *   a sélectionné, avec son nom — on voit immédiatement de quelle résistance il
 *   parle quand il dit « celle-là » ;
 * - **tracé en cours** : le fil qu'il est en train de tirer apparaît en pointillés
 *   de sa couleur, avant même qu'il ait relâché le bouton.
 *
 * Tout est projeté à l'écran par `toPx` (la même transformation que les
 * curseurs), donc zoom et déplacement du plan restent alignés. Calque inerte :
 * aucun événement souris n'y est capté.
 */

interface PeerFocusLayerProps {
  cursors: LiveCursor[];
  doc: CircuitDoc;
  toPx: (cell: { x: number; y: number }) => { x: number; y: number };
  /** masquer les cadres (réglage « fenêtre du pair » désactivé, par exemple) */
  showSelection?: boolean;
  showDraft?: boolean;
  followId?: string | null;
}

const COMPONENT_PADDING = 12;

export const PeerFocusLayer = memo(function PeerFocusLayer({
  cursors,
  doc,
  toPx,
  showSelection = true,
  showDraft = true,
  followId = null,
}: PeerFocusLayerProps) {
  const focused = cursors.filter((cursor) => !cursor.idle);
  if (!focused.length) return null;

  const byId = new Map(doc.components.map((component) => [component.id, component]));

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      <svg className="absolute inset-0 h-full w-full" aria-hidden>
        {focused.map((cursor) => {
          const isFollowed = followId === cursor.id;
          const opacity = followId && !isFollowed ? 0.28 : 1;

          // ---- dipôle que le pair a sélectionné
          const selected = showSelection && cursor.selection ? byId.get(cursor.selection) : undefined;
          let box: { x: number; y: number; w: number; h: number } | null = null;
          if (selected) {
            const from = cellToPoint(selected.a);
            const to = cellToPoint(selected.b);
            if (from && to) {
              const a = toPx(from);
              const b = toPx(to);
              const left = Math.min(a.x, b.x);
              const top = Math.min(a.y, b.y);
              const width = Math.max(Math.abs(b.x - a.x), 18);
              const height = Math.max(Math.abs(b.y - a.y), 18);
              box = {
                x: left - COMPONENT_PADDING,
                y: top - COMPONENT_PADDING,
                w: width + COMPONENT_PADDING * 2,
                h: height + COMPONENT_PADDING * 2,
              };
            }
          }

          // ---- geste en cours (fil tiré, dipôle en cours de pose)
          let draft: { a: { x: number; y: number }; b: { x: number; y: number } } | null = null;
          if (showDraft && cursor.draft) {
            const a = toPx({ x: cursor.draft.ax, y: cursor.draft.ay });
            const b = toPx({ x: cursor.draft.bx, y: cursor.draft.by });
            if (Number.isFinite(a.x) && Number.isFinite(b.x)) draft = { a, b };
          }

          if (!box && !draft) return null;

          return (
            <g key={cursor.id} opacity={opacity}>
              {box ? (
                <>
                  <rect
                    x={box.x}
                    y={box.y}
                    width={box.w}
                    height={box.h}
                    rx={8}
                    fill={`${cursor.color}12`}
                    stroke={cursor.color}
                    strokeWidth={1.4}
                    strokeDasharray="6 4"
                  />
                  <rect
                    x={box.x}
                    y={box.y - 13}
                    width={Math.max(38, cursor.name.length * 5.6 + 14)}
                    height={13}
                    rx={4}
                    fill={cursor.color}
                  />
                  <text
                    x={box.x + 5}
                    y={box.y - 3.4}
                    fontSize={8.6}
                    fontWeight={700}
                    fill="#04121a"
                  >
                    {cursor.name}
                  </text>
                </>
              ) : null}

              {draft ? (
                <>
                  <line
                    x1={draft.a.x}
                    y1={draft.a.y}
                    x2={draft.b.x}
                    y2={draft.b.y}
                    stroke={cursor.color}
                    strokeWidth={2}
                    strokeDasharray="7 5"
                    strokeLinecap="round"
                    opacity={0.9}
                  />
                  {[draft.a, draft.b].map((point, index) => (
                    <circle
                      key={index}
                      cx={point.x}
                      cy={point.y}
                      r={3}
                      fill="none"
                      stroke={cursor.color}
                      strokeWidth={1.6}
                    />
                  ))}
                </>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
});
