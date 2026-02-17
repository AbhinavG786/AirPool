# Dynamic Pricing Formula

## Overview
The AirPool dynamic pricing system calculates ride prices based on multiple factors to balance supply and demand while incentivizing ride pooling.

---

## Pricing Formula

```
finalPrice = basePrice × demandMultiplier × timeMultiplier × poolDiscount
```

### Components

#### 1. Base Price
```
basePrice = baseRatePerKm × distance
```
- **baseRatePerKm**: ₹2.50 per km (configurable)
- **distance**: Direct distance from pickup to dropoff (Haversine formula)

**Example**:
- Distance: 10 km
- Base Price: 2.50 × 10 = ₹25.00

---

#### 2. Demand Multiplier (Surge Pricing)
```
demandMultiplier = 1 + (currentDemand × maxDemandMultiplier)
```
- **currentDemand**: Ratio of pending rides to available capacity (0-1)
- **maxDemandMultiplier**: 0.5 (configurable)

**Calculation**:
```
currentDemand = pendingRidesCount / (availablePoolsCount × maxPoolSize)
currentDemand = min(1.0, currentDemand)  // Cap at 1.0
```

**Example**:
- Pending Rides: 100
- Available Pools: 30 (max 4 seats each = 120 capacity)
- Current Demand: 100 / 120 = 0.83
- Demand Multiplier: 1 + (0.83 × 0.5) = 1.415

**Surge Levels**:
| Demand | Multiplier | Description |
|--------|-----------|-------------|
| 0-20% | 1.0 - 1.1x | Low demand |
| 20-50% | 1.1 - 1.25x | Moderate demand |
| 50-80% | 1.25 - 1.4x | High demand |
| 80-100% | 1.4 - 1.5x | Peak demand |

---

#### 3. Time Multiplier (Peak Hour Pricing)
```
timeMultiplier = isPeakHour ? 1.3 : 1.0
```

**Peak Hours**:
- Morning: 6:00 AM - 10:00 AM
- Evening: 5:00 PM - 9:00 PM

**Example**:
- 8:00 AM (peak): Multiplier = 1.3
- 2:00 PM (off-peak): Multiplier = 1.0

---

#### 4. Pool Discount
```
poolDiscount = 1 - (poolDiscountPerPerson × max(0, poolSize - 1))
poolDiscount = max(0.5, poolDiscount)  // Minimum 50% of base price
```
- **poolDiscountPerPerson**: 15% discount per additional passenger
- **poolSize**: Number of rides in the pool

**Example**:
| Pool Size | Discount | Multiplier |
|-----------|----------|------------|
| 1 (solo) | 0% | 1.0 |
| 2 | 15% | 0.85 |
| 3 | 30% | 0.70 |
| 4 | 45% | 0.55 |
| 5+ | 50% | 0.50 (capped) |

---

## Complete Example

### Scenario 1: Off-Peak, Low Demand, Solo Ride
- **Distance**: 10 km
- **Time**: 2:00 PM (off-peak)
- **Demand**: 20% (low)
- **Pool Size**: 1 (solo)

**Calculation**:
```
basePrice = 2.50 × 10 = ₹25.00
demandMultiplier = 1 + (0.20 × 0.5) = 1.10
timeMultiplier = 1.0
poolDiscount = 1.0

finalPrice = 25.00 × 1.10 × 1.0 × 1.0 = ₹27.50
```

---

### Scenario 2: Peak Hour, High Demand, Pooled Ride
- **Distance**: 10 km
- **Time**: 8:00 AM (peak)
- **Demand**: 80% (high)
- **Pool Size**: 3 (pooled)

**Calculation**:
```
basePrice = 2.50 × 10 = ₹25.00
demandMultiplier = 1 + (0.80 × 0.5) = 1.40
timeMultiplier = 1.3
poolDiscount = 1 - (0.15 × 2) = 0.70

finalPrice = 25.00 × 1.40 × 1.3 × 0.70 = ₹31.85
```

---

