// test-prisma.ts

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Attempting to connect and fetch a user...');

  const user = await prisma.user.findFirst();

  if (user) {
    console.log('✅ Success! Found a user:', user);
  } else {
    console.log('🟡 Could not find any users, but the connection was successful.');
  }
}

main()
  .catch((e) => {
    console.error('❌ An error occurred:');
    console.error(e);
  })
  .finally(async () => {
    await prisma.$disconnect();
    console.log('Disconnected from database.');
  });