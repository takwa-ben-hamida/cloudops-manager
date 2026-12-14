// Base de données utilisée UNIQUEMENT par les tests e2e.
// Elle est séparée de la base de développement : les tests la vident.
// On peut la changer avec la variable DATABASE_URL_TEST (ex. dans la CI).
export const TEST_DATABASE_URL =
  process.env.DATABASE_URL_TEST ??
  'postgresql://cloudops:cloudops123@localhost:5433/cloudops_test';