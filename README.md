# Lumen (v1)

**Lumen** est une application web progressive (PWA) personnelle de lecture calme, de veille vérifiée, de dossiers longs et de parcours de cours.

Elle ne promet jamais une « vérité absolue » : son objectif est la **traçabilité de preuve**, la **transparence méthodologique** et le **signalement explicite des zones grises**, sans fil infini ni notifications anxiogènes.

## Statut actuel

**Phase 1 — Contrat de vérification & modèle conceptuel de données (v1)**

- Les 3 tiroirs distincts (`digest_flash`, `dossier_long`, `parcours_cours`) sont modélisés avec leurs invariants propres.
- Le contrat des 3 surlignages automatiques (`fait_conteste`, `cadre_manquant`, `cadrage_rhetorique`) et des états vides transparents est verrouillé.
- Le schéma JSON Draft 2020-12, un jeu témoin réaliste et un validateur Python (bibliothèque standard, sans dépendance externe) sont en place.
- Le prototype PWA V1 sera construit après arbitrage des quelques points ouverts documentés dans [docs/modele_donnees.md](docs/modele_donnees.md).

## Arborescence

- [AGENT.md](AGENT.md) — Directives éditoriales, produit et techniques pour l'agent Lumen.
- [cahier_des_charges_lumen.md](cahier_des_charges_lumen.md) — Cahier des charges fonctionnel consolidé (Blocs A, B, C, D).
- [docs/contrat_surlignages.md](docs/contrat_surlignages.md) — Contrat normatif des 3 catégories de surlignages automatiques, interdictions et états vides.
- [docs/modele_donnees.md](docs/modele_donnees.md) — Modèle conceptuel des données v1, diagramme ER, contrat d'export JSON/Markdown et arbitrages ouverts.
- [schema/lumen.schema.json](schema/lumen.schema.json) — JSON Schema Draft 2020-12 des entités Lumen v1.
- [schema/examples/sample_bundle.json](schema/examples/sample_bundle.json) — Jeu de données témoin couvrant les 3 tiroirs, les états vides, un conflit de sources et les 3 canaux de mise à jour.
- [scripts/validate_model.py](scripts/validate_model.py) — Validateur des invariants métier avec tests négatifs intégrés.

## Vérification

Depuis la racine du dépôt (Python 3.12+, bibliothèque standard uniquement) :

```bash
python3 scripts/validate_model.py --run-tests
```

Cette commande vérifie la validité structurelle du schéma JSON, contrôle tous les invariants métier sur `schema/examples/sample_bundle.json`, puis exécute une suite de tests négatifs confirmant que les violations critiques sont rejetées.
