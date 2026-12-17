import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  template: '<main><h1>404 · Página no encontrada</h1><a routerLink="/">Volver al inicio</a></main>',
  styles: 'main{padding:10vh 8vw}a{color:var(--k-brand)}',
})
export class NotFound {}
