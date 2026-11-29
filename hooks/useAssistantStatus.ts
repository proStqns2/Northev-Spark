'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AssistantStatus } from '@/components/studio/GeminiHelp';

/**
 * État de la porte de l'assistant IA (`GET /api/ai/status`).
 *
 * Deux ateliers utilisent l'assistant — le studio (`EditorShell`) et l'atelier
 * partagé (`StudioShell`). Ils lisent désormais le même état par le même
 * crochet : une seule requête, un seul rafraîchissement après activation ou
 * après l'enregistrement d'une clé.
 */
export function useAssistantStatus() {
  const [status, setStatus] = useState<AssistantStatus | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/ai/status', { cache: 'no-store' });
      const payload = (await response.json()) as { assistant?: AssistantStatus };
      if (mounted.current && payload.assistant) setStatus(payload.assistant);
    } catch {
      /* hors ligne : le panneau garde son dernier état connu */
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { status, refresh };
}
