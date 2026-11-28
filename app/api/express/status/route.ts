import { expressStatus } from '@/lib/express/service';

/**
 * État du service Express, vu **du serveur** (donc valable aussi derrière le
 * proxy de prévisualisation, où le navigateur ne peut pas joindre `localhost`).
 *
 * `?fresh=1` force un sondage immédiat — c'est le bouton « vérifier » de la page
 * /express.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  const fresh = new URL(request.url).searchParams.get('fresh') === '1';
  const status = await expressStatus(process.env, { fresh });
  return Response.json(
    {
      ...status,
      /** phrase prête à afficher dans l'interface */
      label:
        status.mode === 'express'
          ? `service Express joignable (${status.url})`
          : status.configured
            ? `service Express configuré mais muet (${status.url}) — le site calcule lui-même`
            : 'aucun service Express configuré — le site calcule lui-même',
      hints:
        status.mode === 'express'
          ? []
          : status.configured
            ? ['démarrez-le avec « npm run express »', 'vérifiez le port (EXPRESS_PORT) et les journaux du service']
            : ['en local : « npm run express » suffit, le site le trouve tout seul', 'en production : définissez EXPRESS_URL'],
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
