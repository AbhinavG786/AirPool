/**
 * AirPool - Comprehensive API Test Suite
 *
 * Tests ALL endpoints via HTTP against the running dev server.
 * No direct MongoDB access — users are created through the API.
 *
 * Run:  npx ts-node tests/run-tests.ts
 * Pre:  npm run dev  (server must be running)
 */

import dotenv from 'dotenv';
dotenv.config();

const BASE_URL = `http://localhost:${process.env.PORT || 3000}`;

// ── State shared across tests ────────────────────────────
let userIds: string[] = [];
let rideIds: string[] = [];
let poolId = '';
let bookingId = '';
let passed = 0;
let failed = 0;

// ── Helpers ──────────────────────────────────────────────
async function req(method: string, path: string, body?: any): Promise<any> {
  const opts: RequestInit = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${BASE_URL}${path}`, opts);
  const data = await res.json();
  return { status: res.status, data };
}

function log(label: string, ok: boolean, detail?: string) {
  const icon = ok ? '✅' : '❌';
  ok ? passed++ : failed++;
  console.log(`${icon} ${label}${detail ? ' — ' + detail : ''}`);
}

// ── 1. Health Check ──────────────────────────────────────
async function testHealthCheck() {
  console.log('\n━━━ TEST 1: Health Check ━━━');
  const { status, data } = await req('GET', '/health');
  log('GET /health', status === 200 && data.success, `status=${status}`);
}

// ── 2. 404 Handler ───────────────────────────────────────
async function test404() {
  console.log('\n━━━ TEST 2: 404 Handler ━━━');
  const { status } = await req('GET', '/api/v1/nonexistent');
  log('Unknown route returns 404', status === 404, `status=${status}`);
}

// ── 3. Create Users (via API) ────────────────────────────
async function testCreateUsers() {
  console.log('\n━━━ TEST 3: Create Users (POST /api/v1/users) ━━━');

  const users = [
    { name: 'Alice Johnson', email: `alice+${Date.now()}@test.com`, phone: '+911111111111' },
    { name: 'Bob Smith', email: `bob+${Date.now()}@test.com`, phone: '+912222222222' },
    { name: 'Charlie Brown', email: `charlie+${Date.now()}@test.com`, phone: '+913333333333' },
    { name: 'Diana Prince', email: `diana+${Date.now()}@test.com`, phone: '+914444444444' },
  ];

  for (const u of users) {
    const { status, data } = await req('POST', '/api/v1/users', u);
    const ok = status === 201 && data.success;
    if (data.data?.userId) userIds.push(data.data.userId);
    log(`Create User (${u.name})`, ok, `userId=${data.data?.userId}`);
    if (!ok) console.log('  Error:', JSON.stringify(data));
  }
}

// ── 4. Duplicate User (should 409) ───────────────────────
async function testDuplicateUser() {
  console.log('\n━━━ TEST 4: Duplicate User Email ━━━');
  // Re-use the email that was just created for Alice
  // We need to create a new user with a known email first, then try again
  const email = `duplicate+${Date.now()}@test.com`;
  await req('POST', '/api/v1/users', { name: 'Dup Test', email, phone: '+910000000000' });
  const { status, data } = await req('POST', '/api/v1/users', { name: 'Dup Test 2', email, phone: '+910000000001' });
  log('Duplicate email rejected', status === 409, `code=${data.error?.code}`);
}

// ── 5. Validation — Empty Ride Body ──────────────────────
async function testValidation() {
  console.log('\n━━━ TEST 5: Validation — Empty Body ━━━');
  const { status, data } = await req('POST', '/api/v1/rides', {});
  log('Empty body rejected', status === 400, `code=${data.error?.code}`);
}

// ── 6. Create Rides ──────────────────────────────────────
async function testCreateRides() {
  console.log('\n━━━ TEST 6: Create Rides (POST /api/v1/rides) ━━━');

  if (userIds.length < 3) {
    log('Create Rides', false, 'Not enough users created');
    return;
  }

  const rides = [
    {
      userId: userIds[0], passengerCount: 1, luggage: ['SMALL'],
      pickupLocation: { latitude: 19.0896, longitude: 72.8656, address: 'Mumbai Airport' },
      dropoffLocation: { latitude: 19.0760, longitude: 72.8777, address: 'Andheri West' },
      requestedTime: new Date(Date.now() + 3600000).toISOString(),
    },
    {
      userId: userIds[1], passengerCount: 2, luggage: ['MEDIUM', 'SMALL'],
      pickupLocation: { latitude: 19.0896, longitude: 72.8656, address: 'Mumbai Airport' },
      dropoffLocation: { latitude: 19.0759, longitude: 72.8776, address: 'Andheri East' },
      requestedTime: new Date(Date.now() + 3600000).toISOString(),
    },
    {
      userId: userIds[2], passengerCount: 1, luggage: ['LARGE'],
      pickupLocation: { latitude: 19.0896, longitude: 72.8656, address: 'Mumbai Airport' },
      dropoffLocation: { latitude: 19.1136, longitude: 72.8697, address: 'Bandra West' },
      requestedTime: new Date(Date.now() + 3600000).toISOString(),
    },
  ];

  for (let i = 0; i < rides.length; i++) {
    const { status, data } = await req('POST', '/api/v1/rides', rides[i]);
    const ok = status === 201 && data.success;
    if (data.data?.rideId) rideIds.push(data.data.rideId);
    log(`Create Ride ${i + 1} (${rides[i].dropoffLocation.address})`, ok,
      `rideId=${data.data?.rideId}, price=₹${data.data?.estimatedPrice}, dist=${data.data?.directDistance}km`);
    if (!ok) console.log('  Error:', JSON.stringify(data));
  }
}

// ── 7. Ride with invalid user (should 404) ───────────────
async function testRideInvalidUser() {
  console.log('\n━━━ TEST 7: Ride with Non-existent User ━━━');
  const { status, data } = await req('POST', '/api/v1/rides', {
    userId: '667777777777777777777777',
    passengerCount: 1,
    luggage: [],
    pickupLocation: { latitude: 19.0896, longitude: 72.8656, address: 'Mumbai Airport' },
    dropoffLocation: { latitude: 19.0760, longitude: 72.8777, address: 'Andheri West' },
    requestedTime: new Date(Date.now() + 3600000).toISOString(),
  });
  log('Non-existent user returns 404', status === 404, `code=${data.error?.code}`);
}

// ── 8. Get Ride Details ──────────────────────────────────
async function testGetRide() {
  console.log('\n━━━ TEST 8: Get Ride Details ━━━');
  if (!rideIds[0]) { log('Get Ride', false, 'no rideId available'); return; }

  const { status, data } = await req('GET', `/api/v1/rides/${rideIds[0]}`);
  log('GET /api/v1/rides/:id', status === 200 && data.success,
    `status=${data.data?.status}`);
}

// ── 9. Trigger Pool Matching ─────────────────────────────
async function testTriggerMatching() {
  console.log('\n━━━ TEST 9: Trigger Pool Matching ━━━');
  const { status, data } = await req('POST', '/api/v1/pools/match');
  const d = data.data;
  log('POST /api/v1/pools/match', status === 200 && data.success,
    `matched=${d?.matched}, poolsCreated=${d?.poolsCreated}, poolsUpdated=${d?.poolsUpdated}`);
}

// ── 10. Get Ride After Matching ──────────────────────────
async function testGetRideAfterMatch() {
  console.log('\n━━━ TEST 10: Ride Status After Matching ━━━');
  if (!rideIds[0]) { log('Get Ride After Match', false, 'no rideId'); return; }

  const { status, data } = await req('GET', `/api/v1/rides/${rideIds[0]}`);
  const ride = data.data;
  poolId = ride?.poolId?._id || ride?.poolId || '';
  log('Ride matched to pool', !!poolId, `poolId=${poolId}, status=${ride?.status}`);
}

// ── 11. Get Available Pools ──────────────────────────────
async function testGetAvailablePools() {
  console.log('\n━━━ TEST 11: Get Available Pools ━━━');
  const { status, data } = await req('GET',
    '/api/v1/pools/available?latitude=19.0896&longitude=72.8656&radiusKm=10');
  const count = data.data?.pools?.length || 0;
  log('GET /api/v1/pools/available', status === 200 && data.success,
    `${count} pool(s) found`);
  if (data.data?.pools) {
    data.data.pools.forEach((p: any, i: number) => {
      console.log(`   Pool ${i + 1}: seats=${p.availableSeats}/${p.totalSeats}, luggage=${p.availableLuggageUnits}/${p.totalLuggageUnits}, rides=${p.rideIds?.length}`);
    });
  }
}

// ── 12. Pool Query Validation ────────────────────────────
async function testPoolQueryValidation() {
  console.log('\n━━━ TEST 12: Pool Query Validation ━━━');
  const { status, data } = await req('GET', '/api/v1/pools/available?latitude=999&longitude=72.8656');
  log('Invalid latitude rejected', status === 400, `code=${data.error?.code}`);
}

// ── 13. Create Booking ───────────────────────────────────
async function testCreateBooking() {
  console.log('\n━━━ TEST 13: Create Booking ━━━');
  if (!rideIds[0]) { log('Create Booking', false, 'no rideId'); return; }

  const { status, data } = await req('POST', '/api/v1/bookings', {
    userId: userIds[0],
    rideId: rideIds[0],
  });
  bookingId = data.data?.bookingId || '';
  log('POST /api/v1/bookings', status === 201 && data.success,
    `bookingId=${bookingId}, price=₹${data.data?.price}`);
}

// ── 14. Duplicate Booking (should 409) ───────────────────
async function testDuplicateBooking() {
  console.log('\n━━━ TEST 14: Duplicate Booking ━━━');
  if (!rideIds[0]) { log('Duplicate Booking', false, 'no rideId'); return; }

  const { status, data } = await req('POST', '/api/v1/bookings', {
    userId: userIds[0],
    rideId: rideIds[0],
  });
  log('Duplicate booking rejected', status === 409, `code=${data.error?.code}`);
}

// ── 15. Booking Validation ───────────────────────────────
async function testBookingValidation() {
  console.log('\n━━━ TEST 15: Booking Validation ━━━');
  const { status, data } = await req('POST', '/api/v1/bookings', {});
  log('Empty booking body rejected', status === 400, `code=${data.error?.code}`);
}

// ── 16. Cancel Booking ───────────────────────────────────
async function testCancelBooking() {
  console.log('\n━━━ TEST 16: Cancel Booking ━━━');
  if (!bookingId) { log('Cancel Booking', false, 'no bookingId'); return; }

  const { status, data } = await req('DELETE', `/api/v1/bookings/${bookingId}`, {
    userId: userIds[0],
  });
  log('DELETE /api/v1/bookings/:id', status === 200 && data.success,
    `status=${data.data?.status}`);
}

// ── 17. Cancel by Wrong User (should fail) ───────────────
async function testCancelWrongUser() {
  console.log('\n━━━ TEST 17: Cancel by Wrong User ━━━');

  // Create a fresh ride + booking for this test
  if (userIds.length < 2 || !rideIds[1]) {
    log('Cancel by Wrong User', false, 'insufficient test data');
    return;
  }

  // Book ride 2 as Bob
  const bookRes = await req('POST', '/api/v1/bookings', {
    userId: userIds[1],
    rideId: rideIds[1],
  });

  if (!bookRes.data?.data?.bookingId) {
    log('Cancel by Wrong User', false, 'could not create test booking');
    return;
  }

  // Try to cancel Bob's booking as Alice
  const { status, data } = await req('DELETE', `/api/v1/bookings/${bookRes.data.data.bookingId}`, {
    userId: userIds[0],
  });
  log('Wrong user cancel rejected', status === 400, `code=${data.error?.code}`);
}

// ── 18. Non-existent Ride ────────────────────────────────
async function testNonExistentRide() {
  console.log('\n━━━ TEST 18: Non-existent Ride ━━━');
  const { status } = await req('GET', '/api/v1/rides/667777777777777777777777');
  log('Non-existent ride returns 404', status === 404, `status=${status}`);
}

// ── 19. Invalid ObjectId ─────────────────────────────────
async function testInvalidId() {
  console.log('\n━━━ TEST 19: Invalid ObjectId ━━━');
  const { status } = await req('GET', '/api/v1/rides/invalidid');
  log('Invalid ID returns error', status >= 400, `status=${status}`);
}

// ── 20. User Validation ──────────────────────────────────
async function testUserValidation() {
  console.log('\n━━━ TEST 20: User Validation ━━━');
  const { status, data } = await req('POST', '/api/v1/users', {});
  log('Empty user body rejected', status === 400, `code=${data.error?.code}`);
}

// ═══════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════
async function main() {
  console.log('╔══════════════════════════════════════════════╗');
  console.log('║    AirPool API — Full Test Suite (20 tests)  ║');
  console.log('╚══════════════════════════════════════════════╝');
  console.log(`  Server: ${BASE_URL}`);
  console.log(`  Time:   ${new Date().toISOString()}`);

  try {
    // Infrastructure
    await testHealthCheck();       // 1
    await test404();               // 2

    // Users
    await testCreateUsers();       // 3  (creates 4 users via API)
    await testDuplicateUser();     // 4
    await testUserValidation();    // 20

    // Rides
    await testValidation();        // 5
    await testCreateRides();       // 6  (creates 3 rides)
    await testRideInvalidUser();   // 7
    await testGetRide();           // 8

    // Matching & Pools
    await testTriggerMatching();   // 9
    await testGetRideAfterMatch(); // 10
    await testGetAvailablePools(); // 11
    await testPoolQueryValidation(); // 12

    // Bookings
    await testCreateBooking();     // 13
    await testDuplicateBooking();  // 14
    await testBookingValidation(); // 15
    await testCancelBooking();     // 16
    await testCancelWrongUser();   // 17

    // Edge cases
    await testNonExistentRide();   // 18
    await testInvalidId();         // 19

    // Summary
    console.log('\n╔══════════════════════════════════════════════╗');
    console.log(`║  RESULTS: ${passed} passed, ${failed} failed (${passed + failed} total)  `);
    console.log('╚══════════════════════════════════════════════╝');

    if (failed > 0) {
      console.log(`\n⚠️  ${failed} test(s) failed — review output above.`);
    } else {
      console.log('\n🎉 All tests passed!');
    }
  } catch (err: any) {
    console.error('\n💥 FATAL ERROR:', err.message);
    if (err.cause) console.error('Cause:', err.cause);
  }

  process.exit(failed > 0 ? 1 : 0);
}

main();
