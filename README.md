# TaskFlow

A full-stack task and project management application built with Angular,
TypeScript, Java, Spring Boot and PostgreSQL.

TaskFlow demonstrates enterprise-style application architecture, REST API
development, authentication, authorization, relational database design,
automated testing, containerization and continuous integration.

## Features

- User registration, login and logout.
- JWT authentication and BCrypt password hashing.
- USER and ADMIN role-based authorization.
- Private tasks and projects scoped to their authenticated owner.
- Task and project creation, viewing, editing and deletion.
- Task assignment to projects.
- Task priorities, statuses and due dates.
- Server-side task search, filtering, sorting and pagination.
- Project completion tracking.
- Dashboard statistics and overdue task tracking.
- Responsive Angular Material interface.
- Interactive Swagger/OpenAPI documentation.
- Optional sample data generated through the REST API.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | Angular 22.3, TypeScript 6, Angular Material, RxJS, HTML, CSS |
| Backend | Java 21, Spring Boot 4.2, Spring Security, Spring Data JPA, Hibernate |
| Database | PostgreSQL 17, Flyway |
| API | REST, JSON, Jakarta Bean Validation, Springdoc OpenAPI 3.2.1 |
| Testing | JUnit Jupiter, Mockito, Spring Boot Test, Testcontainers, Angular TestBed, Vitest, Playwright |
| DevOps | Docker, Docker Compose, Nginx, Maven Wrapper, npm, Git, GitHub Actions |
| Security scanning | npm audit, Trivy |

## System Architecture

```mermaid
flowchart LR
    U[User Browser] --> N[Nginx / Angular Frontend]
    N -->|REST / JSON / JWT| C[Spring Boot Controllers]
    C --> S[Service Layer]
    S --> R[Spring Data JPA Repositories]
    R --> P[(PostgreSQL)]
    F[Flyway] --> P
    A[Spring Security] --> C
```

The Angular frontend communicates with the Spring Boot backend through
REST endpoints. Controllers validate incoming requests and delegate
business logic to services. Services use repositories to access PostgreSQL
and DTOs to exchange data with the frontend.

In Docker Compose, Nginx serves the Angular production build and proxies
API requests to the backend. Only the frontend port is published to the
host. The backend and database communicate using Docker networks.

