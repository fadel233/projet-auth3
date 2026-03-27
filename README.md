# ProjetAuth3 — Authentification Multi-Facteurs (MFA) en 3 Etapes

## Description du projet

ProjetAuth3 est un systeme d'authentification securise base sur **3 facteurs d'authentification (MFA)** :

| Etape | Facteur | Description |
|-------|---------|-------------|
| 1 | **Mot de passe** | L'utilisateur se connecte avec son email et mot de passe (hashe avec bcrypt) |
| 2 | **Code OTP par SMS** | Un code a 6 chiffres est envoye par SMS via Twilio, valide pendant 5 minutes |
| 3 | **Schema de securite** | L'utilisateur trace un schema sur une grille 3x3 (similaire au deverrouillage Android) |

Chaque etape genere un **token JWT** contenant le niveau MFA atteint. L'acces au tableau de bord n'est autorise qu'apres validation des 3 etapes.

### Flux d'authentification

```
[Login email/mdp] → JWT step=1 → [Saisie OTP SMS] → JWT step=2 → [Schema grille] → JWT step=3 → [Tableau de bord]
```

### Flux d'inscription

```
[Infos utilisateur (username, email, telephone, mot de passe)] → [Dessin du schema secret] → Compte cree
```

---

## Stack technique

| Composant | Technologie |
|-----------|-------------|
| Backend | Node.js + Express.js |
| Base de donnees | MySQL 8.0 |
| ORM | Sequelize |
| Authentification | JWT (jsonwebtoken) |
| Hashage | bcrypt (mot de passe + schema) |
| Envoi SMS | Twilio |
| Logging | Winston (console + fichiers) |
| Frontend | HTML/CSS/JS vanilla |

---

## Prerequis

Avant de commencer, assurez-vous d'avoir installe :

