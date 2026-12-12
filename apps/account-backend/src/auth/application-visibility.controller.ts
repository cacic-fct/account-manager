import { Body, Controller, Get, HttpCode, Put, Session, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiProperty, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsNotEmpty, IsString } from 'class-validator';
import { AccountManagerPermission } from '@cacic/shared-types';
import type { AuthSession } from './auth.controller';
import { CsrfGuard } from './csrf/csrf.guard';
import { AccountPermissions } from './guards/auth.decorator';
import { ApplicationVisibilityService } from './services/application-visibility.service';

type AdminSession = Required<Pick<AuthSession, 'user'>>;

class ApplicationVisibilityDto {
  @ApiProperty({ example: ['ad66e767-7451-43b2-a950-a986908679e0'], type: [String] })
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  visibleClientIds!: string[];
}

@ApiTags('Application visibility')
@Controller('admin/applications')
@AccountPermissions([AccountManagerPermission.ApplicationVisibilityUpdate])
export class ApplicationVisibilityController {
  constructor(private readonly visibility: ApplicationVisibilityService) {}

  @Get()
  @ApiOperation({ summary: 'List eligible Keycloak applications and their launcher visibility' })
  @ApiResponse({
    status: 200,
    description: 'Includes hidden applications for selection.',
    schema: {
      example: [{ id: 'ad66e767-7451-43b2-a950-a986908679e0', clientId: 'voto', name: 'Voto', visible: true }],
    },
  })
  async list(@Session() session: AdminSession) {
    const applications = await this.visibility.list(session.user.keycloakId);
    return applications.map(({ client, visible }) => ({
      id: client.id,
      clientId: client.clientId,
      name: client.name,
      visible,
    }));
  }

  @Put()
  @HttpCode(204)
  @UseGuards(CsrfGuard)
  @ApiOperation({
    summary: 'Replace the launcher selection for all users',
    description: 'Uses internal Keycloak client IDs. An empty list hides all apps. Access grants are unchanged.',
  })
  @ApiResponse({ status: 204, description: 'Selection saved.' })
  @ApiResponse({ status: 400, description: 'Invalid selection or ineligible client.' })
  save(@Session() session: AdminSession, @Body() dto: ApplicationVisibilityDto) {
    return this.visibility.save(session.user.keycloakId, dto.visibleClientIds);
  }
}
