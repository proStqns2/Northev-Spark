/**
 * Test de rendu du panneau Assistant.
 *
 * Aucun navigateur : rendu statique par react-dom/server. Ce qui est vérifié
 * ici, c'est l'issue de secours — le panneau doit toujours dire *ce qui
 * bloque* et *ce qui débloque* :
 *
 *  - sans clé : proposer d'en coller une (le cas du rapport de bug) ;
 *  - avec une clé mais sans consentement : proposer d'activer ;
 *  - prêt : autoriser la génération ;
 *  - visiteur sans compte : renvoyer vers la connexion.
 *
 * L'ancien panneau affichait « désactivé sur ce serveur » sans aucune action,
 * même avec une clé enregistrée dans le compte.
 */
import React from 'react';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';

import { GeminiHelp, type AssistantStatus } from './GeminiHelp';
import type { CircuitDoc } from '@/lib/engine/types';

const doc: CircuitDoc = {
  name: 'diviseur',
  regime: 'dc',
  frequency: 50,
  ground: 'gnd',
  terminals: { a: 'n1', b: 'gnd' },
  components: [
    { id: 'E', kind: 'vsource', a: 'n1', b: 'gnd', value: 12 },
    { id: 'R1', kind: 'resistor', a: 'n1', b: 'n2', value: 1000 },
    { id: 'R2', kind: 'resistor', a: 'n2', b: 'gnd', value: 1000 },
  ],
};

const base: AssistantStatus = {
  enabled: true,
  configured: false,
  consented: false,
  signedIn: true,
  ready: false,
  providers: { openai: false, gemini: false, openrouter: false },
  keySource: 'aucune',
  switchedOff: false,
  model: 'gemini-2.5-flash',
};

function render(status: AssistantStatus | null) {
  return renderToStaticMarkup(
    <GeminiHelp
      doc={doc}
      status={status}
      variant="panel"
      onRefresh={() => undefined}
      onApply={() => undefined}
      onClose={() => undefined}
    />,
  );
}

describe('panneau assistant', () => {
  it('sans clé : explique et propose de coller la sienne', () => {
    const html = render(base);
    assert.match(html, /Ajoutez votre clé/);
    assert.match(html, /Coller ma clé Gemini/);
    assert.match(html, /compte\?onglet=cles/);
    /* la génération reste fermée tant qu'il n'y a pas de clé */
    assert.match(html, /Générer avec Gemini/);
    assert.match(html, /disabled/);
  });

  it('clé du compte mais consentement absent : propose d’activer', () => {
    const html = render({
      ...base,
      configured: true,
      keySource: 'compte',
      providers: { openai: false, gemini: true, openrouter: false },
      reason: 'Activez l’assistant.',
    });
    assert.match(html, /Un clic pour activer/);
    assert.match(html, /Activer l’assistant/);
    assert.match(html, /clé de mon compte/);
  });

  it('prêt : autorise la génération et annonce la source de la clé', () => {
    const html = render({
      ...base,
      configured: true,
      consented: true,
      ready: true,
      keySource: 'compte',
      providers: { openai: false, gemini: true, openrouter: false },
    });
    assert.match(html, /Prêt/);
    assert.match(html, /Générer avec Gemini/);
    assert.match(html, /gemini-2\.5-flash/);
    assert.doesNotMatch(html, /Un clic pour activer/);
  });

  it('coupé par l’administrateur : le dit sans promettre de miracle', () => {
    const html = render({ ...base, enabled: false, switchedOff: true, reason: 'coupé' });
    assert.match(html, /coupé par l’administrateur/i);
    assert.match(html, /Rééquilibrer/);
  });

  it('visiteur sans compte : renvoie vers la connexion', () => {
    const html = render({ ...base, signedIn: false });
    assert.match(html, /Connectez-vous pour activer/);
    assert.match(html, /compte\?mode=connexion/);
  });
});
