'use client';

import { useEffect, useRef, useState } from 'react';
// import explicite : les tests de rendu (tsx) n'appliquent pas le JSX automatique
import React from 'react';
import {
  Maximize2,
  Minimize2,
  Mic,
  MicOff,
  PhoneOff,
  Video,
  VideoOff,
} from 'lucide-react';
import { LocalTile, RemoteTile } from './CallPanel';
import type { CallApi } from '@/hooks/useMediaCall';

/**
 * Les **deux petits écrans** de l'atelier, posés sur le plan.
 *
 * Deux vignettes côte à côte (vous + votre binôme) et le micro à portée de
 * clic, sans quitter le montage : c'est la forme la plus utile de la visio
 * pendant qu'on travaille. La mosaïque complète reste dans la colonne de
 * l'atelier ; ici, tout tient dans un coin et s'agrandit d'un clic.
 *
 * Quand personne n'est encore en visio mais que le binôme l'a ouverte, la
 * pastille se met à vibrer : « il vous attend ».
 */
export function CallDock({
  call,
  peerWaiting = false,
}: {
  call: CallApi;
  /** un pair est déjà en visio alors que vous ne l'êtes pas */
  peerWaiting?: boolean;
}) {
  const [large, setLarge] = useState(false);
  /** on ne réouvre pas d'office après un repli volontaire */
  const dismissed = useRef(false);

  // dès qu'un pair se connecte, les deux écrans prennent leur place
  useEffect(() => {
    if (call.peerCount > 0) dismissed.current = false;
  }, [call.peerCount]);

  const tileWidth = large ? 208 : 108;

  if (!call.joined) {
    if (!peerWaiting) return null;
    return (
      <button
        type="button"
        onClick={() => void call.join()}
        disabled={call.busy}
        className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-spark-cyan/60 bg-ink-950/90 px-2.5 py-1.5 text-[10.5px] font-semibold text-spark-cyan shadow-panel backdrop-blur transition hover:border-spark-cyan"
        title="Rejoindre la visio déjà ouverte par votre binôme"
      >
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-spark-cyan/70" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-spark-cyan" />
        </span>
        votre binôme est en visio — rejoindre
      </button>
    );
  }

  return (
    <div
      className="pointer-events-auto rounded-xl border border-line/70 bg-ink-950/92 p-1.5 shadow-panel backdrop-blur"
      data-testid="call-dock"
    >
      <div className="flex items-stretch gap-1.5">
        <div style={{ width: tileWidth }} className="shrink-0 transition-all duration-200">
          <LocalTile call={call} compact />
        </div>
        <div style={{ width: tileWidth }} className="shrink-0 transition-all duration-200">
          {call.peers[0] ? (
            <RemoteTile peer={call.peers[0]} compact />
          ) : (
            <div className="flex aspect-video items-center justify-center rounded-xl border border-dashed border-line/70 bg-ink-900/60 px-1.5 text-center text-[9px] leading-tight text-fg-mute">
              en attente du binôme
            </div>
          )}
        </div>
      </div>

      <div className="mt-1.5 flex items-center justify-between gap-1">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={call.toggleMic}
            className={`flex h-6 w-6 items-center justify-center rounded-full border transition ${
              call.micOn
                ? 'border-line/80 bg-ink-900 text-fg-soft hover:border-spark-cyan/60'
                : 'border-spark-coral/60 bg-spark-coral/15 text-spark-coral'
            }`}
            title={call.micOn ? 'Couper le micro' : 'Rouvrir le micro'}
            aria-label={call.micOn ? 'Couper le micro' : 'Rouvrir le micro'}
          >
            {call.micOn ? <Mic size={11} /> : <MicOff size={11} />}
          </button>
          <button
            type="button"
            onClick={call.toggleCam}
            className={`flex h-6 w-6 items-center justify-center rounded-full border transition ${
              call.camOn
                ? 'border-line/80 bg-ink-900 text-fg-soft hover:border-spark-cyan/60'
                : 'border-spark-coral/60 bg-spark-coral/15 text-spark-coral'
            }`}
            title={call.camOn ? 'Couper la caméra' : 'Rouvrir la caméra'}
            aria-label={call.camOn ? 'Couper la caméra' : 'Rouvrir la caméra'}
          >
            {call.camOn ? <Video size={11} /> : <VideoOff size={11} />}
          </button>
          <button
            type="button"
            onClick={() => setLarge((value) => !value)}
            className="flex h-6 w-6 items-center justify-center rounded-full border border-line/80 bg-ink-900 text-fg-soft transition hover:border-spark-cyan/60"
            title={large ? 'Réduire les écrans' : 'Agrandir les écrans'}
            aria-label={large ? 'Réduire les écrans' : 'Agrandir les écrans'}
          >
            {large ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
          </button>
          <button
            type="button"
            onClick={() => void call.leave()}
            className="flex h-6 w-6 items-center justify-center rounded-full border border-spark-coral/50 bg-spark-coral/10 text-spark-coral transition hover:bg-spark-coral/20"
            title="Quitter la visio"
            aria-label="Quitter la visio"
          >
            <PhoneOff size={11} />
          </button>
        </div>
        <span className="pr-0.5 text-[9px] text-fg-mute">
          {call.peers.length ? 'pair-à-pair' : 'seul'}
          {call.localSpeaking ? ' · parle' : ''}
        </span>
      </div>

      {call.error ? (
        <p className="mt-1 max-w-[220px] text-[9px] leading-tight text-spark-coral">{call.error}</p>
      ) : null}
    </div>
  );
}
