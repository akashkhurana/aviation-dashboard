import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MapContainerComponent } from './components/map-container/map-container.component';
import { DashboardSidebarComponent } from './components/dashboard-sidebar/dashboard-sidebar.component';
import { FlightDetailCardComponent } from './components/flight-detail-card/flight-detail-card.component';
import { AviationService } from './services/aviation.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, MapContainerComponent, DashboardSidebarComponent, FlightDetailCardComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  title = 'aviation-dashboard';

  constructor(public aviationService: AviationService) { }
}
