import { HttpClient } from '@angular/common/http';
import { User } from '../../core/gamexid-service';
import { Component, ElementRef, inject, signal, afterNextRender } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { animate, stagger } from 'animejs';
import { GxIsotype } from '../../shared/gx-isotype';
import { Icon } from '../../shared/icon';
import { GamexidService } from '../../core/gamexid-service';
import { Workspace } from '../../core/workspace';
import { reducedMotion, shake } from '../../shared/anim';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink, Icon, GxIsotype],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private data = inject(GamexidService);
  private workspace = inject(Workspace);
  private router = inject(Router);
  private host = inject(ElementRef<HTMLElement>);
  private http = inject(HttpClient);
  challenge = '';
  code = '';
  remember = false;
  username = '';
  password = '';
  readonly visible = signal(false);
  readonly busy = signal(false);
  readonly granted = signal(false);
  readonly error = signal('');

  constructor() {
    afterNextRender(() => this.opening());
  }
  private el<T extends Element = HTMLElement>(sel: string) {
    return Array.from((this.host.nativeElement as HTMLElement).querySelectorAll<T>(sel));
  }

  private opening() {
    const curtain = this.el('.curtain')[0];
    if (!curtain) return;
    if (reducedMotion()) {
      curtain.remove();
      return;
    }
    animate(this.el('.seam i'), {
      scaleX: [0, 1],
      duration: 650,
      ease: 'inOutQuart',
      onComplete: () => {
        animate(this.el('.seam'), { opacity: 0, duration: 250 });
        animate(this.el('.curtain .top'), {
          translateY: '-100%',
          duration: 650,
          ease: 'inOutQuart',
        });
        animate(this.el('.curtain .bot'), {
          translateY: '100%',
          duration: 650,
          ease: 'inOutQuart',
          onComplete: () => curtain.remove(),
        });
        animate(this.el('[data-in]'), {
          translateY: [16, 0],
          opacity: [0, 1],
          delay: stagger(80, { start: 500 }),
          duration: 700,
          ease: 'outExpo',
        });
        animate(this.el('.login-card'), {
          translateY: [24, 0],
          opacity: [0, 1],
          duration: 800,
          delay: 250,
          ease: 'outExpo',
        });
      },
    });
  }
  ingresar() {
    if (this.busy()) return;
    this.error.set('');
    if (this.challenge) return this.verify();
    if (!this.username.trim()) {
      this.error.set('Ingresá tu usuario.');
      shake(this.el('.login-card')[0]);
      return;
    }
    if (this.password.length < 8) {
      this.error.set('La contraseña debe tener al menos 8 caracteres.');
      shake(this.el('.login-card')[0]);
      return;
    }
    this.busy.set(true);
    this.data.login(this.username.trim().toLowerCase(), this.password).subscribe({
      next: (u) => {
        if ('challenge' in u) {
          this.busy.set(false);
          this.challenge = u.challenge;
          this.password = '';
          return;
        }
        this.workspace.setUser(u);
        this.password = '';
        this.granted.set(true);
        const go = () => {
          this.busy.set(false);
          this.router.navigateByUrl('/dashboard');
        };
        if (reducedMotion()) return go();
        animate(this.el('.login-wrap'), {
          opacity: [1, 0],
          scale: [1, 0.98],
          duration: 380,
          delay: 250,
          ease: 'inQuad',
          onComplete: go,
        });
      },
      error: (e) => {
        this.busy.set(false);
        shake(this.el('.login-card')[0]);
        this.error.set(this.mensajeDeError(e.status, e.error?.mensaje));
      },
    });
  }

  private verify() {
    this.busy.set(true);
    const { challenge, code, remember } = this;
    this.http.post<User>('/api/access/verify', { challenge, code, remember }).subscribe({
      next: (user) => {
        this.workspace.setUser(user);
        this.router.navigateByUrl('/dashboard');
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(this.mensajeDeError(e.status, 'Código inválido o vencido.'));
      },
    });
  }

  back() {
    this.busy.set(false);
    this.challenge = this.code = this.password = '';
    this.error.set('');
  }

  private mensajeDeError(estado: number, mensaje?: string): string {
    if (estado === 429) {
      return 'Demasiados intentos. Esperá un minuto.';
    }
    if (estado === 503) {
      return (
        mensaje || 'La base de datos no está disponible. Revisá la conexión de la API con MySQL.'
      );
    }
    if (estado === 0) {
      return 'No hay conexión con la API. Verificá que Gamexid.Api esté en ejecución.';
    }
    return mensaje || 'No se pudo iniciar sesión.';
  }
}
