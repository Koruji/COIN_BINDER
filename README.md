<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/logo_light.svg">
    <source media="(prefers-color-scheme: light)" srcset="shared/logo_dark.svg">
    <img alt="Coin Binder" src="shared/logo_light.svg" width="351">
  </picture>
</p>

**COIN BINDER** est la solution de gestion de dépense par excellence. Elle combine portefeuille en solo ou bien en duo, et vous permet de saisir vos dépenses par catégories avec des statistiques de suivi.

Auteur : [@Koruji](https://github.com/Koruji)

Application en ligne : [app.coinbinder.fr](https://app.coinbinder.fr)

Le reste de la documentation (détail des fonctionnalités) est dans le [Wiki](https://github.com/Koruji/COIN_BINDER/wiki).

## Stack

| Partie | Technologies |
|---|---|
| [`client/`](client) | Expo, React Native, expo-router, TypeScript, Jest |
| [`api/`](api) | Rust, axum, sqlx, PostgreSQL |
| [`openapi.yaml`](openapi.yaml) | Contrat d'API partagé entre le client et l'API |
| [`shared/`](shared) | Ressources communes (logos, pièce de chargement) |

## Structure

```
.
├── api/            API REST en Rust
│   ├── migrations/ Schéma SQL (appliqué au démarrage)
│   └── src/        routes, modèles, erreurs, auth
├── backup/         Sauvegarde quotidienne de la base
├── client/         Application Expo / React Native
├── shared/         Logos et pièce de chargement
├── openapi.yaml    Contrat d'API
└── docker-compose.yml   PostgreSQL, API, build web (Caddy), e2e et Swagger UI
```

## Lancer le projet

### API

Prérequis : [Docker](https://www.docker.com).

```bash
docker compose up api
```

PostgreSQL démarre avec l'API, qui écoute sur `http://localhost:3000`. Le schéma est créé automatiquement au premier démarrage.

Avec [Rust](https://rustup.rs) installé, l'API peut aussi tourner hors de Docker :

```bash
docker compose up -d --wait db
cd api
cargo run
```

Le schéma, les migrations et les commandes utiles sont dans le Wiki : [Base de données](https://github.com/Koruji/COIN_BINDER/wiki/Base-de-données).

Variables optionnelles, à mettre dans `api/.env` (voir [`api/.env.example`](api/.env.example)). Dans Docker, `DATABASE_URL` est fixée par `docker-compose.yml` :

| Variable | Défaut | Rôle |
|---|---|---|
| `DATABASE_URL` | `postgres://coin_binder:coin_binder@localhost:5432/coin_binder` | Base de données |
| `CLIENT_ORIGIN` | `http://localhost:8081` | Seule origine web autorisée (CORS et écritures), sans `/` final |
| `LOGIN_LIMIT_PER_EMAIL` | `5` | Échecs de connexion en 15 minutes, par adresse IP et e-mail. Règle aussi les erreurs au changement de mot de passe et à la suppression du compte, comptées ensemble par compte |
| `LOGIN_LIMIT_PER_IP` | `20` | Échecs de connexion en 15 minutes, par adresse IP |
| `REGISTER_LIMIT_PER_IP` | `5` | Demandes d'inscription en 1 heure, par adresse IP |
| `TRUST_PROXY` | `false` | `true` derrière un proxy qui fixe `X-Real-IP`, comme Railway |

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

Cette adresse convient au web. Sur un téléphone ou un émulateur, la connexion demande une adresse en HTTPS, car le cookie de session est `Secure`. Un tunnel en fournit une :

```bash
docker run --rm cloudflare/cloudflared:latest tunnel --url http://host.docker.internal:3000
```

Ouvre d'abord l'adresse `https://….trycloudflare.com` affichée, suivie de `/health`, sur le téléphone : elle doit répondre `ok`. Cloudflare ne publie pas toujours l'adresse de ces tunnels gratuits. Mets-la ensuite dans `EXPO_PUBLIC_API_URL`, puis relance Expo. Elle change à chaque lancement et rend l'API accessible depuis Internet : ferme le tunnel après usage.

Au premier lancement, crée un compte depuis l'écran de connexion.

### Build web avec la CSP

Le serveur de développement d'Expo n'envoie pas les en-têtes de sécurité. Pour les tester, [Caddy](https://caddyserver.com) sert le build web avec la configuration de [`client/Caddyfile`](client/Caddyfile). Arrête Expo avant, car le port 8081 est le même. Dans `client/.env`, `EXPO_PUBLIC_API_URL` doit valoir `http://localhost:3000`, car cette adresse est figée dans le build :

```bash
cd client
npx expo export --platform web --clear
docker compose up api web
```

L'application est alors sur `http://localhost:8081`. La CSP y est en `Report-Only` : les violations s'affichent dans la console sans être bloquées.

Variables de Caddy :

| Variable | Défaut | Rôle |
|---|---|---|
| `API_URL` | aucun | URL de l'API autorisée par la CSP, identique à `EXPO_PUBLIC_API_URL` |
| `CSP_HEADER` | `Content-Security-Policy-Report-Only` | `Content-Security-Policy` pour bloquer les violations |
| `SITE_ADDRESS` | `:80` | Adresse servie par Caddy |

La configuration est justifiée dans le Wiki : [CORS, CSP et HTTPS](https://github.com/Koruji/COIN_BINDER/wiki/CORS-CSP-HTTPS).

### Documentation de l'API

Le Swagger est publié en ligne : [koruji.github.io/COIN_BINDER](https://koruji.github.io/COIN_BINDER/). Il est mis à jour quand `openapi.yaml` change sur `develop`.

Pour le consulter en local :

```bash
docker compose up
```

Swagger UI est alors disponible sur [http://localhost:8080](http://localhost:8080).

## Déploiement

L'application est hébergée sur Railway : le client et l'API ont chacun leur `Dockerfile`, et la base est sauvegardée chaque nuit. La mise en ligne, les variables, la restauration et le retour en arrière sont dans le Wiki : [Déploiement](https://github.com/Koruji/COIN_BINDER/wiki/Déploiement).

## Endpoints

| Méthode | Route | Description |
|---|---|---|
| `POST` | `/register` | Crée un compte |
| `POST` | `/login` | Ouvre une session et dépose son cookie |
| `POST` | `/logout` | Ferme la session |
| `GET` | `/me` | Profil de l'utilisateur connecté |
| `PUT` | `/me` | Modifie l'identifiant |
| `DELETE` | `/me` | Supprime le compte et ses données, après vérification du mot de passe |
| `PUT` | `/me/password` | Change le mot de passe |
| `GET` | `/me/export` | Télécharge le profil, les catégories et les dépenses en JSON |
| `GET` | `/categories?month=YYYY-MM` | Liste des catégories du mois (récurrentes et ponctuelles de ce mois) avec leur total (`amount`) et leur part (`ratio`) |
| `POST` | `/categories` | Crée une catégorie, ponctuelle si `month` est fourni |
| `GET` `PUT` `DELETE` | `/categories/{id}` | Lit, modifie, supprime une catégorie |
| `GET` | `/categories/{id}/expenses` | Dépenses d'une catégorie, tous mois confondus |
| `POST` | `/categories/expenses` | Crée une dépense |
| `GET` `PUT` `DELETE` | `/categories/expenses/{id}` | Lit, modifie, supprime une dépense |
| `GET` | `/summary?month=YYYY-MM` | Totaux du mois, avec et sans les dépenses obligatoires |

Les routes demandent une session, sauf `/register` et `/login` : sans session valide, elles répondent `401`. Chacun n'accède qu'à ses propres données. Avec une session, les écritures (`POST`, `PUT`, `DELETE`) demandent aussi l'en-tête `X-CSRF-Token`, dont la valeur est renvoyée par `/login` et `/me` : sans lui, ou depuis une autre origine, elles répondent `403`. Les règles sont détaillées dans le Wiki : [Authentification](https://github.com/Koruji/COIN_BINDER/wiki/Authentification) et [Sécurité](https://github.com/Koruji/COIN_BINDER/wiki/Sécurité).

Le nom d'une catégorie fait de 1 à 30 caractères, les espaces au début et à la fin étant retirés. Il est unique par utilisateur, sans tenir compte des majuscules, sauf entre deux catégories ponctuelles de mois différents. À la création comme au renommage, un nom vide ou trop long renvoie une erreur `400`, et un nom déjà utilisé une erreur `409`.

Une catégorie est récurrente par défaut (`month` à `null`) et apparaît tous les mois. Créée avec un `month` (`YYYY-MM`), elle est ponctuelle : elle n'apparaît que sur ce mois, et son mois ne peut plus être modifié.

Le `ratio` d'une catégorie est son total divisé par le total du mois hors catégorie « Obligatoire », entre 0 et 1, non arrondi (l'arrondi du pourcentage est fait par le client). La catégorie « Obligatoire » a toujours un `ratio` de 0, et un mois sans dépense donne 0 pour toutes les catégories.

Les erreurs ont toutes la forme `{ "message": "..." }`. Le détail complet est dans [`openapi.yaml`](openapi.yaml).

## Tests

```bash
# API (demande PostgreSQL : docker compose up -d --wait db)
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
npm test              # construit le client web, puis lance l'API et Caddy
```

En local, les e2e utilisent le service Docker `api-e2e` (port 3100) et sa propre base, `db-e2e`, séparée de la base de développement. Ils tournent sur le build web servi par Caddy, CSP active, ce qui demande Docker. Détails dans le [Wiki](https://github.com/Koruji/COIN_BINDER/wiki/Tests-e2e).

Sans Rust en local, les tests de l'API se lancent avec `docker compose run --rm api cargo test`.

La CI ([`.github/workflows`](.github/workflows)) exécute ces vérifications sur chaque pull request.

## Licence

© 2026 COTTIN Jade. Tous droits réservés. Voir [`LICENSE`](LICENSE).