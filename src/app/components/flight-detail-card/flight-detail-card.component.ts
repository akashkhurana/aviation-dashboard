import { Component, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AviationService } from '../../services/aviation.service';

@Component({
  selector: 'app-flight-detail-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './flight-detail-card.component.html',
  styleUrl: './flight-detail-card.component.css'
})
export class FlightDetailCardComponent {

  flight = computed(() => this.aviationService.selectedFlight());

  constructor(public aviationService: AviationService) { }

  close() {
    this.aviationService.selectedFlight.set(null);
  }
}
