# Low-Level Design (LLD)

## Class Diagram

```mermaid
classDiagram
    class User {
        +ObjectId _id
        +String name
        +String email
        +String phone
        +Date createdAt
        +Date updatedAt
    }

    class Ride {
        +ObjectId _id
        +ObjectId userId
        +Number passengerCount
        +LuggageSize[] luggage
        +Location pickupLocation
        +Location dropoffLocation
        +Date requestedTime
        +RideStatus status
        +ObjectId poolId
        +Number estimatedPrice
        +Number finalPrice
        +Number directDistance
        +Date createdAt
    }

    class Pool {
        +ObjectId _id
        +ObjectId[] rideIds
        +RouteStop[] route
        +Number totalSeats
        +Number availableSeats
        +Number totalLuggageUnits
        +Number availableLuggageUnits
        +PoolStatus status
        +Number totalDistance
        +Number basePrice
        +Number __v
    }

    class Booking {
        +ObjectId _id
        +ObjectId userId
        +ObjectId rideId
        +ObjectId poolId
        +BookingStatus status
        +Number price
        +String paymentId
        +Date createdAt
    }

    class RideController {
        +createRide(req, res)
        +getRide(req, res)
    }

    class BookingController {
        +createBooking(req, res)
        +cancelBooking(req, res)
    }

    class PoolController {
        +getAvailablePools(req, res)
        +triggerMatching(req, res)
    }

    class PoolMatcher {
        -Number SEARCH_RADIUS_KM
        -Number MATCHING_WINDOW_MINUTES
        +matchRides()
        -getUnmatchedRides()
        -matchSingleRide(ride)
        -findCompatiblePools(ride)
        -findBestPool(ride, pools)
        -addRideToPool(ride, pool)
        -createNewPool(ride)
    }

    class RouteOptimizer {
        +optimizeRoute(stops)
        +calculateDetour(direct, pool)
        +validateDetourTolerance(direct, pool)
        +calculatePassengerRouteDistance(route, rideId)
    }

    class PricingEngine {
        +calculatePrice(factors)
        +isPeakHour(date)
        +calculateDemand(pending, available)
    }

    User "1" -- "*" Ride : creates
    User "1" -- "*" Booking : makes
    Ride "*" -- "0..1" Pool : belongs to
    Ride "1" -- "0..1" Booking : has
    Pool "1" -- "*" Ride : contains
    Booking "*" -- "0..1" Pool : references
    
    RideController ..> Ride : uses
    RideController ..> PoolMatcher : triggers
    RideController ..> PricingEngine : calculates price
    
    BookingController ..> Booking : creates/updates
    BookingController ..> Ride : updates
    BookingController ..> Pool : updates capacity
    BookingController ..> PricingEngine : calculates price
    
    PoolController ..> Pool : queries
    PoolController ..> PoolMatcher : triggers
    
    PoolMatcher ..> Ride : reads/updates
    PoolMatcher ..> Pool : creates/updates
    PoolMatcher ..> RouteOptimizer : optimizes routes
    
    RouteOptimizer ..> Pool : calculates distances
```

---

## Design Patterns Used

### 1. **Controller-Service Pattern**
**Purpose**: Separation of HTTP concerns from business logic

**Implementation**:
```
Controllers (RideController, BookingController, PoolController)
    ↓ delegate business logic to
Services (PoolMatcher, RouteOptimizer, PricingEngine)
    ↓ interact with
Models (Ride, Pool, Booking, User)
```

**Benefits**:
- Clear separation of concerns
- Testable business logic
- Reusable services

---

### 2. **Repository Pattern** (via Mongoose)
**Purpose**: Abstract data access layer

**Implementation**:
```typescript
// Mongoose serves as repository
Ride.find({ status: 'PENDING' })
Pool.findOneAndUpdate({ _id, __v }, update)
```

**Benefits**:
- Database abstraction
- Easy to mock for testing
- Consistent API

---

### 3. **Strategy Pattern** (Dynamic Pricing)
**Purpose**: Encapsulate pricing algorithm

