# MonaDent backend

This is the Java API for MonaDent. It handles authentication and role-based access, branches and users, appointments, patient records, visits, dental chart history.

## Stack

The backend uses Java 17, Spring Boot, Spring Security with JWT authentication, and PostgreSQL. Spring initializes the demo schema from `schema.sql`, and Hibernate applies entity updates at startup. API contracts are maintained as OpenAPI files in `src/main/resources/contracts`; endpoints are also described in [API.md](API.md).

## Run locally

Start PostgreSQL and create a database named `clinic_db`. The local configuration connects to `localhost:5432` with username `mona` and password `mona`.

Run the application from this directory:

```bash
./mvnw spring-boot:run
```

The API listens on port `8080`. If the database has no users, startup seeds `admin@default.com` with the test-only password `yourAdmin!`.


## Build

```bash
./mvnw package
```

See the repository-level [README](../README.md) for frontend setup.
