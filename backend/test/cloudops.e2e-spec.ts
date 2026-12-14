// Tests e2e : on lance la vraie API NestJS sur une base PostgreSQL de test
// et on envoie de vraies requêtes HTTP avec supertest.
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import * as bcrypt from 'bcryptjs';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { Role } from '../src/generated/prisma/enums';

const PASSWORD = 'secret123';

describe('CloudOps Manager API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  // Tokens JWT des 3 rôles
  const tokens: Record<'admin' | 'devops' | 'viewer', string> = {
    admin: '',
    devops: '',
    viewer: '',
  };

  // En-tête Authorization pour un rôle
  const auth = (role: keyof typeof tokens) => ({
    Authorization: `Bearer ${tokens[role]}`,
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    // Même validation que dans main.ts
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);

    // Repartir d'une base vide à chaque lancement
    await prisma.$executeRawUnsafe(
      'TRUNCATE "Incident", "Alert", "AlertRule", "Metric", "Application", "Server", "Environment", "Team", "ProjectMember", "Project", "User" RESTART IDENTITY CASCADE',
    );

    // Créer un utilisateur par rôle
    const hash = await bcrypt.hash(PASSWORD, 10);
    await prisma.user.createMany({
      data: [
        { fullName: 'Admin Test', email: 'admin@test.tn', password: hash, role: Role.ADMIN },
        { fullName: 'DevOps Test', email: 'devops@test.tn', password: hash, role: Role.DEVOPS },
        { fullName: 'Viewer Test', email: 'viewer@test.tn', password: hash, role: Role.VIEWER },
      ],
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  // ---------------------------------------------------------------
  describe('Authentification', () => {
    it('GET / répond (API en ligne)', () => {
      return request(app.getHttpServer()).get('/').expect(200);
    });

    it('refuse un mauvais mot de passe (401)', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'admin@test.tn', password: 'mauvais' })
        .expect(401);
    });

    it('connecte les 3 rôles et renvoie un token JWT', async () => {
      for (const role of ['admin', 'devops', 'viewer'] as const) {
        const res = await request(app.getHttpServer())
          .post('/auth/login')
          .send({ email: `${role}@test.tn`, password: PASSWORD })
          .expect(200);

        expect(res.body.access_token).toEqual(expect.any(String));
        tokens[role] = res.body.access_token;
      }
    });

    it('refuse une route protégée sans token (401)', () => {
      return request(app.getHttpServer()).get('/servers').expect(401);
    });

    it('refuse un token invalide (401)', () => {
      return request(app.getHttpServer())
        .get('/servers')
        .set('Authorization', 'Bearer faux-token')
        .expect(401);
    });
  });

  // ---------------------------------------------------------------
  describe('Rôles (RBAC)', () => {
    it('VIEWER peut consulter (200)', () => {
      return request(app.getHttpServer())
        .get('/servers')
        .set(auth('viewer'))
        .expect(200);
    });

    it('VIEWER ne peut pas créer de projet (403)', () => {
      return request(app.getHttpServer())
        .post('/projects')
        .set(auth('viewer'))
        .send({ name: 'Projet interdit' })
        .expect(403);
    });

    it('gestion des utilisateurs : ADMIN seulement', async () => {
      await request(app.getHttpServer()).get('/users').set(auth('viewer')).expect(403);
      await request(app.getHttpServer()).get('/users').set(auth('devops')).expect(403);
      await request(app.getHttpServer()).get('/users').set(auth('admin')).expect(200);
    });
  });

  // ---------------------------------------------------------------
  describe('CRUD serveur (DEVOPS)', () => {
    let projectId: number;
    let serverId: number;

    it('DEVOPS crée un projet (201)', async () => {
      const res = await request(app.getHttpServer())
        .post('/projects')
        .set(auth('devops'))
        .send({ name: 'Projet e2e', description: 'Créé par les tests' })
        .expect(201);

      projectId = res.body.id;
    });

    it('refuse un serveur invalide (400)', () => {
      return request(app.getHttpServer())
        .post('/servers')
        .set(auth('devops'))
        .send({ name: '', cpu: 0, projectId })
        .expect(400);
    });

    it('crée un serveur (201)', async () => {
      const res = await request(app.getHttpServer())
        .post('/servers')
        .set(auth('devops'))
        .send({
          name: 'Serveur e2e',
          provider: 'AWS',
          region: 'eu-west-1',
          cpu: 2,
          ram: 4,
          storage: 50,
          ipAddress: '10.0.0.1',
          projectId,
        })
        .expect(201);

      expect(res.body.status).toBe('STOPPED');
      serverId = res.body.id;
    });

    it('VIEWER ne peut pas créer de serveur (403)', () => {
      return request(app.getHttpServer())
        .post('/servers')
        .set(auth('viewer'))
        .send({
          name: 'Serveur interdit',
          provider: 'AWS',
          region: 'eu-west-1',
          cpu: 2,
          ram: 4,
          storage: 50,
          ipAddress: '10.0.0.2',
          projectId,
        })
        .expect(403);
    });

    it('lit le serveur (200)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/servers/${serverId}`)
        .set(auth('viewer'))
        .expect(200);

      expect(res.body.name).toBe('Serveur e2e');
    });

    it('modifie le serveur (200)', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/servers/${serverId}`)
        .set(auth('devops'))
        .send({ name: 'Serveur e2e modifié' })
        .expect(200);

      expect(res.body.name).toBe('Serveur e2e modifié');
    });

    it('change le statut du serveur (200)', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/servers/${serverId}/status`)
        .set(auth('devops'))
        .send({ status: 'RUNNING' })
        .expect(200);

      expect(res.body.status).toBe('RUNNING');
    });

    it('le dashboard compte le serveur en marche', async () => {
      const res = await request(app.getHttpServer())
        .get('/dashboard/summary')
        .set(auth('viewer'))
        .expect(200);

      expect(res.body.projects).toBe(1);
      expect(res.body.servers.total).toBe(1);
      expect(res.body.servers.byStatus.RUNNING).toBe(1);
    });

    it('supprime le serveur (200) puis il est introuvable (404)', async () => {
      await request(app.getHttpServer())
        .delete(`/servers/${serverId}`)
        .set(auth('devops'))
        .expect(200);

      await request(app.getHttpServer())
        .get(`/servers/${serverId}`)
        .set(auth('devops'))
        .expect(404);
    });

    it('DEVOPS ne peut pas supprimer un projet (403), ADMIN oui (200)', async () => {
      await request(app.getHttpServer())
        .delete(`/projects/${projectId}`)
        .set(auth('devops'))
        .expect(403);

      await request(app.getHttpServer())
        .delete(`/projects/${projectId}`)
        .set(auth('admin'))
        .expect(200);
    });
  });
});