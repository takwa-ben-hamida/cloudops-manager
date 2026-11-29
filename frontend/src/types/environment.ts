import type { Project } from './project';

// Environnement tel que renvoyé par l'API NestJS (GET /environments)
export interface Environment {
  id: number;
  name: string;
  projectId: number;
  createdAt: string;
  project?: Project;
}