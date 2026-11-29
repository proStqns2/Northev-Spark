/**
 * Contrat d'affichage des valeurs : notation ingénieur, jamais scientifique.
 *
 * Le cas qui a motivé ce test : R_th = 999,999998 Ω s'affichait « 1,00e+3 Ω »
 * sur les tuiles de la page d'accueil, au milieu de valeurs propres comme
 * « 500 Ω » ou « 1 kΩ ».
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { formatSI, formatPhasor } from './format';
import { cx } from './complex';

describe('formatSI', () => {
  it('reste en notation ingénieur sous une frontière de préfixe', () => {
    assert.equal(formatSI(999.999998, 'Ω'), '1 kΩ');
    assert.equal(formatSI(999.999, 'Ω'), '1 kΩ');
    assert.equal(formatSI(999999.5, 'Ω'), '1 MΩ');
    assert.equal(formatSI(0.99999, 'Ω'), '1 Ω');
  });

  it('formate les valeurs usuelles', () => {
    assert.equal(formatSI(4700, 'Ω'), '4,7 kΩ');
    assert.equal(formatSI(0.012, 'A'), '12 mA');
    assert.equal(formatSI(0, 'Ω'), '0 Ω');
    assert.equal(formatSI(-999.9999, 'Ω'), '-1 kΩ');
  });

  it('n’affiche jamais d’exposant', () => {
    for (const value of [1e-12, 1e-9, 1e-6, 999.9999, 1e3, 1e6, 1e9, 999999999]) {
      assert.ok(!/e[+-]/i.test(formatSI(value, 'Ω')), formatSI(value, 'Ω'));
    }
  });

  it('garde la forme polaire pour les grandeurs alternatives', () => {
    assert.match(formatPhasor(cx(6, 3)), /∠/);
    assert.equal(formatPhasor(cx(6, 0), 'V'), '6 V');
  });
});