### Scenario 3: Peak Hour, Maximum Demand, Maximum Pool
- **Distance**: 15 km
- **Time**: 6:00 PM (peak)
- **Demand**: 100% (maximum)
- **Pool Size**: 5 (full pool)

**Calculation**:
```
basePrice = 2.50 × 15 = ₹37.50
demandMultiplier = 1 + (1.0 × 0.5) = 1.50
timeMultiplier = 1.3
poolDiscount = 0.50 (capped at 50%)

finalPrice = 37.50 × 1.50 × 1.3 × 0.50 = ₹36.56
```

---

## Pricing Comparison Table

| Scenario | Distance | Demand | Peak? | Pool | Base | Final | Savings |
|----------|---------|--------|-------|------|------|-------|---------|
| Solo Off-Peak Low | 10 km | 20% | No | 1 | ₹25 | ₹27.50 | - |
| Solo Peak High | 10 km | 80% | Yes | 1 | ₹25 | ₹45.50 | - |
| Pool Off-Peak Low | 10 km | 20% | No | 3 | ₹25 | ₹19.25 | 30% |
| Pool Peak High | 10 km | 80% | Yes | 3 | ₹25 | ₹31.85 | 30% |
| MaxPool Peak Max | 15 km | 100% | Yes | 5 | ₹37.50 | ₹36.56 | 50% |

---

## Configuration Parameters

All pricing parameters are configurable via environment variables:

```env
BASE_RATE_PER_KM=2.5
PEAK_HOUR_MULTIPLIER=1.3
POOL_DISCOUNT_PER_PERSON=0.15
MAX_DEMAND_MULTIPLIER=0.5
```

---

## Price Estimation vs Final Price

### Estimated Price (at ride creation)
- Calculated assuming **solo ride** (poolSize = 1)
- Uses current demand at time of request
- Shown to user when creating ride

### Final Price (at booking)
- Calculated with **actual pool size**
- Applies pool discount
- May be lower than estimated price

**Example**:
```
User creates ride:
  estimatedPrice = ₹45.50 (solo, peak, high demand)

Ride gets matched to pool with 2 other passengers:
  finalPrice = ₹31.85 (pool of 3, 30% discount)

User saves: ₹13.65 (30%)
```

---

## Business Logic

### Incentives
1. **Pool Discount**: Encourages ride sharing
2. **Surge Pricing**: Balances supply and demand
3. **Peak Hour**: Manages high-traffic times

### Fairness
- All passengers in a pool pay the same discounted rate
- Price locked at booking time
- Transparent pricing formula

### Dynamic Adjustment
- Demand recalculated every 30 seconds
- Pool discounts applied in real-time
- Peak hours pre-configured (can be ML-based in future)

---

## Future Enhancements

1. **Distance-Based Tiers**: Different rates for short/medium/long trips
2. **Weather Factor**: Higher prices during rain/snow
3. **Event-Based Surge**: Concert/sports events
4. **User Loyalty**: Discount for frequent users
5. **Predictive Pricing**: ML-based demand forecasting
6. **Airport Fees**: Additional surcharge for airport trips
7. **Wait Time Factor**: Compensation for detour time

---

## API Implementation

### Calculate Price Endpoint
```typescript
PricingEngine.calculatePrice({
  baseDistance: 10,      // km
  currentDemand: 0.80,   // 80%
  isPeakHour: true,      // 8:00 AM
  poolSize: 3            // 3 rides in pool
})
// Returns: 31.85
```

### Response Format
```json
{
  "basePrice": 25.00,
  "demandMultiplier": 1.40,
  "timeMultiplier": 1.30,
  "poolDiscount": 0.70,
  "finalPrice": 31.85,
  "breakdown": {
    "distance": 10,
    "demand": "80%",
    "peakHour": true,
    "poolSize": 3,
    "savings": "30%"
  }
}
```

---

## Conclusion

The dynamic pricing formula:
- **Balances** supply and demand
- **Incentivizes** ride pooling (up to 50% savings)
- **Manages** peak hour congestion
- **Provides** transparent, fair pricing
- **Remains** configurable for business needs
