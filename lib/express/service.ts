/**
 * Localisation et surveillance du service Express.
 *
 * Jusqu'ici, le site ne relayait vers Express que si `EXPRESS_URL` était
 * défini à la main : lancer `npm start` (ou `npm run express` seul) laissait
 * donc le service **lancé mais inutilisé**, et l'interface affichait
 * « Express injoignable ». Ce module comble ce trou sans rien changer au
 * comportement quand la variable est fournie :
 *
 *  1. `EXPRESS_URL` / `NEXT_PUBLIC_EXPRESS_URL` (ou `EXPRESS_PORT`) s'ils existent ;
 *  2. sinon, sur une machine locale, `http://127.0.0.1:4001` par défaut ;
 *  3. sur Vercel, aucun hôte local n'est supposé : il faut `EXPRESS_URL`.
 *
 * La disponibilité est **sondée** (`/api/v1/health`) avec un cache court :
 * un service éteint ne coûte donc pas une attente à chaque requête, et il est
 * repris automatiquement dès qu'il redémarre.
 */

export type ExpressSource = 'env' | 'local';

export interface ExpressTarget {
  /** base sans barre finale, ex. `http://127.0.0.1:4001` */
  url: string;
  source: ExpressSource;
  /** vrai si l'URL vient d'une variable d'environnement */
  explicit: boolean;
}

export interface ExpressStatus {
  configured: boolean;
  reachable: boolean;
  /** `express` quand le service répond, `inline` quand le site calcule seul */
  mode: 'express' | 'inline';
  url: string | null;
  source: ExpressSource | null;
  latencyMs: number | null;
}

type Env = Record<string, string | undefined>;

const OK_TTL_MS = 5_000;
const FAIL_TTL_MS = 8_000;
const PROBE_TIMEOUT_MS = 700;

const probeCache = new Map<string, { reachable: boolean; at: number; latencyMs: number }>();

/** Remet le cache de sondage à zéro (tests, changement de configuration). */
export function resetExpressProbe(): void {
  probeCache.clear();
}

function clean(value: string | undefined): string {
  return (value ?? '').trim().replace(/\/+$/, '');
}

/**
 * Cible du relais, ou `null` si aucun service ne peut être joint par principe.
 * `env` est injectable pour les tests.
 */
export function expressTarget(env: Env = process.env): ExpressTarget | null {
  const explicit = clean(env.EXPRESS_URL) || clean(env.NEXT_PUBLIC_EXPRESS_URL);
  if (explicit) {
    // une URL relative (« /express ») n'a pas de sens côté serveur
    if (!/^https?:\/\//i.test(explicit)) return null;
    return { url: explicit, source: 'env', explicit: true };
  }
  // sur Vercel (ou serverless), 127.0.0.1 ne mène à aucun service
  const serverless = Boolean(env.VERCEL) || Boolean(env.AWS_LAMBDA_FUNCTION_NAME);
  if (serverless) return null;
  const port = clean(env.EXPRESS_PORT) || '4001';
  if (!/^\d{2,5}$/.test(port)) return null;
  return { url: `http://127.0.0.1:${port}`, source: 'local', explicit: false };
}

interface ProbeOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  /** ignorer le cache (bouton « vérifier » de l'interface) */
  fresh?: boolean;
  now?: number;
}

/** Le service répond-il ? Résultat mis en cache quelques secondes. */
export async function probeExpress(
  target: ExpressTarget | null,
  options: ProbeOptions = {},
): Promise<{ reachable: boolean; latencyMs: number | null }> {
  if (!target) return { reachable: false, latencyMs: null };
  const now = options.now ?? Date.now();
  const cached = probeCache.get(target.url);
  if (!options.fresh && cached) {
    const ttl = cached.reachable ? OK_TTL_MS : FAIL_TTL_MS;
    if (now - cached.at < ttl) {
      return { reachable: cached.reachable, latencyMs: cached.reachable ? cached.latencyMs : null };
    }
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? PROBE_TIMEOUT_MS);
  const started = Date.now();
  try {
    const response = await fetchImpl(`${target.url}/api/v1/health`, {
      method: 'GET',
      headers: { accept: 'application/json' },
      signal: controller.signal,
      cache: 'no-store',
    });
    const latencyMs = Date.now() - started;
    const reachable = response.ok;
    probeCache.set(target.url, { reachable, at: now, latencyMs });
    return { reachable, latencyMs: reachable ? latencyMs : null };
  } catch {
    probeCache.set(target.url, { reachable: false, at: now, latencyMs: 0 });
    return { reachable: false, latencyMs: null };
  } finally {
    clearTimeout(timer);
  }
}

/** État complet, prêt à être renvoyé par l'API ou affiché dans l'interface. */
export async function expressStatus(
  env: Env = process.env,
  options: ProbeOptions = {},
): Promise<ExpressStatus> {
  const target = expressTarget(env);
  if (!target) {
    return {
      configured: false,
      reachable: false,
      mode: 'inline',
      url: null,
      source: null,
      latencyMs: null,
    };
  }
  const { reachable, latencyMs } = await probeExpress(target, options);
  return {
    configured: true,
    reachable,
    mode: reachable ? 'express' : 'inline',
    url: target.url,
    source: target.source,
    latencyMs,
  };
}

/**
 * Relaie une requête vers le service. Renvoie `null` si le service est
 * absent ou en erreur : l'appelant calcule alors localement, sans erreur 500.
 */
export async function forwardExpress(
  path: string,
  init: { method: 'GET' | 'POST'; body?: unknown; query?: string },
  env: Env = process.env,
): Promise<unknown | null> {
  const target = expressTarget(env);
  if (!target) return null;
  const controller = new AbortController();
  const timeout = Number(env.EXPRESS_TIMEOUT_MS ?? 2000);
  const timer = setTimeout(() => controller.abort(), Number.isFinite(timeout) ? timeout : 2000);
  try {
    const query = init.query ? `?${init.query}` : '';
    const response = await fetch(`${target.url}${path}${query}`, {
      method: init.method,
      headers: {
        'Content-Type': 'application/json',
        ...(env.EXPRESS_SERVICE_KEY ? { 'x-spark-key': env.EXPRESS_SERVICE_KEY } : {}),
      },
      body: init.method === 'POST' ? JSON.stringify(init.body ?? {}) : undefined,
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!response.ok) {
      // un service qui répond mais refuse n'est pas « absent » : on note l'échec
      if (response.status >= 500) probeCache.set(target.url, { reachable: false, at: Date.now(), latencyMs: 0 });
      return null;
    }
    probeCache.set(target.url, { reachable: true, at: Date.now(), latencyMs: 0 });
    return await response.json();
  } catch {
    probeCache.set(target.url, { reachable: false, at: Date.now(), latencyMs: 0 });
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Chemin autorisé derrière le proxy public : uniquement l'API du service. */
export function isForwardablePath(segments: string[]): boolean {
  if (!segments.length) return false;
  const path = segments.join('/');
  if (path.includes('..') || path.includes('\\')) return false;
  return path.startsWith('api/v1/') && path.length < 200;
}
