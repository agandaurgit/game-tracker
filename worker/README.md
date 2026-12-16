# Prix warframe.market

warframe.market refuse les requêtes envoyées directement depuis une page web (CORS) et bloque aussi les Cloudflare Workers (HTTP 403).

## Fonctionnement par défaut : relevé automatique
Le workflow **Price snapshot** (`.github/workflows/prices.yml`) tourne toutes les 6 heures sur GitHub Actions, que warframe.market accepte. Il lit le prix de vente le plus bas et le prix d'achat le plus haut (joueurs en ligne), plus les moyennes 48 h et 90 jours, de **tout le catalogue** de warframe.market (sets, pièces, reliques, mods, arcanes… sauf les Rivens). Pour les objets à rang (mods, arcanes), il relève deux prix : non classé (rang 0) et rang max. Il publie `warframe-prices.json` (prix + catalogue des noms, utilisé par la recherche de la Buy list) sur la branche `prices`. Le site charge ce fichier. Rien à configurer. Un passage complet prend environ une heure (limite de l'API : 3 requêtes par seconde).

Pour forcer une mise à jour : onglet **Actions** du dépôt → **Price snapshot** → **Run workflow**. Le champ facultatif *only* (liste de slugs séparés par des virgules) fait un essai sur quelques objets : il affiche leurs prix dans le journal et ne publie rien.

## Optionnel : prix en direct
Seulement si tu disposes d'un hébergement que warframe.market accepte : `deno-proxy.ts` (Deno) est un proxy prêt à l'emploi. Colle son URL dans **Settings → Warframe → Advanced**. `market-proxy.js` (Cloudflare Worker) est gardé pour référence, mais il est bloqué.
