// Comptes de démonstration CloudOps Manager.
// Lancer avec : npx prisma db seed --config prisma7.config.ts
// Le script peut être relancé sans risque (upsert).
import 'dotenv/config';
import * as bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { Role } from '../src/generated/prisma/enums';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

// Un seul compte ADMIN, partagé par l'équipe.
// Les comptes personnels deviennent DEVOPS.
const ACCOUNTS = [
  {
    fullName: 'Administrateur CloudOps',
    email: 'admin@cloudops.tn',
    password: 'Admin123!',
    role: Role.ADMIN,
  },
  {
    fullName: 'Takwa Ben Hamida',
    email: 'takwa@cloudops.tn',
    password: 'secret123',
    role: Role.DEVOPS,
  },
  {
    fullName: 'Nouha Ben Mabrouk',
    email: 'nouha@cloudops.tn',
    password: 'secret123',
    role: Role.DEVOPS,
  },
  {
    fullName: 'Viewer CloudOps',
    email: 'viewer@cloudops.tn',
    password: 'secret123',
    role: Role.VIEWER,
  },
];

async function main() {
  for (const account of ACCOUNTS) {
    const password = await bcrypt.hash(account.password, 10);

    // Compte existant : on change seulement le rôle (le mot de passe est gardé).
    // Compte absent : on le crée.
    const user = await prisma.user.upsert({
      where: { email: account.email },
      update: { role: account.role },
      create: {
        fullName: account.fullName,
        email: account.email,
        password,
        role: account.role,
      },
    });

    console.log(`✔ ${user.email} → ${user.role}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());