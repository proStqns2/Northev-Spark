import type { ApiRoute } from '../http';

import { z } from 'zod';
import { findUserById, userKeyInfo, userSealedKey } from '@/lib/db/repo';
import { aiSchema, circuitDocSchema } from '@/lib/validation';
import type { CircuitDoc } from '@/lib/engine/types';
import { runAgent, type PersonalKeys } from '@/lib/ai/providers';
import { openSecret } from '@/lib/auth/vault';
import { AGENTS } from '@/lib/ai/agents';
import { generateEquivalentSchema } from '@/lib/ai/gemini';
import { rebalanceDoc } from '@/lib/engine/rebalance';
import { bodyOf, currentUser, fail } from '../helpers';
import { aiStatusForId, gateAi, gateMessage, personalFlagsOf, providersFor } from '@/lib/ai/gate';
import { BUILD_EXAMPLES, buildFromPrompt, templateCatalogue } from '@/lib/ai/build';
import { updateUser } from '@/lib/db/repo';

/**
 * Déchiffre les clés du coffre de l'utilisateur.
 * Une clé illisible (SECRET_KEY changé) est ignorée sans casser l'appel :
 * on retombe alors sur les clés serveur puis sur le moteur local.
 */
async function personalKeysOf(userId: string): Promise<PersonalKeys> {
  const [gemini, openai] = await Promise.all([
    userSealedKey(userId, 'gemini'),
    userSealedKey(userId, 'openai'),
  ]);
  const keys: PersonalKeys = {};
  const g = openSecret(gemini);
  if (g) keys.gemini = g;
  const o = openSecret(openai);
  if (o) {
    keys.openai = o;
    // une clé `sk-or-v1-…` déposée dans le champ OpenAI est une clé OpenRouter
    if (o.startsWith('sk-or-')) {
      keys.openrouter = o;
      delete keys.openai;
    }
  }
  return keys;
}

const balanceSchema = z.object({ doc: circuitDocSchema });
const schemaBodySchema = z.object({
  doc: circuitDocSchema,
  question: z.string().max(600).optional(),
  shape: z.enum(['thevenin', 'norton', 'auto']).optional(),
});

