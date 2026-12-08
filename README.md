# Game Tracker

Trackers manuels de progression pour mes jeux, dans une seule app web. Aucune connexion aux comptes de jeu : tout se saisit à la main et reste dans le navigateur (export/import JSON dans **Settings**).

Site : https://agandaurgit.github.io/game-tracker/

## Warframe

- **Collection** : ~820 objets qui donnent de la mastery (warframes, armes, compagnons, archwings, necramechs, modulaires). Possédé, maîtrisé, favori, Helminth, Catalyst/Reactor, formas. Filtres et actions groupées.
- **Fiche objet** : blueprints et pièces possédés/construits, ressources de chaque pièce, reliques qui donnent les pièces Prime (vaulted ou non), ducats, prix warframe.market.
- **Wishlist** : liste ordonnée ; pièces, ressources, crédits et platine qu'il manque. Le stock est attribué en priorité au premier objet.
- **Resources** : ton stock et ce qui manque pour la wishlist.
- **Relics** : reliques à ouvrir pour les pièces manquantes, et ton inventaire de reliques.
- **Market** : vérification de prix (prix plancher, moyennes 48 h et 90 jours) et liste de ce que tu peux revendre (platine et ducats).
- **Builder** : choix des mods, rangs, aura/stance, exilus, polarités actuelles, Reactor/Catalyst ; calcule le nombre minimal de formas et où les poser. Gère les armes rang 40 (Kuva, Tenet, Coda).

### Données

Générées par `npm run data` à partir de deux paquets npm open source :
[`@wfcd/items`](https://github.com/WFCD/warframe-items) (objets, polarités, reliques, vaulted, mods) et
[`warframe-public-export-plus`](https://github.com/calamity-inc/warframe-public-export-plus) (recettes complètes, y compris celles des pièces).
Le site est reconstruit chaque jour par GitHub Actions avec les dernières versions.

Les prix viennent de l'API de [warframe.market](https://warframe.market) (PC), relevés toutes les 6 heures par le workflow **Price snapshot** et publiés sur la branche `prices` (voir [`worker/README.md`](worker/README.md)).

## Développement

```bash
npm install
npm run dev      # génère les données puis lance le serveur local
npm test         # tests unitaires (crafting, formas, mastery, marché)
npm run build && npm run e2e   # tests de bout en bout (Playwright)
```

Ajouter un jeu : créer `src/games/<jeu>/` et l'enregistrer dans `src/app/games.tsx`.
