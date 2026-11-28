/**
 * Test de rendu du panneau d'aperçu du hero.
 *
 * Aucun navigateur : rendu statique par react-dom/server. Objectif : garantir
 * que le schéma montre bien les deux blocs (montage et équivalent), que les
 * bornes A / B sont dessinées, que les valeurs du moteur sont affichées telles
 * quelles sont passées, et que le basculement Thévenin / Norton change le
 * symbole de la source sans perdre les valeurs.
 */
import React from 'react';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';

import { HeroEquivalent } from './HeroEquivalent';

const props = {
  vth: '6 V',
  rth: '500 Ω',
  inorton: '12 mA',
  check: '0,0 %',
  values: { e: '12 V', r1: '1 kΩ', r2: '1 kΩ' },
  href: '/studio?template=thevenin-serie',
};

const render = (initialModel: 'thevenin' | 'norton') =>
  renderToStaticMarkup(<HeroEquivalent {...props} initialModel={initialModel} />);

describe('panneau « montage ⇄ équivalent » du hero', () => {
  const thevenin = render('thevenin');

  it('montre le montage et son équivalent', () => {
    assert.match(thevenin, /MONTAGE/);
    assert.match(thevenin, /ÉQUIVALENT/);
    assert.match(thevenin, /diviseur R₁–R₂/);
  });

  it('dessine les bornes ouvertes A et B', () => {
    assert.match(thevenin, />A</);
    assert.match(thevenin, />B</);
    // une borne ouverte = deux cercles, un par bloc
    const circles = thevenin.match(/<circle[^>]*fill="none"|<circle[^>]*stroke=/g) ?? [];
    assert.ok(circles.length >= 2, 'bornes manquantes');
  });

  it('reprend les valeurs du moteur sans les reformater', () => {
    for (const value of ['6 V', '500 Ω', '12 mA', '1 kΩ', '12 V']) {
      assert.ok(thevenin.includes(value), `valeur absente : ${value}`);
    }
    assert.match(thevenin, /court-circuit/);
  });

  it('propose les deux modèles et annonce celui qui est ouvert', () => {
    assert.match(thevenin, /role="tablist"/);
    assert.match(thevenin, /aria-selected="true"[^>]*>Thévenin|Thévenin<\/button>/);
    assert.match(thevenin, /Norton/);
  });

  it('bascule sur Norton : source de courant et R parallèle', () => {
    const norton = render('norton');
    assert.match(norton, /I_N = 12 mA/);
    assert.match(norton, /R_N = 500 Ω/);
    // le modèle de Thévenin ne doit plus être dessiné
    assert.ok(!norton.includes('U_th = 6 V'), 'la source de tension reste affichée en Norton');
    assert.ok(!norton.includes('R_th = 500 Ω'), 'la résistance série reste affichée en Norton');
    // les valeurs restent dans la barre de mesures
    assert.ok(norton.includes('500 Ω') && norton.includes('12 mA'));
  });

  it('donne un accès direct au studio sur ce montage', () => {
    assert.ok(thevenin.includes('href="/studio?template=thevenin-serie"'));
  });
});
