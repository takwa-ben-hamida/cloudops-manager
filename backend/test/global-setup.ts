// Exécuté UNE fois avant tous les tests e2e :
// 1. crée la base de test si elle n'existe pas
// 2. applique les migrations Prisma sur cette base
import { execSync } from 'node:child_process';
import { Client } from 'pg';
import { TEST_DATABASE_URL } from './test-database';

export default async function globalSetup() {
  const url = new URL(TEST_DATABASE_URL);
  const databaseName = url.pathname.slice(1);

  // Se connecter à la base "postgres" pour pouvoir créer la base de test
  const adminUrl = new URL(TEST_DATABASE_URL);
  adminUrl.pathname = '/postgres';

  const client = new Client({ connectionString: adminUrl.toString() });
  await client.connect();

  const result = await client.query(
    'SELECT 1 FROM pg_database WHERE datname = $1',
    [databaseName],
  );
  if (result.rowCount === 0) {
    await client.query(`CREATE DATABASE "${databaseName}"`);
    console.log(`\nBase de test "${databaseName}" créée.`);
  }
  await client.end();

  if (process.env.E2E_SKIP_MIGRATE !== 'true') {
    execSync('npx prisma migrate deploy --config prisma7.config.ts', {
      stdio: 'inherit',
      env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    });
  }
}