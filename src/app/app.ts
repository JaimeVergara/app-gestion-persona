import { Component, inject, signal } from '@angular/core';
import { TemaService } from './core/tema/tema.service';
import { RouterOutlet } from '@angular/router';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('app-gestion-persona');
  private readonly tema = inject(TemaService);
}