## Database Design

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : assigned
    USERS ||--o{ PROJECTS : owns
    USERS ||--o{ TASKS : owns
    PROJECTS o|--o{ TASKS : contains

    USERS {
        bigint id PK
        varchar full_name
        varchar email UK
        varchar password_hash
        boolean enabled
        timestamptz created_at
        timestamptz updated_at
    }

    ROLES {
        bigint id PK
        varchar name UK
    }

    USER_ROLES {
        bigint user_id PK, FK
        bigint role_id PK, FK
    }

    PROJECTS {
        bigint id PK
        bigint owner_id FK
        varchar name
        text description
        timestamptz created_at
        timestamptz updated_at
    }

    TASKS {
        bigint id PK
        bigint owner_id FK
        bigint project_id FK
        varchar title
        text description
        varchar status
        varchar priority
        date due_date
        timestamptz created_at
        timestamptz updated_at
    }
```

### Design Decisions

- A user can own multiple projects and tasks.
- A task may optionally belong to a project.
- Users and roles have a many-to-many relationship implemented through
  a junction table.
- Every task and project has a required owner.
- Foreign keys enforce relational integrity.
- Removing a project leaves its tasks unassigned rather than deleting them.
- Database constraints protect required fields and valid task statuses
  and priorities.
- Indexes support ownership, project assignment, status, priority and
  due-date queries.
- Flyway manages version-controlled schema changes.
- Hibernate validates the schema rather than automatically modifying it.

## Repository Structure

```text
angular-task-management/
|-- .github/
|   `-- workflows/
|       `-- ci.yml
|-- backend/
|   |-- src/
|   |   |-- main/
|   |   |   |-- java/com/taskflow/backend/
|   |   |   |   |-- config/
|   |   |   |   |-- controller/
|   |   |   |   |-- dto/
|   |   |   |   |-- entity/
|   |   |   |   |-- exception/
|   |   |   |   |-- mapper/
|   |   |   |   |-- repository/
|   |   |   |   `-- service/
|   |   |   `-- resources/
|   |   |       `-- db/migration/
|   |   `-- test/
|   |-- Dockerfile
|   |-- pom.xml
|   |-- mvnw
|   `-- mvnw.cmd
|-- frontend/
|   |-- src/app/
|   |   |-- core/
|   |   |-- features/
|   |   `-- app.routes.ts
|   |-- e2e/
|   |-- scripts/
|   |-- Dockerfile
|   |-- nginx.conf
|   |-- package.json
|   `-- playwright.config.ts
|-- scripts/
|   `-- seed-demo.mjs
|-- .env.example
|-- .gitignore
|-- compose.yaml
`-- README.md
```

## Prerequisites

For Docker-based execution:

- Git
- Docker Desktop or Docker Engine with Docker Compose

For native development and automated testing:

- Node.js 24 and npm
- Java 21
- Docker available for PostgreSQL and Testcontainers

The Maven Wrapper downloads the required Maven version automatically.

## Installation

Clone the repository:

```bash
git clone https://github.com/RobJorge78/angular-task-management.git
cd angular-task-management
```

### Environment Configuration

Create a local `.env` file using `.env.example`.

On Windows PowerShell, generate unique database and JWT credentials:

```powershell
if (-not (Test-Path .env)) {
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()

    try {
        $dbBytes = New-Object byte[] 24
        $jwtBytes = New-Object byte[] 32

        $rng.GetBytes($dbBytes)
        $rng.GetBytes($jwtBytes)
    }
    finally {
        $rng.Dispose()
    }

    $dbPassword = -join ($dbBytes | ForEach-Object {
        $_.ToString("x2")
    })

    $jwtSecret = [Convert]::ToBase64String($jwtBytes)

    (Get-Content .env.example -Raw).
        Replace("REPLACE_WITH_GENERATED_PASSWORD", $dbPassword).
        Replace("REPLACE_WITH_GENERATED_BASE64_SECRET", $jwtSecret) |
        Set-Content -Encoding ASCII .env
}
```

On Linux or macOS with OpenSSL:

```bash
if [ ! -f .env ]; then
  db_password="$(openssl rand -hex 24)"
  jwt_secret="$(openssl rand -base64 32)"

  sed \
    -e "s|REPLACE_WITH_GENERATED_PASSWORD|$db_password|g" \
    -e "s|REPLACE_WITH_GENERATED_BASE64_SECRET|$jwt_secret|g" \
    .env.example > .env
fi
```

| Variable | Purpose |
| --- | --- |
| POSTGRES_DB | PostgreSQL database name |
| POSTGRES_USER | Database username |
| POSTGRES_PASSWORD | Generated database password |
| POSTGRES_PORT | Local development database port, default 5433 |
| JWT_SECRET | Base64-encoded signing secret of at least 32 random bytes |
| APP_PORT | Docker frontend host port, default 4200 |

Do not commit `.env` or reuse its secrets in unrelated environments.

## Run with Docker Compose

From the repository root:

```bash
docker compose up -d --build --wait
docker compose ps
```

Open:

- Application: http://localhost:4200
- Swagger UI: http://localhost:4200/swagger-ui/index.html
- OpenAPI JSON: http://localhost:4200/v3/api-docs
- Frontend health: http://localhost:4200/healthz

Adjust these addresses if APP_PORT is changed.

Register a new user using the application.

To stop the application while preserving database data:

```bash
docker compose down
```

Database data is stored in a named Docker volume. Do not use
`docker compose down -v` unless you intentionally want to delete that data.

## Optional Demo Data

With the application running, execute:

```bash
node scripts/seed-demo.mjs
```

Node.js is required for this optional script.

The script creates a new local demo account, two projects and eight
tasks with different statuses, priorities and due dates. It prints
generated login credentials to the local terminal.

If using a different frontend port:

```bash
node scripts/seed-demo.mjs http://localhost:4300
```

Each execution creates a separate demo account. Demo data is not
automatically inserted into a production database.

## Native Development

These instructions use Windows PowerShell. Stop the Compose application
first if it is occupying port 4200.

From the repository root, create a separate development PostgreSQL
container on the first run:

```powershell
$config = Get-Content .env -Raw | ConvertFrom-StringData

docker run -d --name taskflow-dev-postgres `
    -e "POSTGRES_DB=$($config.POSTGRES_DB)" `
    -e "POSTGRES_USER=$($config.POSTGRES_USER)" `
    -e "POSTGRES_PASSWORD=$($config.POSTGRES_PASSWORD)" `
    -p "127.0.0.1:$($config.POSTGRES_PORT):5432" `
    -v taskflow_dev_data:/var/lib/postgresql/data `
    postgres:17
```

On subsequent runs:

```powershell
docker start taskflow-dev-postgres
```

Start the backend in one terminal:

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

Start the frontend in another terminal from the repository root:

```powershell
cd frontend
npm.cmd ci
npm.cmd start
```

Local addresses:

- Angular interface: http://localhost:4200
- Spring Boot backend: http://localhost:8080
- Backend health: http://localhost:8080/actuator/health
- Backend Swagger: http://localhost:8080/swagger-ui/index.html

Angular's development proxy forwards relative API requests to Spring
Boot on port 8080.

## REST API

All protected requests require a valid Bearer access token.

| Method | Endpoint | Access |
| --- | --- | --- |
| POST | /api/auth/register | Public |
| POST | /api/auth/login | Public |
| GET | /api/tasks | Authenticated owner |
| GET | /api/tasks/search | Authenticated owner |
| GET | /api/tasks/{id} | Authenticated owner |
| POST | /api/tasks | Authenticated user |
| PUT | /api/tasks/{id} | Authenticated owner |
| DELETE | /api/tasks/{id} | Authenticated owner |
| GET | /api/projects | Authenticated owner |
| GET | /api/projects/{id} | Authenticated owner |
| POST | /api/projects | Authenticated user |
| PUT | /api/projects/{id} | Authenticated owner |
| DELETE | /api/projects/{id} | Authenticated owner |
| GET | /api/dashboard/summary | Authenticated user |
| GET | /api/admin/summary | Administrator |

### Task Search

The search endpoint supports:

- search
- status
- priority
- projectId
- unassigned
- sortBy
- direction
- page
- size

Example:

```text
GET /api/tasks/search?status=TODO&priority=HIGH&page=0&size=10&sortBy=createdAt&direction=desc
```

Task status values: TODO, IN_PROGRESS, COMPLETED.

Task priority values: LOW, MEDIUM, HIGH.

The backend performs pagination and filtering while restricting results
to the authenticated user's data.

### API Responses

Important HTTP status codes include:

- 200 OK: successful retrieval or update.
- 201 Created: successful resource creation.
- 204 No Content: successful deletion.
- 400 Bad Request: invalid inputs.
- 401 Unauthorized: missing or invalid authentication.
- 403 Forbidden: insufficient privileges.
- 404 Not Found: missing resources or resources belonging to another user.
- 409 Conflict: duplicate registration.

### Swagger Authentication

1. Open Swagger UI.
2. Execute POST /api/auth/login using an existing account.
3. Copy the accessToken from the response.
4. Select Authorize and enter the token.
5. Execute a protected endpoint.

The documentation is available without authentication, but protected API
operations still enforce authentication and authorization.

## Security

- BCrypt stores password hashes instead of plaintext passwords.
- Signed JWTs authenticate protected REST requests.
- JWTs expire after one hour.
- Angular route guards protect authenticated views.
- HTTP interceptors attach access tokens and handle unauthorized responses.
- Tokens are stored in memory rather than persistent browser storage.
- Backend authorization is enforced independently of frontend guards.
- Owner-scoped queries prevent access to another user's private records.
- Administrators can access aggregate administration statistics but
  cannot bypass private task and project ownership.
- Validation and centralized exception handling provide controlled errors.
- Real credentials and signing secrets are excluded from Git.
- PostgreSQL and Spring Boot are not directly exposed to the host in the
  Compose configuration.

## Automated Testing

The latest verified local test results are:

| Test suite | Passed |
| --- | ---: |
| Backend unit and integration tests | 140 |
| Angular unit and component tests | 131 |
| Playwright end-to-end tests | 6 |
| **Total** | **277** |

### Backend

Ensure Docker is running.

```powershell
cd backend
.\mvnw.cmd clean verify
```

On Linux or macOS:

```bash
cd backend
sh ./mvnw clean verify
```

Tests cover business logic, validation, REST APIs, JWT security,
authorization, database integration, dashboard behavior and Swagger.

Testcontainers creates an isolated PostgreSQL database, avoiding a
dependency on the regular development database.

### Frontend

```powershell
cd frontend
npm.cmd ci
npm.cmd test -- --watch=false
npm.cmd run build
```

Tests cover components, reactive forms, services, HTTP requests,
authentication, guards, interceptors and pagination.

### End-to-End

Stop any application occupying ports 4200 and 8080. Keep Docker running.

```powershell
cd frontend
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

The test runner creates a temporary PostgreSQL container and starts both
application services. Browser tests verify registration, login, task and
project management, filtering, pagination and user data isolation.

The temporary database is removed after the test run.

To inspect the Playwright report:

```powershell
npx.cmd playwright show-report
```

On Linux or macOS, use npm and npx instead of npm.cmd and npx.cmd.

## Performance Optimization

All application feature routes use Angular lazy loading.

Measured production-build initial bundle sizes:

| Metric | Before | After |
| --- | ---: | ---: |
| Initial bundle | 774.34 kB | 409.06 kB |
| Estimated transfer size | 170.09 kB | 102.61 kB |

The initial bundle size decreased by approximately 47.2%, bringing it below
the original 500 kB Angular warning budget.

These figures describe build output size, not measured application
response time.

## Continuous Integration

The GitHub Actions workflow is defined in `.github/workflows/ci.yml`.

It runs on pushes and pull requests targeting main and supports manual
execution.

The workflow contains four jobs:

1. Angular build, unit tests and npm dependency audit.
2. Spring Boot build, unit tests and PostgreSQL integration tests.
3. Playwright end-to-end browser tests.
4. Docker image builds, container health verification, API security
   checks and Trivy Java library vulnerability scanning.

The npm audit and Trivy scan are configured to fail on high-severity
or critical findings.

Temporary CI credentials are generated during execution. Test reports
are retained as GitHub Actions artifacts.

The workflow implements continuous integration, not continuous
deployment. No cloud deployment or automatic production release is
configured.

## Screenshots

To capture application screenshots:

1. Start the application using Docker Compose.
2. Register a user or run the optional demo-data script.
3. Capture the dashboard, tasks page, projects page and Swagger UI.
4. Store screenshots in `docs/screenshots/` if desired.

Do not include passwords, JWTs or private user data in screenshots.

## Technical Design and Trade-offs

- Standalone Angular components and lazy-loaded routing simplify
  frontend navigation and feature organization.
- Angular services, reactive forms, signals and RxJS separate
  interface behavior from API communication.
- DTOs and mappers prevent persistence entities from becoming the
  public API contract.
- Service-layer transactions define database operation boundaries.
- PostgreSQL and Flyway provide schema integrity and persistent
  relational storage.
- Owner-scoped service and repository operations provide data isolation.
- A layered monolithic architecture keeps the project maintainable
  without unnecessary microservices complexity.
- Docker Compose provides reproducible local execution.
- Testcontainers and Playwright exercise real database and browser
  behavior rather than relying exclusively on mocks.

## Known Limitations and Future Improvements

- Refreshing the browser clears the in-memory authentication session.
- Refresh tokens, password recovery and email verification are not
  implemented.
- Projects are private to their owner; collaborative workspaces are
  not implemented.
- Administration is currently provided through an aggregate API endpoint,
  not a dedicated administrator interface.
- Local HTTP execution is intended for development. Production hosting
  would require HTTPS, deployment-specific secrets management and
  operational monitoring.
- The ownership migration was designed for the original development
  sample data. A migration plan is needed before applying it to
  unrelated existing records.
- No cloud hosting or continuous deployment is configured.

Potential future improvements include collaborative projects, secure session
renewal, task activity history, notification features and cloud deployment.
