import { createHash, randomBytes } from 'node:crypto';
import { obterClienteBanco } from '../config/banco';
import type { DadosPedido } from '../schemas/pedido';

const camposPublicos = {
  id: true,
  nomeProduto: true,
  quantidade: true,
  totalEmCentavos: true,
  criadoEm: true,
};

function gerarHash(chave: string) {
  return createHash('sha256').update(chave).digest('hex');
}

export async function criarPedido(dados: DadosPedido) {
  const banco = obterClienteBanco();
  const produto = await banco.produto.findUnique({
    where: { slug: dados.slugProduto, ativo: true },
    select: { id: true, nome: true, precoEmCentavos: true },
  });

  if (!produto) {
    return null;
  }

  const chaveConsulta = randomBytes(32).toString('base64url');
  const pedido = await banco.pedido.create({
    data: {
      produtoId: produto.id,
      nomeProduto: produto.nome,
      quantidade: dados.quantidade,
      totalEmCentavos: produto.precoEmCentavos * dados.quantidade,
      nomeCliente: dados.nomeCliente,
      emailCliente: dados.emailCliente,
      hashChaveConsulta: gerarHash(chaveConsulta),
    },
    select: camposPublicos,
  });

  return { pedido, chaveConsulta };
}

export function consultarPedido(id: string, chaveConsulta: string) {
  return obterClienteBanco().pedido.findUnique({
    where: { id, hashChaveConsulta: gerarHash(chaveConsulta) },
    select: camposPublicos,
  });
}
