import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { KeycloakService } from './keycloak.service';

const settingsId = 1;

@Injectable()
export class ApplicationVisibilityService {
  constructor(
    private readonly keycloak: KeycloakService,
    private readonly prisma: PrismaService,
  ) {}

  async list(userId: string) {
    const [clients, settings] = await Promise.all([
      this.keycloak.getUserApplications(userId),
      this.prisma.applicationVisibility.findUnique({ where: { id: settingsId } }),
    ]);
    const selected = settings && new Set(settings.visibleClientIds);
    return clients.map((client) => ({ client, visible: selected?.has(client.id) ?? true }));
  }

  async save(userId: string, visibleClientIds: string[]) {
    const clients = await this.keycloak.getUserApplications(userId);
    const eligible = new Set(clients.map((client) => client.id));
    if (visibleClientIds.some((id) => !eligible.has(id))) {
      throw new BadRequestException('A lista de aplicativos mudou. Atualize a página e tente novamente.');
    }
    await this.prisma.applicationVisibility.upsert({
      where: { id: settingsId },
      create: { id: settingsId, visibleClientIds },
      update: { visibleClientIds },
    });
  }
}
