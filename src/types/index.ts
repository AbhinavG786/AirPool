export interface Location {
  type: 'Point';
  coordinates: [number, number]; // [longitude, latitude]
  address: string;
}

export interface LocationInput {
  latitude: number;
  longitude: number;
  address: string;
}

export enum LuggageSize {
  SMALL = 'SMALL',   // 1 unit
  MEDIUM = 'MEDIUM', // 2 units
  LARGE = 'LARGE'    // 3 units
}

export enum RideStatus {
  PENDING = 'PENDING',
  MATCHED = 'MATCHED',
  CONFIRMED = 'CONFIRMED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED'
}

export enum PoolStatus {
  OPEN = 'OPEN',
  FULL = 'FULL',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED'
}

export enum BookingStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED'
}

export interface RouteStop {
  location: Location;
  type: 'PICKUP' | 'DROPOFF';
  rideId: string;
  passengerId: string;
  estimatedTime?: Date;
}

export interface PricingFactors {
  baseDistance: number;
  currentDemand: number;
  isPeakHour: boolean;
  poolSize: number;
}

export interface MatchingConstraints {
  maxSeats: number;
  maxLuggageUnits: number;
  maxDetourTolerance: number;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
  timestamp: Date;
}
