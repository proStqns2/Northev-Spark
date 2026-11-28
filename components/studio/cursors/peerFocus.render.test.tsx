/**
 * Test de rendu du calque « ce que fait l'autre » : cadre de sélection aux
 * couleurs du pair et aperçu du tracé en cours.
 */
import React from 'react';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';

import { PeerFocusLayer } from './PeerFocusLayer';
import type { LiveCursor } from '@/hooks/useCollaboration';
import type { CircuitDoc } from '@/lib/engine/types';

const toPx = (cell: { x: number; y: number }) => ({ x: cell.x * 20, y: cell.y * 20 });

const doc = {
  name: 'Atelier',
  notes: '',
  ground: '0,0',
  terminals: { a: '0,8', b: '8,0' },
  regime: 'dc',
  frequency: 50,
  components: [
    { id: 'R1', kind: 'resistor', a: '0,0', b: '4,0', value: 220 },
    { id: 'R2', kind: 'resistor', a: '4,0', b: '4,4', value: 470 },
  ],
} as unknown as CircuitDoc;

const bob: LiveCursor = {
  id: 'u_bob',
  name: 'Bob',
  color: '#a479ff',
  x: 3,
  y: 2,
  idle: false,
  fresh: true,
  selection: 'R1',
  draft: { ax: 4, ay: 4, bx: 8, by: 4 },
};

describe('calque « ce que fait l’autre »', () => {
  const html = renderToStaticMarkup(<PeerFocusLayer cursors={[bob]} doc={doc} toPx={toPx} />);

  it('encadre le dipôle sélectionné, aux couleurs du pair', () => {
    assert.match(html, /stroke="#a479ff"/);
    assert.match(html, /stroke-dasharray="6 4"/);
  });

  it('nomme l’auteur du cadre', () => {
    assert.match(html, />Bob</);
  });

  it('dessine le tracé en cours en pointillés', () => {
    assert.match(html, /stroke-dasharray="7 5"/);
    // deux extrémités cerclées : 4,4 → 8,4 en cellules = 80,80 → 160,80 en pixels
    assert.match(html, /cx="80"/);
    assert.match(html, /cx="160"/);
  });

  it('ignore un pair inactif', () => {
    const idle = renderToStaticMarkup(
      <PeerFocusLayer cursors={[{ ...bob, idle: true }]} doc={doc} toPx={toPx} />,
    );
    assert.equal(/Bob/.test(idle), false);
  });

  it('coupe chaque calque séparément', () => {
    const noSelection = renderToStaticMarkup(
      <PeerFocusLayer cursors={[bob]} doc={doc} toPx={toPx} showSelection={false} />,
    );
    assert.equal(/stroke-dasharray="6 4"/.test(noSelection), false);
    assert.match(noSelection, /stroke-dasharray="7 5"/);

    const noDraft = renderToStaticMarkup(
      <PeerFocusLayer cursors={[bob]} doc={doc} toPx={toPx} showDraft={false} />,
    );
    assert.equal(/stroke-dasharray="7 5"/.test(noDraft), false);
    assert.match(noDraft, /stroke-dasharray="6 4"/);
  });

  it('ne dessine rien pour un dipôle supprimé entre-temps', () => {
    const html2 = renderToStaticMarkup(
      <PeerFocusLayer cursors={[{ ...bob, selection: 'R9', draft: null }]} doc={doc} toPx={toPx} />,
    );
    assert.equal(/Bob/.test(html2), false);
  });
});
