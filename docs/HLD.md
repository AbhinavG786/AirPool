# High-Level Design (HLD)

## System Overview

AirPool is a smart airport ride pooling backend system that groups passengers into shared cabs while optimizing routes and pricing in real-time.

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         CLIENT LAYER                             │
│  (Mobile Apps, Web Apps, Third-party Integrations)               │
└───────────────────────────┬─────────────────────────────────────┘
                            │ HTTPS/REST
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                      API GATEWAY LAYER                           │
│  ┌──────────────┐  ┌───────────────┐  ┌────────────────┐       │
│  │ Rate Limiter │  │  Helmet       │  │  CORS          │       │
│  │ 100 req/min  │  │  (Security)   │  │  (Cross-origin)│       │
│  └──────────────┘  └───────────────┘  └────────────────┘       │
└───────────────────────────┬─────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                     APPLICATION LAYER                            │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                    Express.js Server                      │   │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────┐         │   │
│  │  │   Ride     │  │  Booking   │  │    Pool    │         │   │
│  │  │ Controller │  │ Controller │  │ Controller │         │   │
│  │  └─────┬──────┘  └─────┬──────┘  └─────┬──────┘         │   │
│  │        │               │               │                 │   │
│  │        └───────────────┴───────────────┘                 │   │
│  │                        │                                 │   │
│  │                        ▼                                 │   │
│  │  ┌─────────────────────────────────────────────┐        │   │
│  │  │          Validation Middleware               │        │   │
│  │  │  (Joi Schema Validation)                     │        │   │
│  │  └─────────────────────────────────────────────┘        │   │
│  └──────────────────────────────────────────────────────────┘   │
└───────────────────────────┬─────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                     BUSINESS LOGIC LAYER                         │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────┐  │
│  │  Pool Matcher    │  │ Route Optimizer  │  │ Pricing      │  │
│  │  O(n × m × k)    │  │   O(n²) TSP     │  │ Engine O(1)  │  │
│  └──────────────────┘  └──────────────────┘  └──────────────┘  │
│            ▲                                                     │
│            │ Periodic Trigger (30s)                             │
│  ┌─────────┴──────────────────────────────────────────────┐    │
│  │            Background Matching Service                  │    │
│  │  (setInterval: matches pending rides every 30 seconds)  │    │
│  └─────────────────────────────────────────────────────────┘    │
└───────────────────────────┬─────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                       DATA ACCESS LAYER                          │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                   Mongoose ODM                            │   │
│  │  ┌────────┐  ┌────────┐  ┌────────┐  ┌────────┐         │   │
│  │  │  User  │  │  Ride  │  │  Pool  │  │Booking │         │   │
│  │  │ Model  │  │ Model  │  │ Model  │  │ Model  │         │   │
│  │  └────────┘  └────────┘  └────────┘  └────────┘         │   │
│  └──────────────────────────────────────────────────────────┘   │
└───────────────────────────┬─────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                      DATABASE LAYER                              │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                    MongoDB                                │   │
│  │  ┌────────────────────────────────────────────────────┐  │   │
│  │  │  Collections: users, rides, pools, bookings        │  │   │
│  │  │  Indexes: Geospatial (2dsphere), Compound, Unique  │  │   │
│  │  │  Connection Pool: 100 max connections              │  │   │
│  │  └────────────────────────────────────────────────────┘  │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

---

## Core Components

### 1. API Gateway Layer
- **Rate Limiter**: 100 req/min per user, 10K/min global
- **Security**: Helmet.js for HTTP headers
- **CORS**: Cross-origin resource sharing
- **Request Timeout**: 5 seconds

### 2. Application Layer
- **Express.js**: HTTP server and routing
- **Controllers**: Handle HTTP requests/responses
- **Middleware**: Validation, error handling, rate limiting

### 3. Business Logic Layer
- **Pool Matcher**: Groups rides into pools
- **Route Optimizer**: Optimizes pickup/dropoff sequence
- **Pricing Engine**: Dynamic pricing with surge/discount
- **Background Service**: Periodic matching every 30s

### 4. Data Access Layer
- **Mongoose ODM**: Object-Document Mapping
- **Models**: Schema definitions and validation
- **Optimistic Locking**: Version control for concurrency

### 5. Database Layer
- **MongoDB**: NoSQL document database
- **Geospatial Indexes**: Fast location queries
- **Connection Pooling**: 100 concurrent connections

---

## Data Flow

