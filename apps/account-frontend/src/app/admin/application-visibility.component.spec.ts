import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthApiService } from '../shared/services/api/auth-api.service';
import { ApplicationVisibilityComponent } from './application-visibility.component';

describe('ApplicationVisibilityComponent', () => {
  it('allows hiding the last visible application and confirms the save', () => {
    const saveApplicationVisibility = vi.fn(() => of(undefined));
    TestBed.configureTestingModule({
      imports: [ApplicationVisibilityComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthApiService,
          useValue: {
            getApplicationVisibility: () => of([{ id: '1', name: 'Voto', clientId: 'voto', visible: true }]),
            saveApplicationVisibility,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(ApplicationVisibilityComponent);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const checkbox = page.querySelector<HTMLInputElement>('input[type=checkbox]');
    expect(checkbox?.checked).toBe(true);
    checkbox?.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('todos os aplicativos serão ocultados');
    page.querySelector<HTMLButtonElement>('footer button')?.click();
    fixture.detectChanges();
    expect(saveApplicationVisibility).toHaveBeenCalledWith([]);
    expect(page.textContent).toContain('Seleção salva');
  });
});
