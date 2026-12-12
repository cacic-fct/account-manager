import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatProgressBar } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { AccountNavbarComponent } from '../shared/components/account-navbar/account-navbar.component';
import { AuthApiService, type LauncherApplication } from '../shared/services/api/auth-api.service';
import { getApiErrorMessage } from '../shared/utils/api-error-message';

@Component({
  selector: 'app-application-visibility',
  imports: [AccountNavbarComponent, RouterLink, MatButtonModule, MatCheckbox, MatProgressBar],
  templateUrl: './application-visibility.component.html',
  styleUrl: './application-visibility.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApplicationVisibilityComponent implements OnInit {
  private readonly api = inject(AuthApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly apps = signal<LauncherApplication[]>([]);
  protected readonly selected = computed(() => this.apps().filter((app) => app.visible));
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly saved = signal(false);

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api
      .getApplicationVisibility()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (apps) => {
          this.apps.set([...apps].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')));
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(getApiErrorMessage(error, 'Não foi possível carregar os aplicativos.'));
          this.loading.set(false);
        },
      });
  }

  protected toggle(id: string, visible: boolean): void {
    this.saved.set(false);
    this.error.set('');
    this.apps.update((apps) => apps.map((app) => (app.id === id ? { ...app, visible } : app)));
  }

  protected save(): void {
    this.saving.set(true);
    this.error.set('');
    const ids = this.selected().map((app) => app.id);
    this.api
      .saveApplicationVisibility(ids)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.saved.set(true);
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.error.set(getApiErrorMessage(error, 'Não foi possível salvar a seleção. Tente novamente.'));
        },
      });
  }
}
