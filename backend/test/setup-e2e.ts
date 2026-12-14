// Exécuté avant chaque fichier de test e2e, AVANT les imports de l'application :
// l'API utilise la base de test et un secret JWT de test.
import { TEST_DATABASE_URL } from './test-database';

process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'secret-tests-e2e';