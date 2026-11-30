import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../gerado/prisma/client';

export function criarClienteBanco() {
  const url = process.env.DATABASE_URL;

  if (!url) {
    throw new Error('Configure DATABASE_URL para conectar ao PostgreSQL.');
  }

  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

let clienteBanco: PrismaClient | undefined;

export function obterClienteBanco() {
  if (!clienteBanco) {
    clienteBanco = criarClienteBanco();
  }
  return clienteBanco;
}
