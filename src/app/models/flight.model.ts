export interface OpenSkyResponse {
    time: number;
    states: any[][];
}

export interface Flight {
    icao24: string;           // Unique ICAO 24-bit address of the transponder in hex string representation.
    callsign: string;         // Callsign of the vehicle (8 chars). Can be null if no callsign has been received.
    originCountry: string;    // Country name inferred from the ICAO 24-bit address.
    timePosition: number;     // Unix timestamp (seconds) for the last position update.
    lastContact: number;      // Unix timestamp (seconds) for the last update in general.
    longitude: number;        // WGS-84 longitude in decimal degrees.
    latitude: number;         // WGS-84 latitude in decimal degrees.
    baroAltitude: number;     // Barometric altitude in meters.
    onGround: boolean;        // Boolean value which indicates if the position was retrieved from a surface position report.
    velocity: number;         // Velocity over ground in m/s.
    trueTrack: number;        // True track in decimal degrees clockwise from north (north=0°).
    verticalRate: number;     // Vertical rate in m/s. A positive value indicates that the airplane is climbing.
    sensors: number[];        // IDs of the receivers which contributed to this state vector.
    geoAltitude: number;      // Geometric altitude in meters.
    squawk: string;           // The transponder code aka Squawk. Can be null.
    spi: boolean;             // Whether flight status indicates special purpose indicator.
    positionSource: number;   // Origin of this state's position.
}
