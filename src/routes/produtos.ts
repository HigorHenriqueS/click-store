import { Router } from 'express';
import { consultarProdutoAtivo, listarProdutosAtivos } from '../services/produtos';

export const rotasProdutos = Router();

rotasProdutos.get('/', async (_requisicao, resposta) => {
  resposta.json(await listarProdutosAtivos());
});

rotasProdutos.get('/:slug', async (requisicao, resposta) => {
  const produto = await consultarProdutoAtivo(requisicao.params.slug);

  if (!produto) {
    resposta.status(404).json({ erro: 'Produto não encontrado.' });
    return;
  }

  resposta.json(produto);
});
