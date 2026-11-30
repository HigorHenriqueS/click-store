import { json, Router } from 'express';
import { z } from 'zod';
import { criarPedidoSchema } from '../schemas/pedido';
import { consultarStatusPagamento, iniciarCheckout } from '../services/pagamentos';
import { consultarPedido, criarPedido } from '../services/pedidos';

export const rotasPedidos = Router();
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function obterChaveConsulta(autorizacao: string | undefined) {
  return autorizacao?.match(/^Bearer ([\w-]{43})$/i)?.[1];
}

rotasPedidos.use((_requisicao, resposta, proximo) => {
  resposta.set('Cache-Control', 'no-store');
  proximo();
});

rotasPedidos.post('/', json({ limit: '8kb' }), async (requisicao, resposta) => {
  const validacao = criarPedidoSchema.safeParse(requisicao.body ?? {});

  if (!validacao.success) {
    const { fieldErrors, formErrors } = z.flattenError(validacao.error);
    resposta.status(400).json({
      erro: formErrors[0] ?? 'Confira os dados do pedido.',
      campos: fieldErrors,
    });
    return;
  }

  const resultado = await criarPedido(validacao.data);

  if (!resultado) {
    resposta.status(404).json({ erro: 'Produto não encontrado.' });
    return;
  }

  resposta.status(201).location(`/api/pedidos/${resultado.pedido.id}`).json(resultado);
});

rotasPedidos.get('/:id', async (requisicao, resposta) => {
  const { id } = requisicao.params;
  const chave = obterChaveConsulta(requisicao.get('Authorization'));
  const pedido = chave && uuid.test(id) ? await consultarPedido(id, chave) : null;

  if (!pedido) {
    resposta.status(404).json({ erro: 'Pedido não encontrado.' });
    return;
  }

  resposta.json(pedido);
});

rotasPedidos.post('/:id/pagamento', async (requisicao, resposta) => {
  const { id } = requisicao.params;
  const chave = obterChaveConsulta(requisicao.get('Authorization'));
  const resultado = chave && uuid.test(id) ? await iniciarCheckout(id, chave) : null;

  if (!resultado || resultado.tipo === 'pedido-ausente') {
    resposta.status(404).json({ erro: 'Pedido não encontrado.' });
    return;
  }

  if (resultado.tipo === 'configuracao-incompleta') {
    resposta.status(503).json({ codigo: 'STRIPE_CONFIGURACAO_INCOMPLETA', erro: 'Falta configurar a chave publicável de teste do Stripe.' });
    return;
  }

  if (resultado.tipo === 'sessao-indisponivel') {
    resposta.status(409).json({ erro: 'Este pedido está sem uma sessão de pagamento aberta.' });
    return;
  }

  resposta.json({ segredoSessao: resultado.segredoSessao, chavePublicavel: resultado.chavePublicavel });
});

rotasPedidos.get('/:id/pagamento', async (requisicao, resposta) => {
  const { id } = requisicao.params;
  const chave = obterChaveConsulta(requisicao.get('Authorization'));
  const resultado = chave && uuid.test(id) ? await consultarStatusPagamento(id, chave) : null;

  if (!resultado) {
    resposta.status(404).json({ erro: 'Pedido não encontrado.' });
    return;
  }

  resposta.json(resultado);
});