**Implementation**:
```typescript
class PricingEngine {
  static calculatePrice(factors: PricingFactors): number {
    // Strategy can be swapped based on business rules
    return basePrice * demandMultiplier * timeMultiplier * poolDiscount;
  }
}
```

**Benefits**:
- Easy to add new pricing strategies
- Testable in isolation
- Configurable via environment

---

### 4. **Factory Pattern** (Model Creation)
**Purpose**: Standardize object creation

**Implementation**:
```typescript
// Creating a new pool
const pool = new Pool({
  rideIds: [ride._id],
  route: [...],
  status: PoolStatus.OPEN,
});
```

**Benefits**:
- Consistent initialization
- Validation built-in
- Extensible

---

### 5. **Singleton Pattern** (Database Connection)
**Purpose**: Single database connection instance

**Implementation**:
```typescript
export const connectDatabase = async () => {
  await mongoose.connect(config.mongodbUri);
  // Connection is reused across the app
};
```

**Benefits**:
- Connection pooling
- Resource efficiency
- No duplicate connections

---

### 6. **Middleware Pattern** (Express)
**Purpose**: Chain of responsibility for request processing

**Implementation**:
```typescript
app.use(helmet());        // Security
app.use(rateLimiter);     // Rate limiting
app.use(validation);      // Input validation
app.use(errorHandler);    // Error handling
```

**Benefits**:
- Composable request processing
- Cross-cutting concerns
- DRY principle

---

### 7. **Optimistic Locking Pattern**
**Purpose**: Concurrency control without blocking

**Implementation**:
```typescript
Pool.findOneAndUpdate(
  { _id: poolId, __v: currentVersion }, // Check version
  { $inc: { __v: 1 } },                 // Increment version
  { new: true }
);
```

**Benefits**:
- High concurrency
- No deadlocks
- Better performance

---

## Component Interactions

### Ride Creation Sequence
```
Client
  ↓ POST /api/v1/rides
RideController.createRide()
  ↓ validate input
ValidationMiddleware
  ↓ calculate distance
GeoUtils.calculateDistance()
  ↓ calculate price
PricingEngine.calculatePrice()
  ↓ save ride
Ride.save()
  ↓ trigger matching (async)
PoolMatcher.matchRides()
  ↓ response
Client receives rideId
```

### Matching Sequence
```
Background Timer (30s)
  ↓
PoolMatcher.matchRides()
  ↓ fetch pending rides
Ride.find({ status: PENDING })
  ↓ for each ride
PoolMatcher.findCompatiblePools()
  ↓ geospatial query
Pool.find({ $near: pickup })
  ↓ optimize route
RouteOptimizer.optimizeRoute()
  ↓ validate detour
RouteOptimizer.validateDetourTolerance()
  ↓ update pool (with version check)
Pool.findOneAndUpdate({ __v: version })
  ↓ update ride
Ride.update({ status: MATCHED })
```

### Booking Sequence
```
Client
  ↓ POST /api/v1/bookings
BookingController.createBooking()
  ↓ find ride
Ride.findById()
  ↓ check pool
Pool.findById()
  ↓ calculate final price
PricingEngine.calculatePrice()
  ↓ create booking
Booking.save()
  ↓ update ride
Ride.update({ status: CONFIRMED })
  ↓ response
Client receives bookingId
```

---

## Data Models

### Ride Model
```typescript
{
  _id: ObjectId,
  userId: ObjectId,             // Reference to User
  passengerCount: Number,       // 1-4
  luggage: [LuggageSize],       // ['SMALL', 'MEDIUM']
  pickupLocation: {
    type: 'Point',
    coordinates: [lon, lat],
    address: String
  },
  dropoffLocation: {...},
  requestedTime: Date,
  status: RideStatus,           // PENDING, MATCHED, CONFIRMED
  poolId: ObjectId,             // Reference to Pool
  estimatedPrice: Number,
  finalPrice: Number,
  directDistance: Number,
  createdAt: Date
}
```

