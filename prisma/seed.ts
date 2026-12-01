import { criarClienteBanco } from '../src/config/banco';

const produtos = [
  { slug: 'guia-de-estudos', nome: 'Guia de estudos em PDF', precoEmCentavos: 1000 },
  { slug: 'kit-de-templates', nome: 'Kit de templates digitais', precoEmCentavos: 2000 },
];

async function popularCatalogo() {
  const banco = criarClienteBanco();

  try {
    await banco.produto.createMany({ data: produtos, skipDuplicates: true });
  } finally {
    await banco.$disconnect();
  }
}

popularCatalogo().catch(() => {
  console.error('Falha ao popular o catálogo. Confira a conexão e as migrações do banco.');
  process.exitCode = 1;
});