- **Docker Desktop** — [https://www.docker.com/products/docker-desktop/](https://www.docker.com/products/docker-desktop/)
- **Git** — [https://git-scm.com](https://git-scm.com)
- **Un compte Twilio** — [https://www.twilio.com](https://www.twilio.com) (pour l'envoi de SMS OTP)



### Verifier les prerequis

```bash
docker --version          # v20.x ou superieur
docker-compose --version  # v2.x ou superieur
git --version
```

---

## Installation

### 1. Cloner le projet

```bash
git clone https://github.com/fadel233/projet-auth3.git
cd projet-auth3
```

### 2. Configurer les variables d'environnement

Copiez le fichier template et remplissez-le avec vos valeurs :

```bash
cp .env.example .env
```

Editez le fichier `.env` en renseignant uniquement vos credentials Twilio (le reste fonctionne avec les valeurs par defaut) :

```env
# TWILIO (SMS OTP) — seules valeurs a modifier obligatoirement
TWILIO_ACCOUNT_SID=votre_account_sid
TWILIO_AUTH_TOKEN=votre_auth_token
TWILIO_PHONE_NUMBER=+1xxxxxxxxxx
```

> **Note :** Les parametres de base de donnees (DB_HOST, DB_PORT, etc.) sont geres automatiquement par Docker Compose. Vous n'avez pas besoin de les modifier.

#### Configuration Twilio

1. Creez un compte sur [https://www.twilio.com](https://www.twilio.com)
2. Recuperez votre **Account SID** et **Auth Token** dans la console Twilio
3. Obtenez un **numero de telephone** Twilio (avec capacite SMS)
4. Renseignez ces 3 valeurs dans le `.env`

> **Important :** En mode trial Twilio, vous ne pouvez envoyer des SMS qu'aux numeros verifies dans votre console Twilio.

---

### 3. Lancer le projet

```bash
docker-compose up --build -d
```

Cela demarre **3 conteneurs** :

| Conteneur | Service | URL d'acces |
|-----------|---------|-------------|
| mfa-app | Application Node.js | http://localhost:3000 |
| mfa-phpmyadmin | phpMyAdmin | http://localhost:8080 |
| mfa-mysql | MySQL 8.0 | localhost:3307 (connexion BDD) |

- **phpMyAdmin** : connexion automatique (root / sans mot de passe)
- La base `projet-auth3` et les tables sont creees automatiquement
- Les logs sont persistes dans le dossier `./logs`

**Commandes utiles :**

```bash
docker-compose up --build -d   # Demarrer la stack
docker-compose ps              # Voir l'etat des conteneurs
docker-compose logs -f app     # Voir les logs de l'app en live
docker-compose down            # Arreter tout
docker-compose down -v         # Arreter + supprimer les donnees MySQL
```

### Verifier que tout fonctionne

1. Ouvrez **http://localhost:3000** dans votre navigateur
2. Vous serez redirige vers la page de connexion (`/auth/login`)
3. Cliquez sur "Creer un compte" pour vous inscrire
4. Accedez a **http://localhost:8080** pour voir la base de donnees dans phpMyAdmin

---

## Structure du projet

```
projet-auth3/
├── config/
│   └── config.js              # Configuration centralisee (DB, JWT, OTP, Twilio, bcrypt)
├── controllers/
│   ├── authController.js      # Logique d'authentification (login, register, OTP, schema)
│   └── homeController.js      # Tableau de bord, logs, logout
├── middlewares/
│   ├── authMiddleware.js      # Verification JWT + controle des etapes MFA
│   └── logMiddleware.js       # Middleware de logging HTTP
├── models/
│   ├── index.js               # Instance Sequelize (connexion MySQL)
│   ├── User.js                # Modele Sequelize — table users
│   ├── OtpCode.js             # Modele Sequelize — table otp_codes
│   └── userModel.js           # Couche d'acces aux donnees (CRUD users + OTP)
├── routes/
│   ├── authRoutes.js          # Routes /auth/* (login, register, verify-otp, verify-schema)
│   └── homeRoutes.js          # Routes / et /home/* (dashboard, logs, logout)
├── services/
│   ├── authService.js         # Verification des credentials, hashage, creation d'utilisateur
│   ├── otpService.js          # Generation, envoi SMS (Twilio) et verification des OTP
│   ├── schemaService.js       # Normalisation, hashage et verification du schema
│   └── logService.js          # Configuration Winston (console + fichiers de logs)
├── views/
│   ├── login.html             # Page de connexion (etape 1)
│   ├── otp.html               # Page de saisie du code OTP (etape 2)
│   ├── schema.html            # Page du schema de securite (etape 3)
│   ├── register.html          # Page d'inscription (2 etapes : infos + schema)
│   ├── home.html              # Tableau de bord (acces apres MFA complete)
│   └── logs.html              # Visualisation des logs serveur
├── logs/
│   ├── app.log                # Logs applicatifs (info, warn, error)
│   └── error.log              # Logs d'erreurs uniquement
├── tests/
│   ├── unit/
│   │   ├── authService.test.js    # Tests unitaires — authService
│   │   ├── schemaService.test.js  # Tests unitaires — schemaService
│   │   ├── otpService.test.js     # Tests unitaires — otpService
│   │   └── authMiddleware.test.js # Tests unitaires — middleware JWT/MFA
│   └── integration/
│       └── auth.test.js           # Tests d'integration — routes API
├── .env.example               # Template des variables d'environnement
├── .gitignore                 # Fichiers exclus du versionning
├── .dockerignore              # Fichiers exclus du build Docker
├── Dockerfile                 # Image Docker de l'application Node.js
├── docker-compose.yml         # Orchestration : App + MySQL + phpMyAdmin
├── package.json               # Dependances et scripts npm
└── index.js                   # Point d'entree de l'application
```

---

## Routes API

### Routes publiques (sans authentification)

| Methode | Route | Description |
|---------|-------|-------------|
| GET | `/auth/login` | Page de connexion |
| GET | `/auth/register` | Page d'inscription |
| POST | `/auth/login` | Authentifier email + mot de passe (etape 1) |
| POST | `/auth/register` | Creer un nouveau compte |

### Routes protegees par JWT

| Methode | Route | Etape MFA requise | Description |
|---------|-------|--------------------|-------------|
| GET | `/auth/otp` | — | Page de saisie OTP |
| GET | `/auth/schema` | — | Page du schema |
| POST | `/auth/verify-otp` | Etape 1 | Verifier le code OTP (etape 2) |
| POST | `/auth/verify-schema` | Etape 2 | Verifier le schema (etape 3) |
| GET | `/home` | — | Tableau de bord (verification cote client) |
| GET | `/home/info` | Etape 3 | Infos de l'utilisateur connecte |
| POST | `/home/operation` | Etape 3 | Executer une operation protegee |
| GET | `/home/logs` | Etape 3 | Recuperer les 30 derniers logs |
| POST | `/auth/logout` | Etape 3 | Deconnexion |

---

## Schema de la base de donnees

### Table `users`

| Colonne | Type | Description |
|---------|------|-------------|
| id | INT (PK, auto-increment) | Identifiant unique |
| username | VARCHAR(50), UNIQUE | Nom d'utilisateur |
| email | VARCHAR(100), UNIQUE | Adresse email |
| phone | VARCHAR(20) | Numero de telephone (pour OTP SMS) |
| password_hash | VARCHAR(255) | Mot de passe hashe (bcrypt) |
| schema_hash | VARCHAR(255) | Schema de securite hashe (bcrypt) |
| created_at | DATETIME | Date de creation |

### Table `otp_codes`

| Colonne | Type | Description |
|---------|------|-------------|
| id | INT (PK, auto-increment) | Identifiant unique |
| user_id | INT (FK → users.id) | Reference vers l'utilisateur |
| code | VARCHAR(10) | Code OTP a 6 chiffres |
| expires_at | DATETIME | Date d'expiration du code |
| used | TINYINT (default 0) | 0 = valide, 1 = utilise/expire |
| created_at | DATETIME | Date de creation |

---

## Securite

### Mesures implementees

- **Hashage bcrypt** (salt rounds = 12) pour les mots de passe et schemas
- **JWT avec expiration** (30 minutes par defaut)
- **Controle d'etapes MFA** : chaque route verifie que l'etape MFA requise est atteinte dans le token
- **Invalidation des anciens OTP** : a chaque nouvel envoi, les OTP precedents sont marques comme utilises
- **Generation securisee des OTP** via `crypto.randomInt()` (CSPRNG)
- **Logging structure** (Winston) : toutes les tentatives de connexion, echecs et erreurs sont tracees
- **Validation des entrees** : username (regex), email, mot de passe (min 8 caracteres), schema (min 4 points)

---

## Logs

Les logs sont geres par Winston et ecrits dans 2 fichiers :

- `logs/app.log` — Tous les logs (info, warn, error) en format JSON
- `logs/error.log` — Erreurs uniquement

Les fichiers de logs ont une rotation automatique (5 Mo max, 3 fichiers conserves).

### Consulter les logs

- **Via l'interface web** : connectez-vous puis cliquez sur "Voir les logs du serveur"
- **Via le terminal** :
  ```bash
  # Derniers logs
  tail -f logs/app.log

  # Erreurs uniquement
  tail -f logs/error.log
  ```

---

## Tests

Le projet dispose de **60 tests automatises** (unitaires + integration) avec le framework **Jest** et **Supertest**.

### Prerequis pour les tests

- **Node.js v18+** installe localement — [https://nodejs.org](https://nodejs.org)
- Installer les dependances (y compris les devDependencies) :

```bash
npm install
```

> **Note :** Les tests ne necessitent pas Docker ni MySQL. Toutes les dependances externes (base de donnees, Twilio) sont mockees.

### Lancer les tests

```bash
npm test                # Lancer tous les tests
npm run test:coverage   # Lancer les tests + rapport de couverture
```

### Suites de tests

| Suite | Fichier | Description |
|-------|---------|-------------|
| authService | `tests/unit/authService.test.js` | Hashage mot de passe, verification des credentials, inscription |
| schemaService | `tests/unit/schemaService.test.js` | Normalisation, hashage et verification du schema 3x3 |
| otpService | `tests/unit/otpService.test.js` | Generation OTP, envoi SMS, verification du code |
| authMiddleware | `tests/unit/authMiddleware.test.js` | Verification JWT, controle des etapes MFA, tokens invalides/expires |
| Integration API | `tests/integration/auth.test.js` | Routes /auth/login, register, verify-otp, verify-schema, /home/* |

### Resultats

```
Test Suites: 5 passed, 5 total
Tests:       60 passed, 60 total
```

### Couverture de code

| Module | Statements | Branches | Functions | Lines |
|--------|-----------|----------|-----------|-------|
| config | 100% | 54% | 100% | 100% |
| controllers | 75% | 86% | 50% | 77% |
| middlewares | 97% | 88% | 100% | 97% |
| routes | 96% | 100% | — | 100% |
| services | 97% | 100% | 100% | 97% |
| **Global** | **87%** | **80%** | **70%** | **89%** |

---

## Scripts disponibles

| Commande | Description |
|----------|-------------|
| `npm start` | Demarrer le serveur en mode production |
| `npm run dev` | Demarrer avec nodemon (rechargement automatique) |
| `npm test` | Lancer les tests (Jest) |
| `npm run test:coverage` | Lancer les tests avec rapport de couverture |

---

## Auteur

Fadel — [GitHub](https://github.com/fadel233)

---

## Licence

Ce projet est realise dans le cadre d'un projet academique.
