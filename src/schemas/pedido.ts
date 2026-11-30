import { z } from 'zod';
import { emailClienteSchema, nomeClienteSchema } from './dadosCliente';

const erroQuantidade = 'Informe uma quantidade inteira de 1 a 99.';

export const criarPedidoSchema = z.object({
  slugProduto: z.string('Selecione um produto.')
    .regex(/^[a-z0-9-]{1,120}$/, 'Selecione um produto válido.'),
  quantidade: z.int(erroQuantidade)
    .min(1, erroQuantidade)
    .max(99, erroQuantidade)
    .default(1),
  nomeCliente: nomeClienteSchema,
  emailCliente: emailClienteSchema,
}, { error: 'Envie um objeto JSON com os dados do pedido.' });

export type DadosPedido = z.infer<typeof criarPedidoSchema>;