### Pool Model
```typescript
{
  _id: ObjectId,
  rideIds: [ObjectId],          // References to Rides
  route: [RouteStop],           // Optimized route
  totalSeats: Number,           // 4
  availableSeats: Number,       // 0-4
  totalLuggageUnits: Number,    // 6
  availableLuggageUnits: Number,// 0-6
  status: PoolStatus,           // OPEN, FULL, IN_PROGRESS
  totalDistance: Number,
  basePrice: Number,
  __v: Number,                  // Version for optimistic locking
  createdAt: Date
}
```

### RouteStop
```typescript
{
  location: {
    type: 'Point',
    coordinates: [lon, lat],
    address: String
  },
  type: 'PICKUP' | 'DROPOFF',
  rideId: ObjectId,
  passengerId: ObjectId,
  estimatedTime: Date
}
```

---

## Error Handling Strategy

### Custom Error Class
```typescript
class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string
  ) {
    super(message);
  }
}
```

### Error Flow
```
Exception Occurs
  ↓
Try-Catch Block
  ↓
throw new AppError()
  ↓
Express Error Middleware
  ↓
errorHandler()
  ↓
Log Error (Winston)
  ↓
Return Standardized JSON
```

### Response Format
```json
{
  "success": false,
  "error": {
    "code": "POOL_FULL",
    "message": "No available seats in pool"
  },
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

---

## Concurrency Handling

### Optimistic Locking Flow
```
User A reads Pool (version: 5)
User B reads Pool (version: 5)
  ↓
User A updates Pool (version: 5 → 6) ✓ Success
User B updates Pool (version: 5 → 6) ✗ Conflict
  ↓
User B retries
  ↓
User B reads Pool (version: 6)
User B updates Pool (version: 6 → 7) ✓ Success
```

### Retry Mechanism
```typescript
let retries = 0;
while (retries < MAX_RETRIES) {
  try {
    await Pool.findOneAndUpdate({ _id, __v });
    break;
  } catch (error) {
    retries++;
    await sleep(RETRY_DELAY * 2^retries); // Exponential backoff
  }
}
```

---

## Indexing Strategy

### Ride Collection
```javascript
db.rides.createIndex({ "status": 1, "createdAt": -1 });
db.rides.createIndex({ "pickupLocation": "2dsphere" });
db.rides.createIndex({ "poolId": 1 });
db.rides.createIndex({ "userId": 1, "status": 1 });
```

### Pool Collection
```javascript
db.pools.createIndex({ "status": 1, "availableSeats": 1 });
db.pools.createIndex({ "route.location": "2dsphere" });
db.pools.createIndex({ "__v": 1 });
```

### Query Optimization
- **Geospatial queries**: Use `$near` with 2dsphere index
- **Range queries**: Use compound index on status + time
- **Writes**: Optimistic locking prevents write conflicts

---

## API Response Format

### Success Response
```json
{
  "success": true,
  "data": {
    "rideId": "507f1f77bcf86cd799439011",
    "estimatedPrice": 45.50
  },
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid passenger count"
  },
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

---

## Testing Strategy

### Unit Tests
- **Models**: Validation, schema correctness
- **Algorithms**: PricingEngine, RouteOptimizer
- **Utils**: GeoUtils, distance calculations

### Integration Tests
- **API Endpoints**: Request/response validation
- **Database**: CRUD operations
- **Concurrency**: Optimistic locking

### Load Tests
- **Apache Bench**: 100 RPS simulation
- **Artillery**: Concurrent user simulation
- **Metrics**: Latency, throughput, error rate

---

## Security Measures

### Input Validation
- **Joi Schemas**: Strict type checking
- **Sanitization**: Remove malicious input
- **Range Checks**: Min/max values

### Rate Limiting
- **User-level**: 100 requests/minute
- **Global**: 10,000 requests/minute
- **Sliding Window**: Prevents burst attacks

### Database Security
- **Parameterized Queries**: Mongoose prevents NoSQL injection
- **Connection Encryption**: TLS for MongoDB
- **Access Control**: Role-based permissions

---

## Conclusion

The low-level design implements:
- **Clean Architecture**: Separation of concerns
- **Design Patterns**: Controller-Service, Strategy, Optimistic Locking
- **Concurrency Control**: Version-based locking
- **Performance**: Indexed queries, connection pooling
- **Scalability**: Stateless design, async processing
