# Proxy warframe.market (optionnel)

À n'utiliser que si les prix affichent « Network or CORS error » : cela veut dire que warframe.market refuse les appels venant directement du navigateur.

## Déploiement (gratuit, ~5 minutes)

1. Crée un compte sur https://dash.cloudflare.com (offre gratuite).
2. Menu **Workers & Pages** → **Create** → **Create Worker** → nomme-le par ex. `wfm-proxy` → **Deploy**.
3. **Edit code** : remplace tout le contenu par celui de [`market-proxy.js`](./market-proxy.js) → **Deploy**.
4. (Recommandé) **Settings → Variables** : ajoute `ALLOWED_ORIGIN` = `https://agandaurgit.github.io` pour que seul ton site puisse l'utiliser.
5. Copie l'URL du Worker (ex. `https://wfm-proxy.<ton-compte>.workers.dev`).
6. Dans l'app : **Settings → Warframe → Proxy URL**, colle l'URL, **Save** puis **Test**.

L'offre gratuite autorise 100 000 requêtes par jour, très largement suffisant (l'app met les prix en cache 15 minutes).
