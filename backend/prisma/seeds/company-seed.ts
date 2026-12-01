import { PrismaClient } from '../../generated/prisma/client';

export async function seedCompany(prisma: PrismaClient) {
  await prisma.company.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      name: 'Academia Exemplo',
      cnpj: '00000000000000',
      email: 'contato@exemplo.com.br',
      phone: '11999999999',
      zipCode: '00000000',
      street: 'Rua Exemplo',
      number: '100',
      district: 'Centro',
      city: 'São Paulo',
      state: 'SP',
      licenseKey: 'licensa',
    },
  });

  console.log('✓ Company seed');
}
