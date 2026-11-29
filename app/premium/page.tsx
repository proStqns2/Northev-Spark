import type { Metadata } from 'next';
import { readSessionToken } from '@/lib/auth/session';
import { findUserById, getCircuit, resolveSession } from '@/lib/db/repo';
import { personalFlagsOf, providersFor } from '@/lib/ai/gate';
import type { AgentDefinition } from '@/lib/ai/agents';
import { PremiumClient } from './PremiumClient';
import { CircuitDoc } from '@/lib/engine/types';
import { sanitizeDoc } from '@/lib/studio/doc';

export const metadata: Metadata = {
  title: 'Hub d’agents IA',
  description:
    'Cinq agents spécialisés — Thévenin, Norton, impédances, contrôle qualité, pédagogie — qui analysent réellement votre montage.',
};

export const dynamic = 'force-dynamic';

export default async function PremiumPage({
  searchParams,
}: {
  searchParams: Promise<{ circuit?: string; agent?: string; template?: string }>;
}) {
  const params = await searchParams;
  const token = await readSessionToken();
  const user = token ? await resolveSession(token) : null;
  let circuitDoc: CircuitDoc | null = null;
  if (user && params.circuit) {
    const circuit = await getCircuit(params.circuit, user.id);
    if (circuit) circuitDoc = sanitizeDoc(circuit.doc as CircuitDoc);
  }

  /* le hub doit voir la clé du compte, sinon il annonce « non configuré »
     alors que l'assistant fonctionne déjà */
  const account = user ? await findUserById(user.id) : null;
  const providers = providersFor(personalFlagsOf(account));

  return (
    <PremiumClient
      user={user ? { id: user.id, name: user.name } : null}
      circuitDoc={circuitDoc ? JSON.stringify(circuitDoc) : null}
      circuitName={circuitDoc?.name ?? null}
      providers={{ openai: providers.openai, gemini: providers.gemini, openrouter: providers.openrouter }}
      initialAgent={params.agent as AgentDefinition['id'] | undefined}
      templateSlug={params.template}
    />
  );
}
