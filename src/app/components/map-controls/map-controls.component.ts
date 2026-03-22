import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AviationService } from '../../services/aviation.service';

@Component({
  selector: 'app-map-controls',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './map-controls.component.html',
  styleUrl: './map-controls.component.css'
})
export class MapControlsComponent {
  constructor(public aviationService: AviationService) { }

  setMode(mode: 'cluster' | 'heatmap' | 'markers') {
    this.aviationService.mapMode.set(mode);
  }
}
