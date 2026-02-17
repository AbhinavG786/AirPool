import mongoose, { Schema, Document } from 'mongoose';
import { Location, LuggageSize, RideStatus } from '../types';

export interface IRide extends Document {
  userId: mongoose.Types.ObjectId;
  passengerCount: number;
  luggage: LuggageSize[];
  pickupLocation: Location;
  dropoffLocation: Location;
  requestedTime: Date;
  status: RideStatus;
  poolId?: mongoose.Types.ObjectId;
  estimatedPrice?: number;
  finalPrice?: number;
  directDistance: number;
  createdAt: Date;
  updatedAt: Date;
}

const LocationSchema = new Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      required: true,
      default: 'Point',
    },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: function (v: number[]) {
          return v.length === 2;
        },
        message: 'Coordinates must be [longitude, latitude]',
      },
    },
    address: {
      type: String,
      required: true,
    },
  },
  { _id: false }
);

const RideSchema: Schema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    passengerCount: {
      type: Number,
      required: true,
      min: 1,
      max: 4,
    },
    luggage: {
      type: [String],
      enum: Object.values(LuggageSize),
      default: [],
    },
    pickupLocation: {
      type: LocationSchema,
      required: true,
    },
    dropoffLocation: {
      type: LocationSchema,
      required: true,
    },
    requestedTime: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(RideStatus),
      default: RideStatus.PENDING,
    },
    poolId: {
      type: Schema.Types.ObjectId,
      ref: 'Pool',
    },
    estimatedPrice: {
      type: Number,
    },
    finalPrice: {
      type: Number,
    },
    directDistance: {
      type: Number,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for performance
RideSchema.index({ status: 1, createdAt: -1 });
RideSchema.index({ userId: 1, status: 1 });
RideSchema.index({ poolId: 1 });
RideSchema.index({ pickupLocation: '2dsphere' });
RideSchema.index({ dropoffLocation: '2dsphere' });
RideSchema.index({ requestedTime: 1, status: 1 });

export default mongoose.model<IRide>('Ride', RideSchema);
