# Game Tracker

Trackers manuels de progression pour mes jeux, dans une seule app web. Aucune connexion aux comptes de jeu : tout se saisit à la main et reste dans le navigateur (export/import JSON dans **Settings**).

Site : https://agandaurgit.github.io/game-tracker/

## Warframe

- **To-Do** : les tâches quotidiennes et hebdomadaires de la [checklist TipsyContent](https://tipsycontent.com/warframe/checklist), décochées automatiquement au reset (00:00 UTC ; lundi 00:00 UTC pour les hebdos), avec compte à rebours. Les tâches « Other » se décochent à la main. Tâches masquables et réordonnables.
- **Collection** : ~820 objets qui donnent de la mastery (warframes, armes, compagnons, archwings, necramechs, modulaires). Possédé, maîtrisé, favori, Helminth, Catalyst/Reactor, formas. Filtres et actions groupées.
- **Fiche objet** : blueprints et pièces possédés/construits, ressources de chaque pièce, reliques qui donnent les pièces Prime (vaulted ou non), ducats, prix warframe.market.
- **Wishlist** : liste ordonnée ; pièces, ressources, crédits et platine qu'il manque. Le stock est attribué en priorité au premier objet.
- **Resources** : ton stock et ce qui manque pour la wishlist.
- **Relics** : reliques à ouvrir pour les pièces manquantes, et ton inventaire de reliques.
- **Buy list** : liste de courses. Depuis la Wishlist (pièces manquantes ou set complet, le moins cher est mis en avant) ou par recherche dans tout le catalogue warframe.market, avec quantité et rang (non classé / max) pour les mods et arcanes. Totaux au prix de vente le plus bas et à la moyenne 48 h. « Bought » ajoute les pièces à ta collection.
- **Market** : vérification de prix (prix plancher, moyennes 48 h et 90 jours) et liste de ce que tu peux revendre (platine et ducats).
- **Builder** : choix des mods, rangs, aura/stance, exilus, polarités actuelles, Reactor/Catalyst ; calcule le nombre minimal de formas et où les poser. Gère les armes rang 40 (Kuva, Tenet, Coda).

### Données

Générées par `npm run data` à partir de deux paquets npm open source :
[`@wfcd/items`](https://github.com/WFCD/warframe-items) (objets, polarités, reliques, vaulted, mods) et
[`warframe-public-export-plus`](https://github.com/calamity-inc/warframe-public-export-plus) (recettes complètes, y compris celles des pièces).
Le site est reconstruit chaque jour par GitHub Actions avec les dernières versions.

Les prix viennent de l'API de [warframe.market](https://warframe.market) (PC), relevés toutes les 6 heures par le workflow **Price snapshot** et publiés sur la branche `prices` (voir [`worker/README.md`](worker/README.md)).

## Genshin Impact

- **Characters** : grille de saisie rapide (possédé, niveau, constellations, statut **Tracked** ou **Interested**), filtres par élément, arme, rareté.
- **Fiche personnage** : niveau et ascension, constellations, 3 talents, arme (niveau, raffinement), amitié, note ; objectifs (niveau, talents, arme prévue) ; sets d'artefacts voulus (suggestion modifiable) ; matériaux nécessaires et manquants, avec les jours de farm.
- **To-Do** : tâches de farm générées depuis les persos suivis (d'abord) puis intéressés, regroupées par source ; cases à cocher remises à zéro au reset quotidien, ordre personnalisable, tâches libres.
- **Calendar** : jours de farm des livres de talent et des matériaux d'arme nécessaires (reset 04:00 heure du serveur, Europe par défaut).
- **Resin** : classement des dépenses de résine du jour (domaines, boss, lignes de ley) selon le nombre de persos aidés (suivi = 1, intéressé = 0,5), boss hebdomadaires et plan de la semaine.
- **Inventory** : stock de matériaux ; conversion automatique 3 → 1 des rangs inférieurs.

Données : paquet npm [`genshin-db`](https://github.com/theBowja/genshin-db), régénérées par `npm run data`. Les sets conseillés sont dans `src/games/genshin/data/recommended-sets.ts` (à maintenir à la main).

## Développement

```bash
npm install
npm run dev      # génère les données puis lance le serveur local
npm test         # tests unitaires (crafting, formas, mastery, marché)
npm run build && npm run e2e   # tests de bout en bout (Playwright)
```

Ajouter un jeu : créer `src/games/<jeu>/` et l'enregistrer dans `src/app/games.tsx`.
