# Proxy warframe.market (optionnel)

À n'utiliser que si les prix affichent « Network or CORS error » : cela veut dire que warframe.market refuse les appels venant directement du navigateur.

## Déploiement (gratuit, ~5 minutes)

Le même guide est disponible dans l'app (**Settings → Warframe**), avec un bouton qui copie le code.

1. Crée un compte sur https://dash.cloudflare.com/sign-up (offre gratuite).
2. **Compute (Workers)** → **Workers & Pages** → **Create** → **Start with Hello World** → nomme-le par ex. `wfm-proxy` → **Deploy**.
3. **Edit code** : remplace tout le contenu par celui de [`market-proxy.js`](./market-proxy.js) → **Deploy**.
4. (Recommandé) **Settings → Variables and Secrets** du Worker : ajoute la variable texte `ALLOWED_ORIGIN` = `https://agandaurgit.github.io` pour que seul ton site puisse l'utiliser, puis redéploie.
5. Copie l'URL du Worker (ex. `https://wfm-proxy.<ton-compte>.workers.dev`).
6. Dans l'app : **Settings → Warframe**, colle l'URL, **Save** puis **Test**.
7. (Optionnel) Pour l'avoir sur tous tes appareils sans la ressaisir : dans le dépôt GitHub, **Settings → Secrets and variables → Actions → Variables**, ajoute `WFM_PROXY_URL` avec la même URL, puis relance le workflow **Build and deploy**.

L'offre gratuite autorise 100 000 requêtes par jour, très largement suffisant (l'app met les prix en cache 15 minutes).
