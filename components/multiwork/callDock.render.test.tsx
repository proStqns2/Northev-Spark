/**
 * Test de rendu des « deux petits écrans » de la visio d'atelier.
 */
import React from 'react';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';

import { CallDock } from './CallDock';
import type { CallApi, CallPeer } from '@/hooks/useMediaCall';

function makeCall(patch: Partial<CallApi> = {}): CallApi {
  return {
    joined: false,
    busy: false,
    error: null,
    micOn: true,
    camOn: true,
    localSpeaking: false,
    localStream: null,
    peers: [],
    peerCount: 0,
    join: async () => undefined,
    leave: async () => undefined,
    toggleMic: () => undefined,
    toggleCam: () => undefined,
    retry: async () => undefined,
    dismissError: () => undefined,
    ...patch,
  };
}

const peer: CallPeer = {
  id: 'u_bob',
  name: 'Bob',
  color: '#a479ff',
  stream: null,
  state: 'connected',
  mic: true,
  cam: false,
  speaking: true,
};

describe('les deux petits écrans de la visio', () => {
  it('reste discret quand personne n’est en visio', () => {
    assert.equal(renderToStaticMarkup(<CallDock call={makeCall()} />), '');
  });

  it('appelle à rejoindre quand le binôme attend', () => {
    const html = renderToStaticMarkup(<CallDock call={makeCall()} peerWaiting />);
    assert.match(html, /votre binôme est en visio — rejoindre/);
  });

  it('affiche deux écrans et le micro une fois en visio', () => {
    const html = renderToStaticMarkup(<CallDock call={makeCall({ joined: true })} />);
    assert.match(html, /data-testid="call-dock"/);
    assert.match(html, /Vous/);
    assert.match(html, /en attente du binôme/);
    assert.match(html, /Couper le micro/);
    assert.match(html, /Couper la caméra/);
    assert.match(html, /Quitter la visio/);
    assert.match(html, /Agrandir les écrans/);
  });

  it('affiche le binôme dans le second écran', () => {
    const html = renderToStaticMarkup(
      <CallDock
        call={makeCall({ joined: true, peers: [peer], peerCount: 1, localSpeaking: true })}
      />,
    );
    assert.match(html, />Bob</);
    assert.match(html, /parole/);
    assert.match(html, /pair-à-pair/);
    assert.match(html, /· parle/);
  });

  it('signale un micro coupé et une erreur', () => {
    const html = renderToStaticMarkup(
      <CallDock
        call={makeCall({
          joined: true,
          micOn: false,
          camOn: false,
          error: 'Accès refusé : autorisez la caméra.',
        })}
      />,
    );
    assert.match(html, /Rouvrir le micro/);
    assert.match(html, /Rouvrir la caméra/);
    assert.match(html, /Accès refusé/);
  });
});
