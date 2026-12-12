import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { LgpdApiService } from '../shared/services/api/lgpd-api.service';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AccountNavbarComponent } from '../shared/components/account-navbar/account-navbar.component';
import {
  SettingsNavigationComponent,
  SettingsNavigationGroup,
} from '../shared/components/settings-navigation/settings-navigation.component';

@Component({
  selector: 'app-admin',
  imports: [MatIconModule, MatButtonModule, RouterLink, AccountNavbarComponent, SettingsNavigationComponent],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminComponent {
  private readonly access = toSignal(
    inject(LgpdApiService)
      .getExportAccess()
      .pipe(
        catchError((error: unknown) => {
          console.error('LGPD permissions', error);
          return of(null);
        }),
      ),
  );

  protected readonly groups = computed<readonly SettingsNavigationGroup[]>(() => [
    {
      title: 'Acessos e validações',
      items: [
        {
          title: 'Aplicativos visíveis',
          description: 'Escolha quais aplicativos aparecem para os usuários',
          icon: 'apps',
          route: '/admin/applications',
        },
        {
          title: 'Permissões',
          description: 'Acessos, grupos e funções',
          icon: 'key',
          route: '/admin/keycloak-permissions',
        },
        {
          title: 'Validação estudantil',
          description: 'Analise comprovantes de vínculo',
          icon: 'school',
          route: '/admin/student-verification',
        },
      ],
    },
    {
      title: 'Discord',
      items: [
        {
          title: 'Servidor e cargos',
          description: 'Convite e cargos para autoatribuição',
          brandIcon: 'assets/discord.svg',
          route: '/admin/discord-integration',
        },
        {
          title: 'Exceções de cargos',
          description: 'Ajustes individuais de acesso',
          icon: 'verified_user',
          route: '/admin/discord-role-overrides',
        },
      ],
    },
    {
      title: 'Gestão de contas',
      items: [
        {
          title: 'Unificação de contas',
          description: 'Revise e acompanhe unificações',
          icon: 'merge_type',
          route: '/admin/account-merges',
        },
        ...(this.access()?.canRead
          ? [
              {
                title: 'Cópias de dados (LGPD)',
                description: 'Acompanhe solicitações da administração',
                icon: 'folder_zip',
                route: '/admin/lgpd',
              },
            ]
          : []),
        {
          title: 'Exclusão de contas',
          description: 'Gerencie solicitações de exclusão',
          icon: 'manage_accounts',
          route: '/admin/account-deletion',
        },
      ],
    },
  ]);
}
