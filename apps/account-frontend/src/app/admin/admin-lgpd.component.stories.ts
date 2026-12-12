import { applicationConfig, type Meta, type StoryObj } from '@storybook/angular';
import { of } from 'rxjs';
import { LgpdApiService } from '../shared/services/api/lgpd-api.service';
import { AdminLgpdComponent } from './admin-lgpd.component';

const meta: Meta<AdminLgpdComponent> = {
  title: 'Admin/Cópias de dados (LGPD)',
  component: AdminLgpdComponent,
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj<AdminLgpdComponent>;

function withAccess(canCreate: boolean, canDownload: boolean) {
  const requests = ['completed', 'processing', 'failed'].map((status, index) => ({
    id: String(index),
    email: `pessoa${index}@unesp.br`,
    createdAt: new Date(),
    status,
    incomplete: index === 0,
  }));
  return applicationConfig({
    providers: [
      {
        provide: LgpdApiService,
        useValue: {
          getExportAccess: () => of({ canRead: true, canCreate, canDownload }),
          getAdminExports: () => of([...requests]),
          createAdminExport: (email: string) => {
            requests.unshift({
              id: String(requests.length),
              email,
              createdAt: new Date(),
              status: 'pending',
              incomplete: false,
            });
            return of(undefined);
          },
          adminDownloadUrl: () => '#',
        },
      },
    ],
  });
}

export const StatusOnly: Story = { decorators: [withAccess(false, false)] };
export const CreateOnly: Story = { decorators: [withAccess(true, false)] };
export const FullAccess: Story = { decorators: [withAccess(true, true)] };
