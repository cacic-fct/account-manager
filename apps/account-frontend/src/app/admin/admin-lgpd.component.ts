import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import type { AdminLgpdRequest, LgpdExportAccess } from '@cacic/shared-types';
import { AccountNavbarComponent } from '../shared/components/account-navbar/account-navbar.component';
import { LgpdApiService } from '../shared/services/api/lgpd-api.service';
import { DateFnsPipe } from '../shared/utils/date-fns.pipe';

@Component({
  selector: 'app-admin-lgpd',
  imports: [
    AccountNavbarComponent,
    RouterLink,
    DateFnsPipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
  ],
  templateUrl: './admin-lgpd.component.html',
  styleUrl: './admin-lgpd.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLgpdComponent {
  protected readonly api = inject(LgpdApiService);
  protected readonly email = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.email],
  });
  protected readonly form = new FormGroup({ email: this.email });
  protected readonly access = signal<LgpdExportAccess | null>(null);
  protected readonly requests = signal<AdminLgpdRequest[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly labels = {
    pending: 'Pendente',
    processing: 'Em processamento',
    completed: 'Concluída',
    failed: 'Falhou',
  };

  constructor() {
    this.loadAccess();
  }

  protected loadAccess(): void {
    this.busy.set(true);
    this.error.set('');
    this.api.getExportAccess().subscribe({
      next: (access) => {
        this.access.set(access);
        if (access.canRead) this.refresh();
        else this.busy.set(false);
      },
      error: (error) => this.fail(error, 'Não foi possível verificar suas permissões.'),
    });
  }

  protected refresh(): void {
    this.busy.set(true);
    this.error.set('');
    this.api.getAdminExports().subscribe({
      next: (requests) => {
        this.requests.set(requests);
        this.busy.set(false);
      },
      error: (error) => this.fail(error, 'Não foi possível atualizar as solicitações.'),
    });
  }

  protected create(): void {
    if (this.busy() || this.email.invalid || !this.access()?.canCreate) return;
    const email = this.email.value;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    this.api.createAdminExport(email).subscribe({
      next: () => {
        this.email.reset();
        this.notice.set(`Cópia solicitada para ${email}.`);
        this.refresh();
      },
      error: (error) => this.fail(error, 'Não foi possível solicitar a cópia. Confira o e-mail e atualize a lista.'),
    });
  }

  protected expired(request: AdminLgpdRequest): boolean {
    return !!request.expiresAt && new Date(request.expiresAt).getTime() <= Date.now();
  }

  private fail(error: unknown, message: string): void {
    console.error('LGPD', error);
    this.error.set(message);
    this.busy.set(false);
  }
}
