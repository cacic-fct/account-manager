import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AccountManagerPermission, type KeycloakPermissionGrant } from '@cacic/shared-types';
import { ApiService } from '../../shared/services/api.service';
import {
  mockDirectKeycloakPermissionGrant,
  mockStudentEntityMemberships,
} from '../../../storybook/mocks/component-mocks';
import { PermissionsSelfServiceComponent } from './permissions-self-service.component';

type PermissionsSelfServiceHarness = PermissionsSelfServiceComponent & {
  confirmRemoveGrant: (grant: typeof mockDirectKeycloakPermissionGrant) => void;
  getPermissionLabel: (grant: KeycloakPermissionGrant) => string;
};

describe('PermissionsSelfServiceComponent', () => {
  let fixture: ComponentFixture<PermissionsSelfServiceComponent>;
  let apiService: {
    getSelfServicePermissions: ReturnType<typeof vi.fn>;
    selfRemovePermissionGroupMembership: ReturnType<typeof vi.fn>;
    selfRemovePermissionGrant: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    apiService = {
      getSelfServicePermissions: vi.fn().mockReturnValue(
        of({
          liveAccess: null,
          memberships: [mockStudentEntityMemberships[0]],
          grants: [mockDirectKeycloakPermissionGrant],
        }),
      ),
      selfRemovePermissionGroupMembership: vi.fn().mockReturnValue(of({ removed: true, id: 'membership-1' })),
      selfRemovePermissionGrant: vi.fn().mockReturnValue(of({ removed: true, id: 'grant-1' })),
    };

    await TestBed.configureTestingModule({
      imports: [PermissionsSelfServiceComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        {
          provide: ApiService,
          useValue: apiService,
        },
        {
          provide: MatDialog,
          useValue: {
            open: vi.fn(() => ({ afterClosed: () => of(true) })),
          },
        },
        {
          provide: MatSnackBar,
          useValue: { open: vi.fn() },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PermissionsSelfServiceComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('loads current user memberships and direct grants', () => {
    expect(apiService.getSelfServicePermissions).toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Grupos');
    expect(fixture.nativeElement.textContent).toContain('CACiC');
    expect(fixture.nativeElement.textContent).toContain('Permissões diretas');
  });

  it('shows inherited-only access without offering a direct removal action', () => {
    const permission = 'cacic-voto:poll#read';
    apiService.getSelfServicePermissions.mockReturnValue(
      of({
        memberships: [],
        grants: [],
        liveAccess: {
          groupKeys: [],
          permissions: [permission],
          labels: { [permission]: 'Ler votações' },
          origins: {
            [permission]: [
              {
                groupId: 'parent',
                groupPath: '/Comissões',
                membershipId: 'child',
                membershipPath: '/Comissões/SECOMPP',
                composite: 'Observador',
              },
            ],
          },
        },
      }),
    );
    fixture.componentInstance.ngOnInit();
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Ler votações');
    expect(text).toContain('Herdada de Comissões');
    expect(text).toContain('via SECOMPP');
    expect(text).toContain('Observador');
    expect(fixture.nativeElement.querySelector('[aria-label^="Remover permissão"]')).toBeNull();
  });

  it('distinguishes unavailable live access from an empty list and keeps local records', () => {
    expect(fixture.nativeElement.textContent).toContain('Não foi possível consultar o acesso atual');
    expect(fixture.nativeElement.textContent).toContain('CACiC');
    expect(fixture.nativeElement.textContent).not.toContain('Nenhuma permissão efetiva');
  });

  it('shows a retryable error instead of reporting that no permissions exist', () => {
    apiService.getSelfServicePermissions.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));

    const refreshButton = fixture.nativeElement.querySelector('[aria-label="Atualizar"]') as HTMLButtonElement;
    refreshButton.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Não foi possível carregar suas permissões');
    expect(fixture.nativeElement.textContent).toContain('Atualizar permissões');
    expect(fixture.nativeElement.textContent).not.toContain('Nenhuma permissão ativa');
  });

  it('confirms and removes a direct grant', () => {
    const component = fixture.componentInstance as PermissionsSelfServiceHarness;

    component.confirmRemoveGrant(mockDirectKeycloakPermissionGrant);

    expect(apiService.selfRemovePermissionGrant).toHaveBeenCalledWith(mockDirectKeycloakPermissionGrant.id);
  });

  it('formats access and super-admin client role labels', () => {
    const component = fixture.componentInstance as PermissionsSelfServiceHarness;
    const accessGrant: KeycloakPermissionGrant = {
      ...mockDirectKeycloakPermissionGrant,
      permission: AccountManagerPermission.Access,
      roleName: 'access',
    };
    const superAdminGrant: KeycloakPermissionGrant = {
      ...mockDirectKeycloakPermissionGrant,
      permission: AccountManagerPermission.SuperAdmin,
      roleName: 'super-admin',
    };

    expect(component.getPermissionLabel(accessGrant)).toContain('Acesso');
    expect(component.getPermissionLabel(superAdminGrant)).toContain('Super Admin');
  });
});
