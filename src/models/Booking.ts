import mongoose, { Schema, Document } from 'mongoose';
import { BookingStatus } from '../types';

export interface IBooking extends Document {
  userId: mongoose.Types.ObjectId;
  rideId: mongoose.Types.ObjectId;
  poolId?: mongoose.Types.ObjectId;
  status: BookingStatus;
  price: number;
  paymentId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const BookingSchema: Schema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    rideId: {
      type: Schema.Types.ObjectId,
      ref: 'Ride',
      required: true,
    },
    poolId: {
      type: Schema.Types.ObjectId,
      ref: 'Pool',
    },
    status: {
      type: String,
      enum: Object.values(BookingStatus),
      default: BookingStatus.PENDING,
    },
    price: {
      type: Number,
      required: true,
    },
    paymentId: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
BookingSchema.index({ userId: 1, status: 1 });
BookingSchema.index({ rideId: 1 });
BookingSchema.index({ poolId: 1 });
BookingSchema.index({ createdAt: -1 });

export default mongoose.model<IBooking>('Booking', BookingSchema);