### Create Ride Flow
```
1. Client → POST /api/v1/rides
2. Rate Limiter → Check request limit
3. Validation → Validate request body
4. RideController → Create ride document
5. PricingEngine → Calculate estimated price
6. MongoDB → Save ride (status: PENDING)
7. PoolMatcher → Trigger async matching
8. Response → Return ride ID and price
```

### Matching Flow (Background)
```
1. Cron Job → Trigger every 30 seconds
2. PoolMatcher → Fetch PENDING rides (last 5 min)
3. For each ride:
   a. Find compatible pools (geospatial query)
   b. Calculate route optimization
   c. Validate constraints (seats, luggage, detour)
   d. Add to best pool OR create new pool
4. MongoDB → Update ride (status: MATCHED)
5. MongoDB → Update pool (route, capacity)
```

### Booking Flow
```
1. Client → POST /api/v1/bookings
2. BookingController → Find ride
3. PricingEngine → Calculate final price (with pool discount)
4. MongoDB → Create booking (with optimistic lock)
5. MongoDB → Update pool capacity (atomic)
6. MongoDB → Update ride (status: CONFIRMED)
7. Response → Return booking ID and price
```

### Cancellation Flow
```
1. Client → DELETE /api/v1/bookings/:id
2. BookingController → Find booking
3. MongoDB → Update booking (status: CANCELLED)
4. MongoDB → Update ride (status: CANCELLED)
5. MongoDB → Release pool capacity (atomic)
6. Response → Return success
```

---

## Scalability Strategies

### Horizontal Scaling
- **Load Balancer**: Distribute traffic across multiple servers
- **Stateless Design**: No session state on servers
- **Database Replication**: Primary-secondary setup

### Vertical Scaling
- **Connection Pooling**: 100 max MongoDB connections
- **Async Processing**: Non-blocking I/O with Node.js
- **Background Jobs**: Matching runs asynchronously

### Caching Strategy
- **In-Memory Cache**: For frequent queries (pools, rides)
- **TTL**: 30 seconds for cached data
- **Cache Invalidation**: On updates

### Geographic Distribution
- **Database Sharding**: By geographic region
- **CDN**: For static assets
- **Multi-Region Deployment**: Reduce latency

---

## Performance Targets

| Metric | Target | Strategy |
|--------|--------|----------|
| Concurrent Users | 10,000 | Connection pooling, async |
| Requests/Second | 100 | Rate limiting, caching |
| Latency | < 300ms | Indexed queries, optimized algorithms |
| Availability | 99.9% | Replication, health checks |

---

## Security Considerations

### Authentication & Authorization
- **Future**: JWT tokens for user auth
- **API Keys**: For third-party integrations

### Data Protection
- **Encryption**: HTTPS/TLS for transport
- **Input Validation**: Joi schemas
- **SQL Injection**: Mongoose parameterized queries

### Rate Limiting
- **User-Level**: 100 requests/minute
- **Global**: 10,000 requests/minute
- **DDoS Protection**: IP-based blocking

---

## Monitoring & Logging

### Logging
- **Winston**: Structured logging
- **Levels**: error, warn, info, debug
- **Format**: JSON with timestamps

### Health Checks
- **Endpoint**: GET /health
- **Database**: Check MongoDB connection
- **Frequency**: Every 30 seconds

### Metrics (Future)
- **Prometheus**: Metrics collection
- **Grafana**: Visualization
- **Alerts**: On SLA violations

---

## Disaster Recovery

### Backup Strategy
- **Daily Backups**: Full MongoDB dump
- **Point-in-Time Recovery**: Oplog replay
- **Retention**: 30 days

### Failover
- **Database**: Automatic replica set failover
- **Application**: Load balancer health checks
- **RTO**: < 5 minutes
- **RPO**: < 1 minute

---

## Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Runtime | Node.js | JavaScript runtime |
| Framework | Express.js | Web framework |
| Language | TypeScript | Type safety |
| Database | MongoDB | NoSQL database |
| ODM | Mongoose | Object modeling |
| Validation | Joi | Schema validation |
| Logging | Winston | Structured logging |
| Security | Helmet | HTTP headers |

---

## Future Enhancements

1. **Real-time Updates**: WebSockets for live tracking
2. **Machine Learning**: Predict demand patterns
3. **Payment Integration**: Stripe/PayPal
4. **Notifications**: SMS/Push notifications
5. **Analytics Dashboard**: Admin panel
6. **Multi-language Support**: i18n
7. **Mobile SDKs**: iOS/Android libraries
