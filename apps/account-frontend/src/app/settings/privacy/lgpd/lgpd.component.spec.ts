import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ApiService } from '../../../shared/services/api.service';
import { AuthService } from '../../../shared/services/auth/auth.service';
import { LgpdComponent } from './lgpd.component';

describe('LGPD account history', () => {
  it('offers partial admin copies without exposing details or blocking personal requests', () => {
    const request = {
      id: 'copy',
      createdAt: new Date(),
      status: 'completed',
      initiatedByAdmin: true,
      incomplete: true,
      errorMessage: 'private diagnostic',
    };
    TestBed.configureTestingModule({
      imports: [LgpdComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: {} },
        { provide: ApiService, useValue: { getLgpdRequestsFresh: () => of([request]) } },
      ],
    });
    const fixture = TestBed.createComponent(LgpdComponent);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.textContent).toContain('Solicitação iniciada pela administração');
    expect(page.textContent).toContain('Cópia incompleta');
    expect(page.textContent).not.toContain('private diagnostic');
    expect(page.querySelector('.request-row button')?.textContent).toContain('Baixar');
    expect(page.querySelector<HTMLButtonElement>('.surface button')?.disabled).toBe(false);
  });
});