export const aiRoutes: ApiRoute[] = [
  [
    'GET',
    '/api/ai/status',
    async (request, reply) => {
      const user = await currentUser(request);
      reply.header('Cache-Control', 'no-store');
      return reply.send({ assistant: await aiStatusForId(user?.id ?? null) });
    },
  ],

  [
    'POST',
    '/api/ai/consent',
    async (request, reply) => {
      const user = await currentUser(request);
      if (!user) return fail(reply, 401, 'Connectez-vous pour régler l’assistant.');
      const body = bodyOf<{ enabled?: unknown }>(request);
      if (typeof body.enabled !== 'boolean') return fail(reply, 422, 'Champ « enabled » attendu (booléen).');
      await updateUser(user.id, { prefs: { ai: body.enabled } });
      reply.header('Cache-Control', 'no-store');
      return reply.send({ assistant: await aiStatusForId(user.id) });
    },
  ],

['GET', '/api/ai', async (request, reply) => {
    const user = await currentUser(request);
    const account = user ? await findUserById(user.id) : null;
    return reply.send({
      agents: AGENTS,
      providers: providersFor(personalFlagsOf(account)),
    });
  }],

  ['POST', '/api/ai', async (request, reply) => {
    const user = await currentUser(request);
    if (!user) {
      return fail(reply, 401, 'Le hub d’agents IA est réservé aux comptes connectés.');
    }
    const gate = await gateAi(user.id);
    if (!gate.ok) {
      return fail(reply, 403, gateMessage(gate.status), { code: 'AI_OFF', assistant: gate.status, href: '/assistant' });
    }
    const parsed = aiSchema.safeParse(bodyOf(request));
    if (!parsed.success) {
      return fail(reply, 422, parsed.error.issues[0]?.message ?? 'Données invalides.');
    }
    const personalKeys = await personalKeysOf(user.id);
    const reply2 = await runAgent({
      agent: parsed.data.agent,
      task: parsed.data.task,
      doc: parsed.data.doc as CircuitDoc | undefined,
      question: parsed.data.question,
      provider: parsed.data.provider,
      personalKeys,
    });
    reply.header('Cache-Control', 'no-store');
    return reply.send({ reply: reply2 });
  }],

  ['POST', '/api/ai/balance', async (request, reply) => {
    const user = await currentUser(request);
    if (!user) {
      return fail(reply, 401, 'Connectez-vous pour rééquilibrer un montage.');
    }
    const parsed = balanceSchema.safeParse(bodyOf(request));
    if (!parsed.success) {
      return fail(reply, 422, parsed.error.issues[0]?.message ?? 'Montage invalide.');
    }
    const result = rebalanceDoc(parsed.data.doc as CircuitDoc);
    reply.header('Cache-Control', 'no-store');
    return reply.send(result);
  }],

  ['GET', '/api/ai/schema', async (request, reply) => {
    const user = await currentUser(request);
    /* une seule source de vérité : la porte, qui tient compte des clés du
       compte autant que de celles du serveur */
    const assistant = await aiStatusForId(user?.id ?? null);
    const personal = user ? (await userKeyInfo(user.id)).gemini : null;
    reply.header('Cache-Control', 'no-store');
    return reply.send({
      configured: assistant.configured,
      ready: assistant.ready,
      consented: assistant.consented,
      source: assistant.keySource,
      model: assistant.model ?? 'gemini-2.5-flash',
      personalKey: personal?.fingerprint ?? null,
      reason: assistant.reason,
      provider: 'gemini',
      assistant,
    });
  }],

  ['POST', '/api/ai/schema', async (request, reply) => {
    const user = await currentUser(request);
    if (!user) {
      return fail(reply, 401, 'Connectez-vous pour utiliser l’assistant Gemini.');
    }
    const gate = await gateAi(user.id);
    if (!gate.ok) {
      return fail(reply, 403, gateMessage(gate.status), { code: 'AI_OFF', assistant: gate.status, href: '/assistant' });
    }
    const parsed = schemaBodySchema.safeParse(bodyOf(request));
    if (!parsed.success) {
      return fail(reply, 422, parsed.error.issues[0]?.message ?? 'Montage invalide.');
    }

    // priorité : clé personnelle de l'utilisateur (chiffrée), puis clé serveur
    const sealed = await userSealedKey(user.id, 'gemini');
    const personalKey = openSecret(sealed);
    const status = await aiStatusForId(user.id);
    if (!status.configured) {
      return fail(reply, 503, status.reason ?? 'Aucune clé Gemini disponible.', {
        configured: false,
        assistant: status,
      });
    }

    const result = await generateEquivalentSchema(
      {
        doc: parsed.data.doc as CircuitDoc,
        question: parsed.data.question,
        shape: parsed.data.shape,
      },
      { apiKey: personalKey ?? undefined, keySource: personalKey ? 'user' : 'server' },
    );
    reply.header('Cache-Control', 'no-store');
    return reply.code(result.error ? 502 : 200).send(result);
  }],

  [
    'GET',
    '/api/ai/build/examples',
    async (_request, reply) => {
      reply.header('Cache-Control', 'public, max-age=3600');
      return reply.send({ examples: BUILD_EXAMPLES, templates: templateCatalogue() });
    },
  ],

  [
    'POST',
    '/api/ai/build',
    async (request, reply) => {
      const user = await currentUser(request);
      if (!user) return fail(reply, 401, 'Connectez-vous pour décrire un montage.');
      const gate = await gateAi(user.id);

      const body = bodyOf<{ prompt?: unknown; values?: unknown; provider?: unknown }>(request);
      const prompt = typeof body.prompt === 'string' ? body.prompt.slice(0, 600) : '';
      if (prompt.trim().length < 6) return fail(reply, 422, 'Décrivez le montage en quelques mots.');

      const values =
        body.values && typeof body.values === 'object' && !Array.isArray(body.values)
          ? Object.fromEntries(
              Object.entries(body.values as Record<string, unknown>)
                .filter(([, value]) => typeof value === 'number' && Number.isFinite(value))
                .slice(0, 12),
            ) as Record<string, number>
          : {};

      const provider =
        body.provider === 'openai' || body.provider === 'gemini' || body.provider === 'openrouter'
          ? body.provider
          : 'auto';

      const personalKeys = gate.ok ? await personalKeysOf(user.id) : {};
      const result = await buildFromPrompt({
        prompt,
        values,
        provider,
        personalKeys,
        allowModel: gate.ok,
      });

      reply.header('Cache-Control', 'no-store');
      if (!result.ok) return reply.code(422).send(result);
      return reply.send({
        ...result,
        // on ne renvoie jamais les clés, même tronquées
        assistant: gate.status,
      });
    },
  ],
];
