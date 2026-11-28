/**
 * Tests de la découverte du service Express.
 *
 * Le point sensible : le site doit relayer vers Express **sans configuration**
 * sur une machine locale, mais ne jamais supposer un hôte local sur une
 * plateforme serverless (Vercel), où `127.0.0.1` ne mène à rien. Et un service
 * absent doit coûter au plus une sonde mise en cache, jamais une attente à
 * chaque requête.
 */
import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  expressStatus,
  expressTarget,
  forwardExpress,
  isForwardablePath,
  probeExpress,
  resetExpressProbe,
} from './service';

const okFetch = (payload: unknown = { ok: true }) =>
  (async () =>
    new Response(JSON.stringify(payload), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })) as unknown as typeof fetch;

const failingFetch = (async () => {
  throw new Error('ECONNREFUSED');
}) as unknown as typeof fetch;

beforeEach(() => resetExpressProbe());

describe('cible du relais', () => {
  it('respecte EXPRESS_URL, barre finale comprise', () => {
    const target = expressTarget({ EXPRESS_URL: 'https://svc.example.net///' });
    assert.equal(target?.url, 'https://svc.example.net');
    assert.equal(target?.source, 'env');
    assert.equal(target?.explicit, true);
  });

  it('accepte NEXT_PUBLIC_EXPRESS_URL en second recours', () => {
    const target = expressTarget({ NEXT_PUBLIC_EXPRESS_URL: 'http://10.0.0.4:4001' });
    assert.equal(target?.url, 'http://10.0.0.4:4001');
  });

  it('refuse une URL relative', () => {
    assert.equal(expressTarget({ EXPRESS_URL: '/express' }), null);
  });

  it('trouve le service local sans configuration', () => {
    const target = expressTarget({});
    assert.equal(target?.url, 'http://127.0.0.1:4001');
    assert.equal(target?.source, 'local');
    assert.equal(target?.explicit, false);
  });

  it('suit EXPRESS_PORT quand le port a été changé', () => {
    assert.equal(expressTarget({ EXPRESS_PORT: '4101' })?.url, 'http://127.0.0.1:4101');
    assert.equal(expressTarget({ EXPRESS_PORT: 'abc' }), null);
  });

  it('ne suppose aucun hôte local sur une plateforme serverless', () => {
    assert.equal(expressTarget({ VERCEL: '1' }), null);
    assert.equal(expressTarget({ AWS_LAMBDA_FUNCTION_NAME: 'fn' }), null);
    // mais une URL explicite reste honorée
    assert.equal(expressTarget({ VERCEL: '1', EXPRESS_URL: 'https://svc.example.net' })?.url, 'https://svc.example.net');
  });
});

describe('sondage du service', () => {
  it('détecte un service qui répond', async () => {
    const probe = await probeExpress(expressTarget({}), { fetchImpl: okFetch(), fresh: true });
    assert.equal(probe.reachable, true);
  });

  it('ne relance pas la sonde pendant le cache', async () => {
    let calls = 0;
    const counting = (async () => {
      calls += 1;
      return new Response('{}', { status: 200 });
    }) as unknown as typeof fetch;
    const target = expressTarget({});
    await probeExpress(target, { fetchImpl: counting, fresh: true, now: 1_000 });
    await probeExpress(target, { fetchImpl: counting, now: 1_500 });
    assert.equal(calls, 1, 'une seule sonde en 500 ms');
    await probeExpress(target, { fetchImpl: counting, now: 1_000 + 6_000 });
    assert.equal(calls, 2, 'nouvelle sonde après le cache');
  });

  it('retient l’échec un moment puis réessaie', async () => {
    let calls = 0;
    const failing = (async () => {
      calls += 1;
      throw new Error('ECONNREFUSED');
    }) as unknown as typeof fetch;
    const target = expressTarget({});
    const first = await probeExpress(target, { fetchImpl: failing, fresh: true, now: 5_000 });
    assert.equal(first.reachable, false);
    await probeExpress(target, { fetchImpl: failing, now: 5_500 });
    assert.equal(calls, 1, 'un service éteint n’est pas re-sondé à chaque requête');
  });

  it('résume l’état pour l’interface', async () => {
    const up = await expressStatus({}, { fetchImpl: okFetch(), fresh: true });
    assert.equal(up.mode, 'express');
    assert.equal(up.configured, true);
    assert.equal(up.url, 'http://127.0.0.1:4001');

    resetExpressProbe();
    const down = await expressStatus({}, { fetchImpl: failingFetch, fresh: true });
    assert.equal(down.mode, 'inline');
    assert.equal(down.reachable, false);

    const none = await expressStatus({ VERCEL: '1' });
    assert.equal(none.configured, false);
    assert.equal(none.url, null);
  });
});

describe('relais', () => {
  it('renvoie la réponse du service', async () => {
    const previous = globalThis.fetch;
    globalThis.fetch = okFetch({ ok: true, service: 'express' }) as typeof fetch;
    try {
      const body = (await forwardExpress('/api/v1/health', { method: 'GET' }, {})) as { service: string };
      assert.equal(body.service, 'express');
    } finally {
      globalThis.fetch = previous;
    }
  });

  it('renvoie null quand le service est absent', async () => {
    const previous = globalThis.fetch;
    globalThis.fetch = failingFetch as typeof fetch;
    try {
      assert.equal(await forwardExpress('/api/v1/health', { method: 'GET' }, {}), null);
      assert.equal(await forwardExpress('/api/v1/health', { method: 'GET' }, { VERCEL: '1' }), null);
    } finally {
      globalThis.fetch = previous;
    }
  });

  it('n’expose que l’API du service derrière le proxy public', () => {
    assert.equal(isForwardablePath(['api', 'v1', 'health']), true);
    assert.equal(isForwardablePath(['api', 'v1', 'analyze']), true);
    assert.equal(isForwardablePath(['api', 'v1', '..', 'auth', 'login']), false);
    assert.equal(isForwardablePath(['api', 'auth', 'login']), false);
    assert.equal(isForwardablePath([]), false);
    assert.equal(isForwardablePath(['api', 'v1', 'x'.repeat(300)]), false);
  });
});
