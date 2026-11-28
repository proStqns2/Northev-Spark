# Relais Express — comment le site trouve le service

Le site (Next) et le moteur (Express) sont deux processus séparés. Jusqu'ici le
site ne s'adressait au service que si `EXPRESS_URL` existait dans son
environnement : sans cette variable le relais n'était **même pas tenté**, et la
page `/express` semblait verte parce que sa sonde (`/api/values/defaults`)
n'appelait rien.

## Découverte de la cible

`lib/express/service.ts` déduit la cible, dans cet ordre :

1. `EXPRESS_URL` puis `NEXT_PUBLIC_EXPRESS_URL` (si la valeur est une URL absolue) ;
2. sinon `http://127.0.0.1:${EXPRESS_PORT || 4001}` — **uniquement** hors
   serverless (`VERCEL` / `AWS_LAMBDA_FUNCTION_NAME` absents) ;
3. en serverless sans URL explicite : aucune cible, on assume le moteur intégré.

Aucune configuration n'est donc nécessaire en local : lancer
`npm run dev:all` (ou `npx tsx server/express.ts` à côté de `next start`) suffit.

## Sondage et états

`expressStatus({ fresh })` appelle `GET /api/v1/health` avec un timeout court
(700 ms) et un cache : 5 s quand le service répond, 8 s quand il ne répond pas.
Trois états possibles, exposés tels quels dans l'interface :

| état | sens | conséquence |
| --- | --- | --- |
| `relais Express · N ms` | joignable | les routes relayées passent par le service |
| `Express configuré, muet` | cible connue, pas de réponse | repli intégré, relais en 503 |
| `moteur intégré Next` | aucune cible (serverless) | repli intégré, relais en 503 |

## Points d'entrée

- `GET /api/express/status` (`?fresh=1` pour forcer le sondage) : `configured`,
  `reachable`, `mode`, `url`, `source`, `latencyMs`, `label`, `hints`.
- `GET|POST /api/express/api/v1/…` : proxy borné à l'API du service. Tout autre
  chemin est refusé, les `..` sont rejetés, le corps est plafonné à 200 ko et le
  timeout à 4 s. Réponse `503` + `mode: inline` quand le service est absent.
- `GET /api/agents` : répond toujours, avec `servedBy: "express" | "next"` et le
  détail `express: { configured, reachable, url, source, mode, latencyMs }`.

`forwardExpress()` renvoie `null` (et non une erreur) quand le service est
absent : les routes gardent leur repli, une panne du moteur ne casse pas la page.

## Vérifier

```bash
npm run check:express           # 8 contrôles, dont le relais réel
EXPECT_EXPRESS=0 npm run check:express   # idem en mode dégradé (503 attendu)
```

## Panne de port

`server/express.ts` intercepte les erreurs de `listen` : `EADDRINUSE` et
`EACCES` donnent une phrase explicite (port déjà pris, port protégé) au lieu
d'une pile d'appels.
