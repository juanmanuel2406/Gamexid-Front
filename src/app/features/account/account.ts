import { Component, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { User } from '../../core/gamexid-service';
import { Workspace } from '../../core/workspace';

@Component({
  imports: [FormsModule],
  templateUrl: './account.html',
  styleUrl: '../../shared/operations.css',
})
export class Account {
  readonly workspace = inject(Workspace);
  private http = inject(HttpClient);
  users: User[] = [];
  newPassword = '';
  current = '';
  password = '';
  setup?: { key: string; challenge: string };
  code = '';
  user = this.empty();
  busy = false;
  error = (e: any) => {
    this.busy = false;
    this.workspace.notify(
      e.error?.mensaje || 'No se pudo completar la operación. Revisá los datos.',
      'error',
    );
  };

  constructor() {
    if (this.workspace.isAdmin()) this.load();
  }

  empty(): User {
    return { id: 0, fullName: '', username: '', role: 'Operator', isActive: true };
  }

  load() {
    this.http
      .get<User[]>('/api/access/users')
      .subscribe({ next: (users) => (this.users = users), error: this.error });
  }

  branchName(id?: number) {
    return (
      this.workspace.selectableBranches().find((branch) => branch.id === id)?.name ?? 'Sin asignar'
    );
  }

  edit(user: User) {
    this.newPassword = '';
    this.user = { ...user };
  }

  save() {
    this.busy = true;
    const path = '/api/access/users' + (this.user.id ? '/' + this.user.id : '');
    const account = { ...this.user, password: this.newPassword || null };
    this.http.post(path, account).subscribe({
      next: () => {
        this.busy = false;
        this.workspace.notify(this.user.id ? 'Usuario actualizado.' : 'Usuario creado.');
        this.newPassword = '';
        this.user = this.empty();
        this.load();
      },
      error: this.error,
    });
  }

  change() {
    this.busy = true;
    this.http
      .post('/api/access/password', { current: this.current, password: this.password })
      .subscribe({ next: () => location.assign('/login'), error: this.error });
  }

  enroll() {
    this.busy = true;
    this.http
      .post<{ key: string; challenge: string } | null>('/api/access/totp', {
        challenge: this.setup?.challenge,
        code: this.code,
      })
      .subscribe({
        next: (data) => {
          this.busy = false;
          if (data) this.setup = data;
          else location.assign('/login');
        },
        error: this.error,
      });
  }
}
