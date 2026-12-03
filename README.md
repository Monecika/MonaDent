# MonaDent

**A full-stack dental clinic management application.** MonaDent brings appointments, patient records, dental charts, and clinic administration together in one workspace.

## Features

- Appointment scheduling with a calendar view
- Patient profiles, visit histories, and dental charts
- JSON patient data import and export
- Branch and user administration
- English interface

## Tech stack

| Area | Technologies |
| --- | --- |
| Frontend | Angular 21, TypeScript, Tailwind CSS, FullCalendar |
| Backend | Java 17+, Spring Boot |
| Database | PostgreSQL |

## Run locally

You’ll need Node.js/npm, Java 17 or newer, and PostgreSQL. Create a PostgreSQL database named `clinic_db`; the local backend connects to it at `localhost:5432` with the credentials configured in `application.properties`. On startup, Spring initializes the database from `schema.sql`, then Hibernate applies entity updates. See the [backend README](mona-dent-backend/README.md) for account setup.

Start the backend in one terminal:

```bash
cd mona-dent-backend
./mvnw spring-boot:run
```

Start the frontend in another terminal:

```bash
cd mona-dent-frontend
npm install
npm start
```

Open [http://localhost:4200](http://localhost:4200).

## Build

```bash
cd mona-dent-frontend && npm run build
cd mona-dent-backend && ./mvnw package
```

Use synthetic patient data when exploring or demonstrating the application.

---

Made by [Mona](https://github.com/Monecika) · [Frontend details](mona-dent-frontend/README.md) · [Backend details](mona-dent-backend/README.md)
