<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/logo_light.svg">
    <source media="(prefers-color-scheme: light)" srcset="shared/logo_dark.svg">
    <img alt="Coin Binder" src="shared/logo_light.svg" width="351">
  </picture>
</p>

**COIN BINDER** est la solution de gestion de dépense par excellence. Elle combine portefeuille en solo ou bien en duo, et vous permet de saisir vos dépenses par catégories avec des statistiques de suivi.

Auteur : [@Koruji](https://github.com/Koruji)

Le reste de la documentation (détail des fonctionnalités) est dans le [Wiki](https://github.com/Koruji/COIN_BINDER/wiki).

## Stack

| Partie | Technologies |
|---|---|
| [`client/`](client) | Expo, React Native, expo-router, TypeScript, Jest |
| [`api/`](api) | Rust, axum, sqlx, SQLite |
| [`openapi.yaml`](openapi.yaml) | Contrat d'API partagé entre le client et l'API |
| [`shared/`](shared) | Ressources communes (logos, pièce de chargement) |

## Structure

```
.
├── api/            API REST en Rust
│   ├── migrations/ Schéma SQL (appliqué au démarrage)
│   └── src/        routes, modèles, erreurs, auth
├── client/         Application Expo / React Native
├── shared/         Logos et pièce de chargement
├── openapi.yaml    Contrat d'API
└── docker-compose.yml   Swagger UI sur le contrat
```

## Lancer le projet

### API

Prérequis : [Rust](https://rustup.rs).

```bash
cd api
cargo run
```

L'API écoute sur `http://localhost:3000`. La base SQLite et ses migrations sont créées automatiquement au premier démarrage.

Sans Rust installé en local, ou si la compilation est bloquée, l'API peut tourner dans Docker (`docker compose up api`, même port).

Variable optionnelle (voir [`api/.env.example`](api/.env.example)) :

| Variable | Défaut |
|---|---|
| `DATABASE_URL` | `sqlite://coin_binder.db` |

> Le CORS est ouvert à toutes les origines (configuration de développement, à restreindre avant la mise en production).

> L'authentification n'est pas encore implémentée : toutes les requêtes sont faites avec un utilisateur factice (id `1`).

### Client

Prérequis : [Node.js](https://nodejs.org).

```bash
cd client
npm install
npx expo start
```

Crée un fichier `client/.env` avec l'URL de l'API :

```
EXPO_PUBLIC_API_URL=http://localhost:3000
```

Selon la cible : `http://10.0.2.2:3000` sur un émulateur Android, l'IP locale de ta machine sur un téléphone physique.

### Documentation de l'API

Le Swagger est publié en ligne : [koruji.github.io/COIN_BINDER](https://koruji.github.io/COIN_BINDER/). Il est mis à jour quand `openapi.yaml` change sur `develop`.

Pour le consulter en local :

```bash
docker compose up
```

Swagger UI est alors disponible sur [http://localhost:8080](http://localhost:8080).

## Endpoints

| Méthode | Route | Description |
|---|---|---|
| `GET` | `/categories?month=YYYY-MM` | Liste des catégories du mois (récurrentes et ponctuelles de ce mois) avec leur total (`amount`) et leur part (`ratio`) |
| `POST` | `/categories` | Crée une catégorie, ponctuelle si `month` est fourni |
| `GET` `PUT` `DELETE` | `/categories/{id}` | Lit, modifie, supprime une catégorie |
| `GET` | `/categories/{id}/expenses` | Dépenses d'une catégorie, tous mois confondus |
| `POST` | `/categories/expenses` | Crée une dépense |
| `GET` `PUT` `DELETE` | `/categories/expenses/{id}` | Lit, modifie, supprime une dépense |
| `GET` | `/summary?month=YYYY-MM` | Totaux du mois, avec et sans les dépenses obligatoires |

Le nom d'une catégorie fait de 1 à 30 caractères, les espaces au début et à la fin étant retirés. Il est unique par utilisateur, sans tenir compte des majuscules, sauf entre deux catégories ponctuelles de mois différents. À la création comme au renommage, un nom vide ou trop long renvoie une erreur `400`, et un nom déjà utilisé une erreur `409`.

Une catégorie est récurrente par défaut (`month` à `null`) et apparaît tous les mois. Créée avec un `month` (`YYYY-MM`), elle est ponctuelle : elle n'apparaît que sur ce mois, et son mois ne peut plus être modifié.

Le `ratio` d'une catégorie est son total divisé par le total du mois hors catégorie « Obligatoire », entre 0 et 1, non arrondi (l'arrondi du pourcentage est fait par le client). La catégorie « Obligatoire » a toujours un `ratio` de 0, et un mois sans dépense donne 0 pour toutes les catégories.

Les erreurs ont toutes la forme `{ "message": "..." }`. Le détail complet est dans [`openapi.yaml`](openapi.yaml).

## Tests

```bash
# API
cd api
cargo fmt --check
cargo clippy -- -D warnings
cargo test

# Client
cd client
npm test              # tests unitaires
npm run test:int      # tests d'intégration
npm run test:coverage # couverture

# E2E (web, Playwright)
cd e2e
npm install
npx playwright install chromium
npm test              # lance l'API et le client web, ou réutilise ceux déjà démarrés
```

En local, les e2e utilisent le service Docker `api-e2e` (port 3100, base `api/e2e.db`), séparé de la base de développement. Détails dans le [Wiki](https://github.com/Koruji/COIN_BINDER/wiki/Tests-e2e).

La CI ([`.github/workflows`](.github/workflows)) exécute ces vérifications sur chaque pull request.

## Licence

© 2026 COTTIN Jade. Tous droits réservés. Voir [`LICENSE`](LICENSE).