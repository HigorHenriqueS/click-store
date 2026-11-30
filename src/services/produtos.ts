import { obterClienteBanco } from '../config/banco';

const camposDoCatalogo = {
  slug: true,
  nome: true,
  precoEmCentavos: true,
};

export function listarProdutosAtivos() {
  return obterClienteBanco().produto.findMany({
    where: { ativo: true },
    select: camposDoCatalogo,
    orderBy: [{ nome: 'asc' }, { slug: 'asc' }],
  });
}

export function consultarProdutoAtivo(slug: string) {
  return obterClienteBanco().produto.findUnique({
    where: { slug, ativo: true },
    select: camposDoCatalogo,
  });
}
