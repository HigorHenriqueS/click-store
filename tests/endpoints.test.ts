import requisitar from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { app } from '../src/app';
import { obterClienteBanco } from '../src/config/banco';

describe('Respostas HTTP', () => {
  it.each([0, 1.5, 100, '2', null])('rejeita quantidade inválida (%s)', async (quantidade) => {
    const resposta = await requisitar(app).post('/api/pedidos').send({
      slugProduto: 'guia-de-estudos', nomeCliente: 'Pessoa Teste',
      emailCliente: 'teste@example.com', quantidade,
    }).expect(400);
    expect(resposta.body.campos.quantidade).toEqual(['Informe uma quantidade inteira de 1 a 99.']);
  });

  it('serve a página inicial e o health check', async () => {
    await requisitar(app).get('/').expect(200).expect(/<h1>ClickStore<\/h1>/);
    await requisitar(app).get('/health').expect(200, { status: 'ok' });
  });

  it('apresenta erros de validação por campo', async () => {
    const resposta = await requisitar(app).post('/api/pedidos').send({}).expect(400);
    expect(resposta.body.campos).toEqual({
      slugProduto: ['Selecione um produto.'],
      nomeCliente: ['Informe o nome do cliente.'],
      emailCliente: ['Informe um e-mail válido.'],
    });
  });

  it('rejeita JSON malformado, corpo grande e codificação incompatível', async () => {
    await requisitar(app).post('/api/pedidos').type('json').send('{').expect(400);
    await requisitar(app).post('/api/pedidos').send({ nomeCliente: 'a'.repeat(9000) }).expect(413);
    await requisitar(app).post('/api/pedidos')
      .set('Content-Type', 'application/json; charset=iso-8859-1').send('{}').expect(415);
  });

  it('rejeita slug mal codificado e consulta de pedido sem chave', async () => {
    await requisitar(app).get('/api/produtos/%ZZ').expect(400);
    await requisitar(app).get('/api/pedidos/00000000-0000-0000-0000-000000000000').expect(404);
  });

  it('oculta detalhes de falha interna', async () => {
    vi.stubEnv('DATABASE_URL', undefined);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await requisitar(app).get('/api/produtos').expect(500, {
        erro: 'Não foi possível processar a requisição.',
      });
      expect(log).toHaveBeenCalledWith('Falha interna ao processar a requisição HTTP.');
    } finally {
      log.mockRestore();
      vi.unstubAllEnvs();
    }
  });
});

describe.skipIf(!process.env.DATABASE_URL_TESTE)('Catálogo e pedidos com PostgreSQL', () => {
  const prefixo = 'teste-' + randomUUID();
  const ativo = prefixo + '-ativo';
  const inativo = prefixo + '-inativo';
  const ids: string[] = [];
  let banco: ReturnType<typeof obterClienteBanco>;

  beforeAll(async () => {
    vi.stubEnv('DATABASE_URL', process.env.DATABASE_URL_TESTE);
    banco = obterClienteBanco();
    const produtos = await banco.produto.createManyAndReturn({
      data: [
        { slug: ativo, nome: 'Produto de teste', precoEmCentavos: 1990 },
        { slug: inativo, nome: 'Produto inativo', precoEmCentavos: 999, ativo: false },
      ],
      select: { id: true },
    });
    ids.push(...produtos.map(({ id }) => id));
  });

  afterAll(async () => {
    try {
      if (ids.length) {
        await banco.$transaction([
          banco.pedido.deleteMany({ where: { produtoId: { in: ids } } }),
          banco.produto.deleteMany({ where: { id: { in: ids } } }),
        ]);
      }
    } finally {
      await banco?.$disconnect();
      vi.unstubAllEnvs();
    }
  });

  it('lista e consulta somente produtos ativos', async () => {
    const lista = await requisitar(app).get('/api/produtos').expect(200);
    const slugs = lista.body.map((produto: { slug: string }) => produto.slug);
    expect(slugs).toContain(ativo);
    expect(slugs).not.toContain(inativo);
    await requisitar(app).get('/api/produtos/' + ativo).expect(200, {
      slug: ativo, nome: 'Produto de teste', precoEmCentavos: 1990,
    });
    await requisitar(app).get('/api/produtos/' + inativo).expect(404);
    await requisitar(app).get('/api/produtos/' + prefixo + '-ausente').expect(404);
  });

  it('usa o preço do banco e protege a consulta do pedido', async () => {
    const dados = { nomeCliente: ' Pessoa Teste ', emailCliente: 'Teste@EXAMPLE.COM', totalEmCentavos: 1 };
    await requisitar(app).post('/api/pedidos').send({ ...dados, slugProduto: inativo }).expect(404);
    const criacao = await requisitar(app).post('/api/pedidos')
      .send({ ...dados, slugProduto: ativo, quantidade: 3 }).expect(201);
    const { pedido, chaveConsulta } = criacao.body;
    const caminho = '/api/pedidos/' + pedido.id;
    expect(pedido.quantidade).toBe(3);
    expect(pedido.totalEmCentavos).toBe(5970);
    expect(criacao.headers.location).toBe(caminho);
    expect(pedido).not.toHaveProperty('emailCliente');
    await requisitar(app).get(caminho).expect(404);
    await requisitar(app).get(caminho).set('Authorization', 'Bearer ' + 'A'.repeat(43)).expect(404);
    await requisitar(app).get(caminho).set('Authorization', 'Bearer ' + chaveConsulta)
      .expect('Cache-Control', 'no-store').expect(200, pedido);
    const salvo = await banco.pedido.findUniqueOrThrow({ where: { id: pedido.id } });
    expect(salvo.quantidade).toBe(3);
    expect(salvo.totalEmCentavos).toBe(5970);
    expect(salvo.nomeCliente).toBe('Pessoa Teste');
    expect(salvo.emailCliente).toBe('Teste@example.com');
    const padrao = await requisitar(app).post('/api/pedidos')
      .send({ ...dados, slugProduto: ativo }).expect(201);
    expect(padrao.body.pedido).toMatchObject({ quantidade: 1, totalEmCentavos: 1990 });
  });
});
