import { obterClienteBanco } from '../config/banco';
import { criarIntegracaoStripe } from '../integrations/stripe';
import { consultarPedido } from './pedidos';

function validarSessao(sessao: {
  livemode: boolean;
  client_reference_id: string | null;
  amount_total: number | null;
  currency: string | null;
}, pedido: { id: string; totalEmCentavos: number }) {
  if (
    sessao.livemode !== false || sessao.client_reference_id !== pedido.id ||
    sessao.amount_total !== pedido.totalEmCentavos || sessao.currency !== 'brl'
  ) {
    throw new Error('A sessão Stripe não corresponde ao pedido.');
  }
}

export async function iniciarCheckout(idPedido: string, chave: string) {
  const pedido = await consultarPedido(idPedido, chave);
  if (!pedido) {
    return { tipo: 'pedido-ausente' } as const;
  }

  const chavePublicavel = process.env.STRIPE_PUBLISHABLE_KEY?.trim();
  if (!chavePublicavel || !/^pk_test_[A-Za-z0-9]+$/.test(chavePublicavel)) {
    return { tipo: 'configuracao-incompleta' } as const;
  }
  const { cliente, origemAplicacao } = criarIntegracaoStripe();
  const banco = obterClienteBanco();
  const pagamento = await banco.pagamento.upsert({
    where: { pedidoId: pedido.id },
    create: { pedidoId: pedido.id },
    update: {},
  });

  // A Stripe pode remover chaves de idempotência após 24 horas.
  const limiteReenvio = 23 * 60 * 60 * 1000;
  if (
    pagamento.estado === 'APROVADO' ||
    (!pagamento.idExterno && Date.now() - pagamento.criadoEm.getTime() >= limiteReenvio)
  ) {
    return { tipo: 'sessao-indisponivel' } as const;
  }

  const sessao = pagamento.idExterno
    ? await cliente.checkout.sessions.retrieve(pagamento.idExterno)
    : await cliente.checkout.sessions.create({
      mode: 'payment',
      ui_mode: 'elements',
      adaptive_pricing: { enabled: false },
      allowed_payment_method_types: ['card'],
      client_reference_id: pedido.id,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'brl',
          unit_amount: pedido.totalEmCentavos,
          product_data: { name: pedido.nomeProduto },
        },
      }],
      return_url: `${origemAplicacao}/?pagamento=retorno`,
    }, { idempotencyKey: pagamento.id });

  validarSessao(sessao, pedido);

  if (!pagamento.idExterno) {
    await banco.pagamento.updateMany({
      where: { id: pagamento.id, idExterno: null, estado: 'PROCESSANDO' },
      data: { idExterno: sessao.id, estado: 'PENDENTE' },
    });
  }

  if (sessao.status !== 'open' || !sessao.client_secret || sessao.ui_mode !== 'elements') {
    return { tipo: 'sessao-indisponivel' } as const;
  }

  return { tipo: 'sessao-aberta', segredoSessao: sessao.client_secret, chavePublicavel } as const;
}

export async function consultarStatusPagamento(idPedido: string, chave: string) {
  const pedido = await consultarPedido(idPedido, chave);
  if (!pedido) {
    return null;
  }

  const banco = obterClienteBanco();
  const pagamento = await banco.pagamento.findUnique({ where: { pedidoId: pedido.id } });
  if (!pagamento?.idExterno || pagamento.estado === 'APROVADO') {
    return { pedido, estado: pagamento?.estado ?? 'NAO_INICIADO' };
  }

  const { cliente } = criarIntegracaoStripe();
  const sessao = await cliente.checkout.sessions.retrieve(pagamento.idExterno);
  validarSessao(sessao, pedido);

  if (sessao.payment_status === 'paid') {
    await banco.pagamento.updateMany({
      where: { id: pagamento.id, estado: { not: 'APROVADO' } },
      data: { estado: 'APROVADO' },
    });
    return { pedido, estado: 'APROVADO' };
  }

  if (sessao.status === 'expired') {
    await banco.pagamento.updateMany({
      where: { id: pagamento.id, estado: { not: 'APROVADO' } },
      data: { estado: 'FALHOU' },
    });
    return { pedido, estado: 'EXPIRADO' };
  }

  return { pedido, estado: 'PENDENTE' };
}
