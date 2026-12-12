import { applicationConfig, type Meta, type StoryObj } from '@storybook/angular';
import { of, throwError } from 'rxjs';
import { AuthApiService } from '../shared/services/api/auth-api.service';
import { ApplicationVisibilityComponent } from './application-visibility.component';

const meta: Meta<ApplicationVisibilityComponent> = {
  title: 'Admin/Aplicativos visíveis',
  component: ApplicationVisibilityComponent,
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj<ApplicationVisibilityComponent>;

const withApps = (getApplicationVisibility: AuthApiService['getApplicationVisibility']) =>
  applicationConfig({
    providers: [
      {
        provide: AuthApiService,
        useValue: { getApplicationVisibility, saveApplicationVisibility: () => of(undefined) },
      },
    ],
  });

export const Default: Story = {
  decorators: [
    withApps(() =>
      of([
        { id: '1', clientId: 'cacic-voto', name: 'Voto', visible: true },
        { id: '2', clientId: 'fct-app', name: 'Eventos', visible: false },
      ]),
    ),
  ],
};
export const Empty: Story = { decorators: [withApps(() => of([]))] };
export const LoadError: Story = { decorators: [withApps(() => throwError(() => new Error()))] };
