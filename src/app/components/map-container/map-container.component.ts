import { Component, OnInit, OnDestroy, AfterViewInit, ElementRef, ViewChild, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AviationService } from '../../services/aviation.service';
import { MapControlsComponent } from '../map-controls/map-controls.component';
import { Flight } from '../../models/flight.model';
import * as L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet.heat';
import { gsap } from 'gsap';

// The plugins are loaded via scripts in angular.json for the production build.
// We use 'Leaflet' for runtime calls to ensure we use the globally patched L object,
// while still using 'L' for type definitions.
const Leaflet = (window as any).L || L;

declare module 'leaflet' {
  function heatLayer(latlngs: Array<[number, number, number?]>, options?: any): any;
}

@Component({
  selector: 'app-map-container',
  standalone: true,
  imports: [CommonModule, MapControlsComponent],
  templateUrl: './map-container.component.html',
  styleUrl: './map-container.component.css'
})
export class MapContainerComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('mapElement', { static: true }) mapElement!: ElementRef;

  private map!: L.Map;
  private markerClusterGroup!: L.MarkerClusterGroup;
  private heatLayer: any;
  private markersLayer: L.LayerGroup = L.layerGroup();

  // Track existing markers so we can animate them
  private markers: Map<string, L.Marker> = new Map();

  constructor(public aviationService: AviationService) {
    // React to flight updates
    effect(() => {
      const flights = this.aviationService.flights();
      const mode = this.aviationService.mapMode();

      if (this.map && flights.length > 0) {
        this.updateMapDisplay(flights, mode);
      }
    });
  }

  ngOnInit(): void { }

  ngAfterViewInit(): void {
    this.initMap();
    
    // Listen to map movements to update the service's bounding box
    this.map.on('moveend', () => {
      this.aviationService.updateBounds(this.map.getBounds());
    });
    
    // Initial bounds setting
    setTimeout(() => {
      this.aviationService.updateBounds(this.map.getBounds());
    }, 500);
  }

  ngOnDestroy(): void {
    if (this.map) {
      this.map.remove();
    }
  }

  private initMap(): void {
    this.map = Leaflet.map(this.mapElement.nativeElement, {
      zoomControl: false,
      preferCanvas: true,
      minZoom: 3, // Prevent zooming out to see multiple worlds
      maxBounds: [
        [-90, -180],
        [90, 180]
      ],
      maxBoundsViscosity: 1.0 // Make bounds fully solid
    }).setView([48.8566, 2.3522], 4);

    Leaflet.control.zoom({ position: 'bottomright' }).addTo(this.map);

    Leaflet.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; CartoDB',
      subdomains: 'abcd',
      maxZoom: 20
    }).addTo(this.map);

    // Initialize Layers
    this.markerClusterGroup = Leaflet.markerClusterGroup({
      chunkedLoading: true,
      iconCreateFunction: (cluster: any) => {
        const count = cluster.getChildCount();
        return Leaflet.divIcon({
          html: `<div class="bg-blue-500/80 backdrop-blur-md text-white font-bold rounded-full w-10 h-10 flex items-center justify-center border-2 border-white/20 shadow-lg">${count}</div>`,
          className: 'custom-cluster-icon',
          iconSize: Leaflet.point(40, 40)
        });
      }
    });

    this.heatLayer = Leaflet.heatLayer([], {
      radius: 25,
      blur: 15,
      maxZoom: 17,
      gradient: { 0.4: 'blue', 0.6: 'cyan', 0.7: 'lime', 0.8: 'yellow', 1.0: 'red' }
    });
  }

  private updateMapDisplay(flights: Flight[], mode: string): void {
    // Clear layers
    this.map.removeLayer(this.markerClusterGroup);
    this.map.removeLayer(this.heatLayer);
    this.map.removeLayer(this.markersLayer);

    if (mode === 'heatmap') {
      const heatPoints = flights.map(f => [f.latitude, f.longitude, 1] as [number, number, number]);
      this.heatLayer.addTo(this.map);
      this.heatLayer.setLatLngs(heatPoints);
    } else {
      // Process markers for Cluster or Raw Marker mode
      const currentIcaos = new Set(flights.map(f => f.icao24));

      // Remove stale markers
      for (const [icao, marker] of this.markers.entries()) {
        if (!currentIcaos.has(icao)) {
          marker.remove();
          this.markers.delete(icao);
        }
      }

      // Add or update markers
      flights.forEach(flight => {
        if (this.markers.has(flight.icao24)) {
          // Animate existing marker using GSAP
          const marker = this.markers.get(flight.icao24)!;
          const currentPos = marker.getLatLng();
          const targetPos = Leaflet.latLng(flight.latitude, flight.longitude);

          // Animate LatLng
          const dummyObj = { lat: currentPos.lat, lng: currentPos.lng };
          gsap.to(dummyObj, {
            lat: targetPos.lat,
            lng: targetPos.lng,
            duration: 9.5, // slightly less than the 10s polling interval
            ease: "none",
            onUpdate: () => {
              marker.setLatLng([dummyObj.lat, dummyObj.lng]);
            }
          });

          // Update rotation for the DivIcon
          const iconElement = marker.getElement();
          if (iconElement) {
            const planeSvg = iconElement.querySelector('.plane-icon') as HTMLElement;
            if (planeSvg) {
              // Smooth rotation - we rotate via CSS
              gsap.to(planeSvg, {
                rotation: flight.trueTrack,
                duration: 1, // quick rotation
                ease: "power1.out"
              });
            }
          }
        } else {
          // Create new marker
          const icon = this.createFlightIcon(flight);
          const marker = Leaflet.marker([flight.latitude, flight.longitude], { icon });

          marker.on('click', () => {
            this.aviationService.selectedFlight.set(flight);
          });

          this.markers.set(flight.icao24, marker);
        }
      });

      // Add to corresponding layer
      const markerArray = Array.from(this.markers.values());

      if (mode === 'cluster') {
        this.markerClusterGroup.clearLayers();
        this.markerClusterGroup.addLayers(markerArray);
        this.map.addLayer(this.markerClusterGroup);
      } else if (mode === 'markers') {
        this.markersLayer.clearLayers();
        markerArray.forEach(m => m.addTo(this.markersLayer));
        this.map.addLayer(this.markersLayer);
      }
    }
  }

  private createFlightIcon(flight: Flight): L.DivIcon {
    return Leaflet.divIcon({
      html: `
        <div class="relative flex items-center justify-center w-8 h-8 group">
          <svg class="plane-icon w-6 h-6 text-white drop-shadow-md transition-all duration-300 group-hover:text-blue-400 group-hover:scale-125" style="transform: rotate(${flight.trueTrack}deg);" viewBox="0 0 24 24" fill="currentColor">
            <path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/>
          </svg>
        </div>
      `,
      className: 'custom-flight-icon',
      iconSize: Leaflet.point(32, 32),
      iconAnchor: Leaflet.point(16, 16)
    });
  }
}
