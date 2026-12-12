import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { LgpdApiService } from '../shared/services/api/lgpd-api.service';
import { AdminLgpdComponent } from './admin-lgpd.component';

describe('AdminLgpdComponent', () => {
  function setup(canCreate: boolean, canDownload: boolean) {
    const request = {
      id: '1',
      email: 'user@unesp.br',
      status: 'completed',
      createdAt: new Date(),
      incomplete: true,
      errorMessage: 'private diagnostic',
    };
    const api = {
      getExportAccess: () => of({ canRead: true, canCreate, canDownload }),
      getAdminExports: () => of([request, { ...request, id: '2', expiresAt: new Date(0) }]),
      createAdminExport: vi.fn(() => of(undefined)),
      adminDownloadUrl: (id: string) => '/download/' + id,
    };
    TestBed.configureTestingModule({
      imports: [AdminLgpdComponent],
      providers: [provideRouter([]), { provide: LgpdApiService, useValue: api }],
    });
    const fixture = TestBed.createComponent(AdminLgpdComponent);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    return { fixture, page, api };
  }

  it('shows status without exposing diagnostics or actions to readers', () => {
    const { page } = setup(false, false);
    expect(page.textContent).toContain('Cópia incompleta');
    expect(page.textContent).not.toContain('private diagnostic');
    expect(page.querySelector('form, li a')).toBeNull();
  });

  it('allows issuing without offering downloads', () => {
    const { fixture, page, api } = setup(true, false);
    const input = page.querySelector('input');
    if (!input) throw new Error('Missing account email input');
    input.value = 'user@unesp.br';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    page.querySelector<HTMLButtonElement>('form button')?.click();
    expect(api.createAdminExport).toHaveBeenCalledWith('user@unesp.br');
    expect(page.querySelector('li a')).toBeNull();
  });

  it('only offers unexpired downloads with download access', () => {
    const { page } = setup(false, true);
    expect(page.querySelector('form')).toBeNull();
    expect(page.querySelectorAll('li a')).toHaveLength(1);
    expect(page.querySelector('li a')?.getAttribute('href')).toBe('/download/1');
  });
});
