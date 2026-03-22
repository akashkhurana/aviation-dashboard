import { Injectable, signal, WritableSignal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, timer, EMPTY, BehaviorSubject, of, merge } from 'rxjs';
import { switchMap, map, catchError, retryWhen, delay, tap, timeout, takeWhile } from 'rxjs/operators';
import { Flight, OpenSkyResponse } from '../models/flight.model';

@Injectable({
  providedIn: 'root'
})
export class AviationService {
  private readonly API_URL = 'https://opensky-network.org/api/states/all';
  
  // Signals
  public flights: WritableSignal<Flight[]> = signal([]);
  public loadingState: WritableSignal<boolean> = signal(true);
  public selectedFlight: WritableSignal<Flight | null> = signal(null);
  public errorState: WritableSignal<string | null> = signal(null);
  public mapMode: WritableSignal<'cluster' | 'heatmap' | 'markers'> = signal('cluster');
  public isUsingFallback: WritableSignal<boolean> = signal(false);

  // Optimization: Map Bounds (lamin, lomin, lamax, lomax)
  public mapBounds: WritableSignal<{lamin: number, lomin: number, lamax: number, lomax: number} | null> = signal(null);
  
  // Use a Subject to manually trigger fetches or restart polling
  private triggerFetch$ = new BehaviorSubject<void>(undefined);
  private pollingActive = true;

  constructor(private http: HttpClient) {
    this.startPolling();
  }

  // Allow MapComponent to update what we are looking at
  public updateBounds(bounds: L.LatLngBounds) {
    this.mapBounds.set({
      lamin: bounds.getSouth(),
      lomin: bounds.getWest(),
      lamax: bounds.getNorth(),
      lomax: bounds.getEast()
    });
  }

  // Manually trigger a reload attempt
  public manualReload() {
      this.errorState.set(null);
      this.isUsingFallback.set(false);
      this.loadingState.set(true);
      this.pollingActive = true;
      this.triggerFetch$.next();
  }

  private startPolling() {
    this.triggerFetch$.pipe(
      switchMap(() => {
          // If polling is active, emit immediately then every 15s.
          // takeWhile ensures that if pollingActive becomes false during a wait, the timer stream completely stops.
          return this.pollingActive ? timer(0, 15000).pipe(takeWhile(() => this.pollingActive)) : EMPTY;
      }),
      switchMap(() => {
        this.loadingState.update(val => this.flights().length === 0 ? true : val);
        
        // Build URL with Bounding Box if available
        let url = this.API_URL;
        const bounds = this.mapBounds();
        if (bounds) {
          url += `?lamin=${bounds.lamin}&lomin=${bounds.lomin}&lamax=${bounds.lamax}&lomax=${bounds.lomax}`;
        }

        return this.http.get<OpenSkyResponse>(url).pipe(
          timeout(10000), // Force a timeout if OpenSky is completely hanging/dropping packets
          map(response => {
              this.isUsingFallback.set(false);
              this.errorState.set(null);
              return this.transformData(response);
          }),
          catchError(err => {
            console.warn('OpenSky API Error/Rate Limit Hit. Stopping polling and falling back to static data.', err);
            this.errorState.set('API temporarily unavailable. Displaying static simulation data. Polling paused.');
            this.isUsingFallback.set(true);
            this.loadingState.set(false);
            
            // Critical Change: Stop automated polling after 1 error
            this.pollingActive = false;

            // Fetch from local assets for the fallback display
            return this.http.get<OpenSkyResponse>('assets/fallback-flights.json').pipe(
                map(fallback => {
                  return this.transformData(fallback);
                }),
                catchError(() => EMPTY)
            );
          })
        );
      })
    ).subscribe({
      next: (data: Flight[]) => {
        if (data && data.length > 0) {
          this.errorState.set(null);
          // Update signals
          this.flights.set(data);
          this.loadingState.set(false);

          // Update selected flight if it exists in new data
          const currentSelected = this.selectedFlight();
          if (currentSelected) {
            const updated = data.find(f => f.icao24 === currentSelected.icao24);
            if (updated) {
              this.selectedFlight.set(updated);
            } else {
              // Flight dropped off radar
              this.selectedFlight.set(null);
            }
          }
        }
      },
      error: (err) => {
        console.error('Critical polling error', err);
        this.loadingState.set(false);
      }
    });
  }

  private transformData(res: OpenSkyResponse): Flight[] {
    if (!res || !res.states) return [];

    // The API can return thousands of flights. For a smoother UI response (unless we need all),
    // we take valid flights with position data.
    const mapped = res.states
      .filter(state => state[5] !== null && state[6] !== null) // must have lon/lat
      .map(state => {
        return {
          icao24: state[0],
          callsign: state[1] ? state[1].trim() : '',
          originCountry: state[2],
          timePosition: state[3],
          lastContact: state[4],
          longitude: state[5],
          latitude: state[6],
          baroAltitude: state[7],
          onGround: state[8],
          velocity: state[9],
          trueTrack: state[10] || 0,
          verticalRate: state[11],
          sensors: state[12],
          geoAltitude: state[13],
          squawk: state[14],
          spi: state[15],
          positionSource: state[16]
        } as Flight;
      });

    return mapped;
  }
}
