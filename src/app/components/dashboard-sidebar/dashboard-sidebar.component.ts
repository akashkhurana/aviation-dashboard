import { Component, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AviationService } from '../../services/aviation.service';
import { Flight } from '../../models/flight.model';

@Component({
  selector: 'app-dashboard-sidebar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard-sidebar.component.html',
  styleUrl: './dashboard-sidebar.component.css'
})
export class DashboardSidebarComponent {

  // Computed metrics
  totalFlights = computed(() => this.aviationService.flights().length);

  highFlyers = computed(() => {
    const flights = this.aviationService.flights();
    // Get top 5 highest flights
    return [...flights]
      .filter(f => f.geoAltitude != null)
      .sort((a, b) => b.geoAltitude - a.geoAltitude)
      .slice(0, 5);
  });

  constructor(public aviationService: AviationService) { }

  selectFlight(flight: Flight) {
    this.aviationService.selectedFlight.set(flight);
  }
}
