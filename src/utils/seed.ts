import mongoose from 'mongoose';
import User from '../models/User';
import config from '../config';
import logger from '../utils/logger';

const sampleUsers = [
  {
    name: 'Alice Johnson',
    email: 'alice@example.com',
    phone: '+919876543210',
  },
  {
    name: 'Bob Smith',
    email: 'bob@example.com',
    phone: '+919876543211',
  },
  {
    name: 'Charlie Brown',
    email: 'charlie@example.com',
    phone: '+919876543212',
  },
  {
    name: 'Diana Prince',
    email: 'diana@example.com',
    phone: '+919876543213',
  },
  {
    name: 'Eve Wilson',
    email: 'eve@example.com',
    phone: '+919876543214',
  },
];

async function seedDatabase() {
  try {
    // Connect to database
    await mongoose.connect(config.mongodbUri);
    logger.info('Connected to MongoDB');

    // Clear existing data
    await User.deleteMany({});
    logger.info('Cleared existing users');

    // Insert sample users
    const users = await User.insertMany(sampleUsers);
    logger.info(`Created ${users.length} sample users`);

    // Print user IDs for reference
    console.log('\n=== Sample User IDs ===');
    users.forEach((user) => {
      console.log(`${user.name}: ${user._id}`);
    });

    console.log('\n✅ Database seeded successfully!');
    console.log('\nNext steps:');
    console.log('1. Use these user IDs in your API requests');
    console.log('2. Create rides: POST /api/v1/rides');
    console.log('3. Trigger matching: POST /api/v1/pools/match');
    console.log('4. Check results: GET /api/v1/rides/:id\n');

    process.exit(0);
  } catch (error) {
    logger.error('Error seeding database:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  seedDatabase();
}

export default seedDatabase;
