
import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { ApplicationsService } from './applications.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ApplicationsService', () => {
  let service: ApplicationsService;

  const prisma = {
    server: {
      findUnique: jest.fn(),
    },
    environment: {
      findUnique: jest.fn(),
    },
    application: {
      create: jest.fn(),
    },
  };

  const dto = {
    name: 'Application-Test',
    version: '1.0.0',
    serverId: 3,
    environmentId: 1,
    status: 'STOPPED' as any,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ApplicationsService(prisma as unknown as PrismaService);
  });

  it('should create an application when server and environment belong to the same project', async () => {
    prisma.server.findUnique.mockResolvedValue({
      id: 3,
      projectId: 1,
    });

    prisma.environment.findUnique.mockResolvedValue({
      id: 1,
      projectId: 1,
    });

    prisma.application.create.mockResolvedValue({
      id: 10,
      ...dto,
    });

    await service.create(dto);

    expect(prisma.application.create).toHaveBeenCalled();
  });

  it('should throw BadRequestException when server and environment belong to different projects', async () => {
    prisma.server.findUnique.mockResolvedValue({
      id: 3,
      projectId: 1,
    });

    prisma.environment.findUnique.mockResolvedValue({
      id: 2,
      projectId: 2,
    });

    await expect(service.create(dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(prisma.application.create).not.toHaveBeenCalled();
  });

  it('should throw NotFoundException when the server does not exist', async () => {
    prisma.server.findUnique.mockResolvedValue(null);

    await expect(service.create(dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('should throw NotFoundException when the environment does not exist', async () => {
    prisma.server.findUnique.mockResolvedValue({
      id: 3,
      projectId: 1,
    });

    prisma.environment.findUnique.mockResolvedValue(null);

    await expect(service.create(dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
