# Prix warframe.market

warframe.market refuse les requêtes envoyées directement depuis une page web (CORS) et bloque aussi les Cloudflare Workers (HTTP 403).

## Fonctionnement par défaut : relevé automatique
Le workflow **Price snapshot** (`.github/workflows/prices.yml`) tourne toutes les 6 heures sur GitHub Actions, que warframe.market accepte. Il lit le prix de vente le plus bas et le prix d'achat le plus haut (joueurs en ligne), plus les moyennes 48 h et 90 jours, de chaque set, pièce, blueprint et relique, puis publie `warframe-prices.json` sur la branche `prices`. Le site charge ce fichier. Rien à configurer.

Pour forcer une mise à jour : onglet **Actions** du dépôt → **Price snapshot** → **Run workflow**.

## Optionnel : prix en direct
Seulement si tu disposes d'un hébergement que warframe.market accepte : `deno-proxy.ts` (Deno) est un proxy prêt à l'emploi. Colle son URL dans **Settings → Warframe → Advanced**. `market-proxy.js` (Cloudflare Worker) est gardé pour référence, mais il est bloqué.
