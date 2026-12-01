import { PrismaClient, Role } from '../../generated/prisma/client';
import * as bcrypt from 'bcryptjs';

export async function seedUsers(prisma: PrismaClient) {
  const passwordHash = await bcrypt.hash('impostoeroubo', 10);

  await prisma.user.upsert({
    where: { email: 'root@blueacademy.local' },
    update: {},
    create: { name: 'root', email: 'root@blueacademy.local', passwordHash, role: Role.ADMIN, active: true },
  });

  console.log('✓ Users seed');
}
