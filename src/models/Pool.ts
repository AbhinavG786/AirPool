import mongoose, { Schema, Document } from 'mongoose';
import { Location, PoolStatus, RouteStop } from '../types';

export interface IPool extends Document {
  rideIds: mongoose.Types.ObjectId[];
  route: RouteStop[];
  totalSeats: number;
  availableSeats: number;
  totalLuggageUnits: number;
  availableLuggageUnits: number;
  status: PoolStatus;
  totalDistance: number;
  estimatedDuration: number;
  basePrice: number;
  createdAt: Date;
  updatedAt: Date;
  __v: number; // Version key for optimistic locking
}

const RouteStopSchema = new Schema(
  {
    location: {
      type: {
        type: String,
        enum: ['Point'],
        required: true,
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        required: true,
      },
      address: {
        type: String,
        required: true,
      },
    },
    type: {
      type: String,
      enum: ['PICKUP', 'DROPOFF'],
      required: true,
    },
    rideId: {
      type: Schema.Types.ObjectId,
      ref: 'Ride',
      required: true,
    },
    passengerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    estimatedTime: {
      type: Date,
    },
  },
  { _id: false }
);

const PoolSchema: Schema = new Schema(
  {
    rideIds: [{
      type: Schema.Types.ObjectId,
      ref: 'Ride',
    }],
    route: [RouteStopSchema],
    totalSeats: {
      type: Number,
      required: true,
      default: 4,
    },
    availableSeats: {
      type: Number,
      required: true,
      default: 4,
    },
    totalLuggageUnits: {
      type: Number,
      required: true,
      default: 6,
    },
    availableLuggageUnits: {
      type: Number,
      required: true,
      default: 6,
    },
    status: {
      type: String,
      enum: Object.values(PoolStatus),
      default: PoolStatus.OPEN,
    },
    totalDistance: {
      type: Number,
      required: true,
      default: 0,
    },
    estimatedDuration: {
      type: Number,
      default: 0,
    },
    basePrice: {
      type: Number,
      required: true,
      default: 0,
    },
  },
  {
    timestamps: true,
    optimisticConcurrency: true, // Enable version key
  }
);

// Indexes for efficient queries
PoolSchema.index({ status: 1, availableSeats: 1 });
PoolSchema.index({ 'route.location': '2dsphere' });
PoolSchema.index({ createdAt: -1 });
PoolSchema.index({ __v: 1 }); // For optimistic locking

export default mongoose.model<IPool>('Pool', PoolSchema);
