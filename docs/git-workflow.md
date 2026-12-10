# Git Workflow

## Permanent branches

- main: stable release branch
- develop: shared integration branch

## Feature branches

Create feature branches from develop.

Examples:
- feature/a-firm-registration
- feature/b-user-management
- feature/a-client-creation
- feature/b-client-profiles

## Rules

1. Never commit directly to main.
2. Never work directly on develop for feature implementation.
3. Push your feature branch regularly.
4. Open a pull request into develop.
5. The other developer reviews and tests the change.
6. Merge only after review and successful checks.
7. Release tested Module 1 from develop to main.

## Shared Prisma schema

Discuss database changes before editing the shared schema.
Do not create conflicting migrations simultaneously.
The developer assigned to a schema change creates and commits its migration.
The other developer pulls the change and applies it locally.
Never rewrite a migration that has already been shared and applied.
