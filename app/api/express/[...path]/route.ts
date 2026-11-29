import { expressTarget, isForwardablePath, resetExpressProbe } from '@/lib/express/service';

/**
 * Proxy du service Express, côté site.
 *
 * Le navigateur n'appelle jamais `localhost:4001` : dans un aperçu déployé ou
 * derrière un proxy, cette adresse désigne la machine de l'utilisateur, pas le
 * serveur. Le site relaie donc lui-même, et rapporte un état lisible quand le
 * service est absent (`503` + `mode: inline`) au lieu d'une erreur réseau
 * silencieuse.
 *
 * Seul l'API du service (`api/v1/...`) est relayée : pas de port ouvert.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function relay(request: Request, context: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const { path } = await context.params;
  const segments = path ?? [];

  if (!isForwardablePath(segments)) {
    return Response.json({ error: 'Chemin non relayé.', mode: 'inline' }, { status: 404 });
  }

  const target = expressTarget();
  if (!target) {
    return Response.json(
      {
        error: 'Service Express non configuré.',
        mode: 'inline',
        hint: 'En local, lancez « npm run express » ; en production, définissez EXPRESS_URL.',
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const url = new URL(request.url);
  const query = url.search ? url.search : '';
  const body = request.method === 'POST' || request.method === 'PUT' ? await request.text() : undefined;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(`${target.url}/${segments.join('/')}${query}`, {
      method: request.method,
      headers: {
        'Content-Type': request.headers.get('content-type') ?? 'application/json',
        accept: request.headers.get('accept') ?? 'application/json',
      },
      body: body && body.length < 200_000 ? body : undefined,
      signal: controller.signal,
      cache: 'no-store',
    });
    const contentType = response.headers.get('content-type') ?? 'application/json';
    const payload = await response.text();
    if (response.status >= 500) resetExpressProbe();
    return new Response(payload, {
      status: response.status,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'no-store',
        'X-Spark-Relay': target.source,
      },
    });
  } catch {
    resetExpressProbe();
    return Response.json(
      {
        error: 'Service Express injoignable.',
        mode: 'inline',
        target: target.url,
        hint: 'Le site continue de calculer avec le moteur intégré : « npm run express » pour le relancer.',
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  } finally {
    clearTimeout(timer);
  }
}

export const GET = relay;
export const POST = relay;
