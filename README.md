# CloudOps Manager

## Description

CloudOps Manager est une plateforme web de gestion et de supervision des ressources cloud.

L'application permet :

- La gestion des projets
- La gestion des équipes
- La gestion des serveurs VPS/VM
- La gestion des applications déployées
- Le monitoring CPU/RAM
- La gestion des alertes et des incidents
- La visualisation d'un tableau de bord global

## Réalisé par

- Nouha Ben Mabrouk
- Takwa Ben Hamida

## Technologies utilisées

### Frontend

- Next.js
- TypeScript
- App Router

### Backend

- NestJS
- TypeScript
- Swagger

### Base de données

- PostgreSQL
- Prisma ORM

### Sécurité

- JWT
- Guards
- Contrôle d'accès basé sur les rôles (RBAC)

### Infrastructure

- Docker
- Docker Compose

---

## Structure du projet

```text
cloudops-manager/
│
├── backend/
├── frontend/
├── .gitignore
├── .env.prod.example
├── docker-compose.yml
├── docker-compose.prod.yml
└── README.md
```

---

## Déploiement en production

### Prérequis

Avant de commencer, assurez-vous d'avoir installé :

- Docker
- Docker Compose
- Git

### Configuration des variables d'environnement

Copier le fichier d'exemple :

```bash
cp .env.prod.example .env.prod
```

Sous Windows PowerShell :

```powershell
Copy-Item .env.prod.example .env.prod
```

Modifier le fichier `.env.prod` et configurer les variables nécessaires, notamment :

- `POSTGRES_USER`
- `POSTGRES_PASSWORD`
- `POSTGRES_DB`
- `JWT_SECRET`
- `FRONTEND_URL`
- `NEXT_PUBLIC_API_URL`

**Important :**

- Utiliser un secret JWT sécurisé en production.
- Le fichier `.env.prod` contient des informations sensibles et ne doit jamais être ajouté à Git.
- Ajouter `.env.prod` au fichier `.gitignore`.

### Démarrage des services

Construire les images Docker et démarrer les conteneurs :

```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
```

### Vérification des conteneurs

Vérifier l'état des services :

```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml ps
```

Les services **PostgreSQL** et **Backend** doivent être en état `healthy`, si des healthchecks sont configurés.

### Accès à l'application

Une fois les services démarrés, l'application est accessible via :

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| Backend | http://localhost:3001 |
| Documentation Swagger | http://localhost:3001/api |

### Arrêt des services

Pour arrêter les conteneurs :

```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml down
```

### Persistance des données

Les données PostgreSQL sont conservées dans le volume Docker `postgres_prod_data` lors de l'arrêt des conteneurs sans l'option `-v`.

Cela permet de conserver les données de la base PostgreSQL même après l'arrêt ou le redémarrage des services.