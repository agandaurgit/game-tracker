# Proxy warframe.market

warframe.market refuse les requêtes envoyées directement depuis une page web (CORS). Les prix passent donc par un petit proxy personnel.

> Un **Cloudflare Worker ne fonctionne pas** : warframe.market est lui-même derrière Cloudflare et bloque les requêtes venant des Workers (HTTP 403, page « Sorry, you have been blocked »). Utilise Deno Deploy.

## Deno Deploy (gratuit, ~5 minutes)

Le même guide est disponible dans l'app (**Settings → Warframe**), avec un bouton qui copie le code.

1. Ouvre https://console.deno.com et connecte-toi avec GitHub.
2. Page **Applications** → **New Playground** (modèle « Hello World »).
3. Dans l'éditeur, remplace tout par le contenu de [`deno-proxy.ts`](./deno-proxy.ts), puis **Deploy**.
4. (Recommandé) Dans les **Environment Variables** de l'app : `ALLOWED_ORIGIN` = `https://agandaurgit.github.io`, puis redéploie.
5. Copie l'URL de l'app (finit par `.deno.net` ou `.deno.dev`). En l'ouvrant, tu dois voir `{"ok":true,...}`.
6. Dans le tracker : **Settings → Warframe**, colle l'URL, **Save** puis **Test**.
7. (Optionnel) Pour l'avoir sur tous tes appareils : dans le dépôt GitHub, **Settings → Secrets and variables → Actions → Variables**, ajoute `WFM_PROXY_URL` avec la même URL, puis relance le workflow **Build and deploy**.

Si **Test** indique encore « refuses it (HTTP 403) », warframe.market bloque aussi Deno Deploy : signale-le, la solution de repli est un relevé de prix quotidien fait par GitHub Actions.

## Fichiers
- `deno-proxy.ts` : proxy à utiliser (Deno Deploy).
- `market-proxy.js` : ancienne version Cloudflare Worker, gardée pour référence (bloquée par warframe.market).
