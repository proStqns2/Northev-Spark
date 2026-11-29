/**
 * Tests de la porte de l'assistant IA.
 *
 * La régression à ne jamais reproduire : une clé Gemini enregistrée dans le
 * compte (coffre chiffré) n'ouvrait pas la porte. Le statut ne regardait que
 * les variables d'environnement du serveur, donc l'assistant répondait
 * « désactivé sur ce serveur » alors que la clé était là, et le bouton
 * « Générer » restait grisé.
 *
 * On passe par le vrai dépôt et un dossier de données temporaire : ce qui est
 * vérifié ici est exactement ce que renvoie `GET /api/ai/status`.
 */
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const dataDir = mkdtempSync(path.join(tmpdir(), 'northev-gate-'));
process.env.DATA_DIR = dataDir;

/* aucun fournisseur côté serveur : seul le compte peut apporter une clé */
const ENV_KEYS = [
  'AI_ASSISTANT_ENABLED',
  'GEMINI_API_KEY',
  'GOOGLE_API_KEY',
  'OPENAI_API_KEY',
  'OPENROUTER_API_KEY',
] as const;
const saved = new Map<string, string | undefined>();
for (const key of ENV_KEYS) {
  saved.set(key, process.env[key]);
  delete process.env[key];
}

type Gate = typeof import('./gate');
type Repo = typeof import('@/lib/db/repo');

let gate: Gate;
let repo: Repo;

before(async () => {
  gate = await import('./gate');
  repo = await import('@/lib/db/repo');
});

after(async () => {
  for (const key of ENV_KEYS) {
    const value = saved.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  await rm(dataDir, { recursive: true, force: true });
});

async function makeAccount(email: string) {
  const created = await repo.createUser({ email, name: 'Test', password: 'motdepasse123' });
  assert.ok('user' in created, `compte non créé : ${'error' in created ? created.error : ''}`);
  return created.user;
}

describe('porte de l’assistant', () => {
  it('reste fermée sans clé, avec un message qui dit quoi faire', async () => {
    const user = await makeAccount('sans-cle@lab.fr');
    const status = await gate.aiStatusForId(user.id);
    assert.equal(status.configured, false);
    assert.equal(status.ready, false);
    assert.equal(status.keySource, 'aucune');
    assert.match(status.reason ?? '', /clé/i);
  });

  it('s’ouvre avec la seule clé du compte, une fois le consentement donné', async () => {
    const user = await makeAccount('cle-compte@lab.fr');
    await repo.setUserKey(user.id, 'gemini', { sealed: 'chiffré', fingerprint: 'AIza…abcd' });
    await repo.updateUser(user.id, { prefs: { ai: true } });

    const status = await gate.aiStatusForId(user.id);
    assert.equal(status.configured, true, 'la clé du compte doit compter comme une clé');
    assert.equal(status.enabled, true, 'aucun interrupteur serveur ne doit bloquer');
    assert.equal(status.keySource, 'compte');
    assert.equal(status.ready, true);
    assert.equal(status.providers.gemini, true);
    assert.equal((await gate.gateAi(user.id)).ok, true);
  });

  it('demande le consentement quand la clé existe mais que l’assistant est coupé', async () => {
    const user = await makeAccount('sans-accord@lab.fr');
    await repo.setUserKey(user.id, 'gemini', { sealed: 'chiffré', fingerprint: 'AIza…efgh' });

    const status = await gate.aiStatusForId(user.id);
    assert.equal(status.configured, true);
    assert.equal(status.consented, false);
    assert.equal(status.ready, false);
    assert.match(status.reason ?? '', /activ/i);
    assert.equal((await gate.gateAi(user.id)).ok, false);
  });

  it('reste coupée si l’administrateur a mis AI_ASSISTANT_ENABLED=off', async () => {
    const user = await makeAccount('coupe@lab.fr');
    await repo.setUserKey(user.id, 'gemini', { sealed: 'chiffré', fingerprint: 'AIza…ijkl' });
    await repo.updateUser(user.id, { prefs: { ai: true } });

    process.env.AI_ASSISTANT_ENABLED = 'off';
    try {
      const status = await gate.aiStatusForId(user.id);
      assert.equal(status.switchedOff, true);
      assert.equal(status.enabled, false);
      assert.equal(status.ready, false);
      assert.match(status.reason ?? '', /administrateur/i);
    } finally {
      delete process.env.AI_ASSISTANT_ENABLED;
    }
  });

  it('ne donne rien à un visiteur sans compte, en le disant', async () => {
    const status = await gate.aiStatusForId(null);
    assert.equal(status.signedIn, false);
    assert.equal(status.ready, false);
  });
});
