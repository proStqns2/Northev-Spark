/**
 * Vérifie que le service Express est réellement branché au site.
 *
 * Le point qui cassait : le service pouvait tourner alors que le site ne le
 * relayait jamais (variable EXPRESS_URL oubliée) — et l'interface affichait
 * « Express injoignable ». Ce script contrôle la chaîne complète, telle que le
 * navigateur la voit :
 *
 *   /api/express/status          → le serveur voit-il le service ?
 *   /api/express/api/v1/health   → le relais répond-il par le site ?
 *   /api/agents                  → l'API du site annonce-t-elle Express ?
 *   /api/values/defaults         → la barre R·C·L est-elle servie ?
 *
 * Usage : node scripts/express-check.mjs   (BASE_URL, EXPRESS_PORT)
 */
const base = process.env.BASE_URL ?? 'http://127.0.0.1:3000';
const expectExpress = process.env.EXPECT_EXPRESS !== '0';

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
}

async function json(path, init) {
  const response = await fetch(base + path, { cache: 'no-store', ...init });
  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  return { status: response.status, body };
}

const status = await json('/api/express/status?fresh=1');
check('état du service exposé', status.status === 200, `HTTP ${status.status}`);
check(
  'le serveur sait où est le service (sans configuration)',
  status.body?.source === 'local' || status.body?.source === 'env',
  `${status.body?.url ?? '—'} (${status.body?.source ?? 'aucune'})`,
);
if (expectExpress) {
  check('service joignable', status.body?.mode === 'express', status.body?.label ?? '');
}

const relay = await json('/api/express/api/v1/health');
if (expectExpress) {
  check(
    'le relais répond par le site',
    relay.status === 200 && relay.body?.ok === true,
    `HTTP ${relay.status} · ${relay.body?.service ?? relay.body?.error ?? '—'}`,
  );
} else {
  check('le relais signale proprement l’absence', relay.status === 503, `HTTP ${relay.status}`);
}

const agents = await json('/api/agents');
check('l’API agents annonce le service', typeof agents.body?.express?.configured === 'boolean', JSON.stringify(agents.body?.express ?? null));
if (expectExpress) {
  check('agents : Express joignable', agents.body?.express?.reachable === true, agents.body?.servedBy ?? '');
}

const values = await json('/api/values/defaults');
check('barre R·C·L servie', values.status === 200 && Number.isFinite(values.body?.defaults?.r), `HTTP ${values.status}`);

const blocked = await fetch(`${base}/api/express/api/auth/login`, { cache: 'no-store' });
check('proxy borné à l’API du service', blocked.status === 404, `HTTP ${blocked.status}`);

const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} vérifications passées`);
if (failed.length) process.exit(1);
