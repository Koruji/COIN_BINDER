<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="shared/logo_light.svg">
    <source media="(prefers-color-scheme: light)" srcset="shared/logo_dark.svg">
    <img alt="Coin Binder" src="shared/logo_light.svg" width="351">
  </picture>
</p>

**COIN BINDER** est la solution de gestion de dépense par excellence. Elle combine portefeuille en solo ou bien en duo, et vous permet de saisir vos dépenses par catégories avec des statistiques de suivi.

Auteur : [@Koruji](https://github.com/Koruji)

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

```bash
docker compose up
```

Swagger UI est alors disponible sur [http://localhost:8080](http://localhost:8080).

## Endpoints

| Méthode | Route | Description |
|---|---|---|
| `GET` | `/categories?month=YYYY-MM` | Liste des catégories avec leur total et leur proportion sur le mois |
| `POST` | `/categories` | Crée une catégorie |
| `GET` `PUT` `DELETE` | `/categories/{id}` | Lit, modifie, supprime une catégorie |
| `GET` | `/categories/{id}/expenses` | Dépenses d'une catégorie, tous mois confondus |
| `POST` | `/categories/expenses` | Crée une dépense |
| `GET` `PUT` `DELETE` | `/categories/expenses/{id}` | Lit, modifie, supprime une dépense |
| `GET` | `/summary?month=YYYY-MM` | Totaux du mois, avec et sans les dépenses obligatoires |

Le nom d'une catégorie fait de 1 à 30 caractères, les espaces au début et à la fin étant retirés. Il est unique par utilisateur, sans tenir compte des majuscules. À la création comme au renommage, un nom vide ou trop long renvoie une erreur `400`, et un nom déjà utilisé une erreur `409`.

Les erreurs ont toutes la forme `{ "message": "..." }`. Le détail complet est dans [`openapi.yaml`](openapi.yaml).

## Totaux du mois

Tous les totaux et les proportions sont calculés par l'API ; l'application les affiche sans les recalculer. Le paramètre `month` est obligatoire : absent ou mal formé, il renvoie une erreur `400`.

`GET /categories?month=2026-11` renvoie toutes les catégories. `amount` est le total du mois en centimes, et `ratio` la part de la catégorie, entre 0 et 1, dans le total hors Obligatoire. `ratio` vaut 0 pour Obligatoire ou si ce total est nul.

`GET /summary?month=2026-11` renvoie les totaux globaux :

```json
{ "month": "2026-11", "expenses": 87921, "categories_expenses": 51021 }
```

| Champ | Contenu | Affichage |
|---|---|---|
| `expenses` | Toutes les dépenses du mois | En-tête |
| `categories_expenses` | Les dépenses du mois hors Obligatoire | Carte « Catégories » |

Un mois sans dépense n'est pas une erreur : les totaux valent 0, les catégories restent listées et leur liste de dépenses est vide.

La liste des dépenses reste fournie par `GET /categories/{id}/expenses`, qui renvoie un tableau de tous les mois. L'application le filtre sur le mois affiché. Après un ajout ou une suppression, elle recharge les totaux.

## Dépenses

### Règles de l'API

Une dépense est créée avec les champs suivants, tous obligatoires :

```json
{ "category_id": 1, "month": "2026-11", "label": "Courses", "amount": 8900 }
```

| Champ | Règle | Message d'erreur |
|---|---|---|
| `category_id` | Catégorie existante de l'utilisateur | `Catégorie inconnue` |
| `month` | Format `YYYY-MM` | `Le mois doit être au format YYYY-MM` |
| `label` | Non vide, les espaces au début et à la fin étant retirés | `Le libellé est obligatoire` |
| `amount` | Entier en **centimes**, supérieur à 0 (`8900` = 89,00 €) | `Le montant saisi doit être supérieur à 0.` |

Une règle non respectée renvoie une erreur `400` et aucune dépense n'est créée. À la modification, les règles du libellé, du montant et de la catégorie s'appliquent aussi. `category_id` y est facultatif, et le mois n'est pas modifiable.

Les montants sont des entiers dans l'API comme dans la base. Dans la liste des catégories, `amount` porte sur le mois demandé. Les routes de lecture, de création et de modification d'une catégorie renvoient quant à elles le cumul de tous les mois.

### Dans l'application

Le bouton **Gérer les dépenses** d'une catégorie ouvre le détail du mois affiché : nombre de dépenses, total et liste.

- **Ajouter** : saisir un libellé et un montant. La dépense est enregistrée dans la catégorie, pour le mois affiché, et la liste est mise à jour.
- **Supprimer** : l'icône corbeille demande une confirmation avant la suppression.
- **Déplacer** : l'icône en forme de flèches est affichée, mais n'a pas encore d'action.

Le montant se saisit avec une virgule ou un point, avec ou sans le symbole `€` : `89`, `89€` et `89,00` enregistrent tous 89,00 €. L'application refuse la saisie, sans appeler l'API, dans les cas suivants :

| Saisie | Message |
|---|---|
| Libellé vide | `Le libellé est obligatoire` |
| Montant vide, nul ou négatif | `Le montant saisi doit être supérieur à 0.` |
| Plus de 2 chiffres après la virgule (`89,999`) | `Le montant ne doit pas avoir plus de 2 chiffres après la virgule.` |
| Autre saisie non reconnue (`abc`, `1 000`) | `Le montant saisi n'est pas valide.` |

Les erreurs renvoyées par l'API sont affichées sous le formulaire, ou dans la fenêtre de confirmation pour une suppression.

### Supprimer une catégorie

Dans **Gérer les catégories**, une catégorie sans aucune dépense est supprimée directement. Sinon, l'application propose de déplacer ses dépenses vers Obligatoire ou de les supprimer. La croix de la fenêtre annule. Le choix porte sur les dépenses de **tous les mois** : un message de prévention le signale quand certaines sont hors du mois affiché.

Les icônes de cet écran viennent de [Bootstrap Icons](https://icons.getbootstrap.com) (paquet `bootstrap-icons`).

## Chargements

Pendant les attentes, l'application anime la pièce [`shared/coin-loader.gif`](shared/coin-loader.gif), copiée dans `client/assets/images`.

Un chargement de moins d'une seconde n'affiche aucun indicateur, pour éviter les sauts à l'écran : au changement de mois, les cartes précédentes restent affichées, non cliquables, jusqu'à l'arrivée des nouvelles. Au-delà d'une seconde, les affichages ci-dessous apparaissent (hors logo de lancement, immédiat). Sur l'accueil, le squelette et la pastille restent au moins 0,6 s. Ces durées sont réglées dans [`useDelayedFlag.ts`](client/src/hooks/useDelayedFlag.ts).

| Situation | Affichage |
|---|---|
| Lancement, pendant le chargement des polices | Logo centré |
| Premier chargement et changement de mois | Cartes en squelette et pastille « Chargement… » en haut de l'écran |
| Rechargement après un ajout, une suppression ou un déplacement | Données conservées et pastille « Mise à jour… » |
| Ajout d'une dépense ou d'une catégorie | Ligne en pointillés avec le nom saisi et « Ajout… » |
| Confirmation de suppression d'une dépense | Bouton « Suppression… » |
| Suppression d'une catégorie vide | « Suppression… » sur la ligne concernée |
| Catégorie avec dépenses : déplacer ou supprimer | « Déplacement… » ou « Suppression… » dans le bouton choisi |

## Erreurs

Les messages sont construits dans [`errors.ts`](client/src/utils/errors.ts) : la cause, puis un conseil. Chaque requête est abandonnée après 10 s sans réponse ([`request.ts`](client/src/api/request.ts)).

| Cause | Message |
|---|---|
| Serveur injoignable | Impossible de joindre le serveur. Vérifie ta connexion puis réessaie. |
| Pas de réponse en 10 s | Le serveur met trop de temps à répondre. |
| Erreur interne | Le serveur a rencontré un problème. Réessaie dans quelques instants. |
| Élément introuvable | Cet élément n’existe plus. Actualise pour voir les données à jour. |
| Saisie refusée (nom déjà pris, montant invalide…) | Message de l'API, sans bouton de relance |

Après un délai dépassé, l'action a pu être enregistrée : l'application recharge les données, annonce un résultat « non confirmé » et demande de vérifier la liste avant de réessayer. Pour un élément introuvable, « Réessayer » devient « Actualiser ».

| Situation | Affichage |
|---|---|
| Premier chargement ou changement de mois impossible | Classeur « Données indisponibles » avec « Réessayer » |
| Rechargement impossible après une modification | Données conservées et pastille rouge « Mise à jour impossible » |
| Ajout d'une dépense impossible | Message et bouton d'ajout transformé en relance, saisie conservée |
| Suppression d'une dépense impossible | Message dans la confirmation et bouton « Réessayer » |
| Ajout d'une catégorie impossible | Ligne en échec avec « Réessayer » |
| Suppression d'une catégorie vide impossible | « Échec · Réessayer » sur la ligne |
| Déplacement ou suppression d'une catégorie impossible | Message et « Réessayer » sur le bouton choisi |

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
```

La CI ([`.github/workflows`](.github/workflows)) exécute ces vérifications sur chaque pull request.
