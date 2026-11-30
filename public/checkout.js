const checkout = document.querySelector('[data-checkout]');
const paineis = checkout.querySelectorAll('[data-etapa]');
const indicadores = checkout.querySelectorAll('.etapas li');
const progresso = checkout.querySelector('[data-progresso]');
const voltar = checkout.querySelector('[data-voltar]');
const avancar = checkout.querySelector('[data-avancar]');
const catalogo = checkout.querySelector('[data-catalogo]');
const listaProdutos = checkout.querySelector('[data-lista-produtos]');
const statusCatalogo = checkout.querySelector('[data-catalogo-status]');
const recarregar = checkout.querySelector('[data-recarregar]');
const resumoProduto = checkout.querySelector('[data-resumo-produto]');
const resumoUnitario = checkout.querySelector('[data-resumo-unitario]');
const resumoTotal = checkout.querySelector('[data-resumo-total]');
const quantidade = checkout.querySelector('#quantidade-pedido');
const formularioCliente = checkout.querySelector('#dados-cliente');
const nomeCliente = formularioCliente.elements.namedItem('nomeCliente');
const emailCliente = formularioCliente.elements.namedItem('emailCliente');
const erroPedido = checkout.querySelector('[data-erro-pedido]');
const envioPedido = checkout.querySelector('[data-envio-pedido]');
const numeroPedido = checkout.querySelector('[data-pedido-numero]');
const produtosPedido = checkout.querySelectorAll('[data-pedido-produto]');
const quantidadesPedido = checkout.querySelectorAll('[data-pedido-quantidade]');
const totaisPedido = checkout.querySelectorAll('[data-pedido-total]');
const elementoPagamento = checkout.querySelector('[data-elemento-pagamento]');
const totalStripe = checkout.querySelector('[data-total-stripe]');
const avisoPagamento = checkout.querySelector('[data-aviso-pagamento]');
const statusPagamento = checkout.querySelector('[data-status-pagamento]');
const consultarPagamento = checkout.querySelector('[data-consultar-pagamento]');
const comprarNovamente = checkout.querySelector('[data-comprar-novamente]');
const chaveSessao = 'clickstore-pedido';
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const produtosPorSlug = new Map();
const apresentacaoProdutos = {
  'guia-de-estudos': {
    imagem: '/imagens/guia-de-estudos.png',
    descricao: 'Um guia em PDF para planejar e acompanhar suas sessões de estudo.',
  },
  'kit-de-templates': {
    imagem: '/imagens/kit-de-templates.png',
    descricao: 'Modelos digitais para organizar tarefas, metas e rotina.',
  },
};
let etapaAtual = 0;
let criandoPedido = false;
let abrindoPagamento = false;
let acessoPedido;
let estadoPagamento;
let acoesStripe;
let carregamentoStripe;

// Catálogo e resumo
async function carregarCatalogo() {
  recarregar.hidden = true;
  statusCatalogo.textContent = 'Carregando produtos…';

  try {
    const resposta = await fetch('/api/produtos');
    if (!resposta.ok) {
      throw new Error('Catálogo indisponível');
    }

    const produtos = await resposta.json();
    if (produtos.length === 0) {
      statusCatalogo.textContent = 'Nenhum produto disponível no momento.';
      return;
    }

    listaProdutos.replaceChildren();
    for (const produto of produtos) {
      produtosPorSlug.set(produto.slug, produto);
      listaProdutos.append(criarOpcaoProduto(produto));
    }
    catalogo.hidden = false;
    statusCatalogo.textContent = '';
  } catch {
    statusCatalogo.textContent = 'Não foi possível carregar o catálogo.';
    recarregar.hidden = false;
  }
}

function criarOpcaoProduto(produto) {
  const opcao = document.createElement('label');
  opcao.className = 'produto-opcao';
  const campo = document.createElement('input');
  campo.type = 'radio';
  campo.name = 'slugProduto';
  campo.value = produto.slug;
  const nome = document.createElement('span');
  nome.className = 'produto-nome';
  nome.textContent = produto.nome;
  const preco = document.createElement('strong');
  preco.className = 'produto-preco';
  preco.textContent = moeda.format(produto.precoEmCentavos / 100);
  const apresentacao = Object.hasOwn(apresentacaoProdutos, produto.slug)
    ? apresentacaoProdutos[produto.slug]
    : null;
  if (apresentacao) {
    const imagem = document.createElement('img');
    imagem.className = 'produto-imagem';
    imagem.src = apresentacao.imagem;
    imagem.alt = '';
    opcao.append(imagem);
  }

  const conteudo = document.createElement('span');
  conteudo.className = 'produto-conteudo';
  conteudo.append(nome);
  if (apresentacao) {
    const descricao = document.createElement('span');
    descricao.className = 'produto-descricao';
    descricao.textContent = apresentacao.descricao;
    conteudo.append(descricao);
  }
  conteudo.append(preco);
  opcao.append(conteudo, campo);
  return opcao;
}

function obterProdutoSelecionado() {
  const campo = listaProdutos.querySelector('input:checked');
  if (!campo) {
    return undefined;
  }
  return produtosPorSlug.get(campo.value);
}

function atualizarResumo() {
  const produto = obterProdutoSelecionado();
  resumoProduto.textContent = produto?.nome ?? '';
  resumoUnitario.textContent = produto ? moeda.format(produto.precoEmCentavos / 100) : '—';
  if (produto && quantidade.validity.valid) {
    const totalEmCentavos = produto.precoEmCentavos * quantidade.valueAsNumber;
    resumoTotal.textContent = moeda.format(totalEmCentavos / 100);
  } else {
    resumoTotal.textContent = '—';
  }
}

// Dados do cliente e criação do pedido
function validarCliente() {
  const nome = nomeCliente.value.trim();
  const erroNome = !nome || /\p{Cc}/u.test(nome) ? 'Informe um nome válido.' : '';
  const email = emailCliente.value.trim();
  const formatoEmailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  let erroEmail = '';
  if (!formatoEmailValido || !emailCliente.validity.valid) {
    erroEmail = 'Informe um e-mail válido.';
  }
  mostrarErroCampo(nomeCliente, erroNome);
  mostrarErroCampo(emailCliente, erroEmail);

  if (erroNome || erroEmail) {
    (erroNome ? nomeCliente : emailCliente).focus();
    return false;
  }
  return true;
}

function mostrarErroCampo(campo, mensagem) {
  const erro = document.getElementById(campo.getAttribute('aria-describedby'));
  erro.textContent = mensagem;
  campo.classList.toggle('is-invalid', Boolean(mensagem));
  if (mensagem) {
    campo.setAttribute('aria-invalid', 'true');
  } else {
    campo.removeAttribute('aria-invalid');
  }
}

async function enviarPedido() {
  const produto = obterProdutoSelecionado();
  if (criandoPedido || !produto || !quantidade.validity.valid || !validarCliente()) {
    return;
  }

  criandoPedido = true;
  voltar.disabled = true;
  atualizarAvanco();
  formularioCliente.setAttribute('aria-busy', 'true');
  nomeCliente.readOnly = true;
  emailCliente.readOnly = true;
  erroPedido.textContent = '';
  envioPedido.textContent = 'Criando pedido…';

  try {
    const resposta = await fetch('/api/pedidos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slugProduto: produto.slug,
        quantidade: quantidade.valueAsNumber,
        nomeCliente: nomeCliente.value,
        emailCliente: emailCliente.value,
      }),
    });
    const resultado = await resposta.json();

    if (resposta.status === 400) {
      const erroNome = resultado.campos?.nomeCliente?.[0] ?? '';
      const erroEmail = resultado.campos?.emailCliente?.[0] ?? '';
      mostrarErroCampo(nomeCliente, erroNome);
      mostrarErroCampo(emailCliente, erroEmail);
      const erroProduto = resultado.campos?.slugProduto?.[0];
      const erroQuantidade = resultado.campos?.quantidade?.[0];
      if (erroProduto != null) {
        erroPedido.textContent = erroProduto;
      } else if (erroQuantidade != null) {
        erroPedido.textContent = erroQuantidade;
      } else {
        erroPedido.textContent = resultado.erro;
      }
      if (erroNome || erroEmail) {
        (erroNome ? nomeCliente : emailCliente).focus();
      }
      return;
    }

    if (resposta.status === 404) {
      erroPedido.textContent = 'Este produto não está disponível. Volte e escolha outro.';
      return;
    }

    if (resposta.status !== 201 || !resultado.pedido?.id) {
      throw new Error('Pedido sem confirmação');
    }

    const { pedido, chaveConsulta } = resultado;
    console.log(resultado)
    acessoPedido = { id: pedido.id, chave: chaveConsulta };
    preencherPedido(pedido);
    mostrarEtapa(3);
    prepararPagamento();
  } catch {
    erroPedido.textContent = 'Não foi possível confirmar a criação do pedido. Verifique a conexão antes de tentar novamente.';
  } finally {
    criandoPedido = false;
    voltar.disabled = etapaAtual === 3;
    atualizarAvanco();
    formularioCliente.removeAttribute('aria-busy');
    nomeCliente.readOnly = false;
    emailCliente.readOnly = false;
    envioPedido.textContent = '';
  }
}

function preencherPedido(pedido) {
  numeroPedido.textContent = pedido.id;
  produtosPedido.forEach(campo => { campo.textContent = pedido.nomeProduto; });
  quantidadesPedido.forEach(campo => { campo.textContent = pedido.quantidade; });
  totaisPedido.forEach(campo => { campo.textContent = moeda.format(pedido.totalEmCentavos / 100); });
}

// Pagamento e retorno do Stripe
async function prepararPagamento() {
  if (abrindoPagamento || !acessoPedido) return;
  abrindoPagamento = true;
  atualizarAvanco();
  exibirAvisoPagamento(avisoPagamento, 'processando', 'Carregando os campos do cartão…');

  try {
    sessionStorage.setItem(chaveSessao, JSON.stringify(acessoPedido));
    const resposta = await requisitarPagamento('POST');
    const resultado = await resposta.json();
    if (resposta.status === 503 && resultado.codigo === 'STRIPE_CONFIGURACAO_INCOMPLETA') {
      exibirAvisoPagamento(avisoPagamento, 'erro', 'Falta configurar a chave publicável de teste do Stripe no servidor.');
      return;
    }
    if (resposta.status === 409) {
      mostrarEtapa(4);
      await atualizarStatusPagamento();
      return;
    }
    if (!resposta.ok || !resultado.segredoSessao) throw new Error('Checkout indisponível');
    const Stripe = await carregarStripe();
    const pagamento = Stripe(resultado.chavePublicavel).initCheckoutElementsSdk({
      clientSecret: resultado.segredoSessao,
      elementsOptions: { appearance: { variables: { colorPrimary: '#24543d' } } },
    });
    const carregado = await pagamento.loadActions();
    if (carregado.type === 'error') throw new Error('Checkout indisponível');
    const exibirTotalStripe = sessao => { totalStripe.textContent = sessao.total.total.amount; };
    exibirTotalStripe(carregado.actions.getSession());
    pagamento.on('change', exibirTotalStripe);
    pagamento.createPaymentElement({ layout: 'accordion' }).mount(elementoPagamento);
    acoesStripe = carregado.actions;
    exibirAvisoPagamento(avisoPagamento, '', '');
  } catch {
    exibirAvisoPagamento(avisoPagamento, 'erro', 'Não foi possível carregar o pagamento. Tente novamente.');
  } finally {
    abrindoPagamento = false;
    if (etapaAtual === 3) avancar.textContent = acoesStripe ? 'Finalizar pagamento' : 'Tentar novamente';
    atualizarAvanco();
  }
}

async function finalizarPagamento() {
  if (abrindoPagamento) return;
  if (!acoesStripe) {
    await prepararPagamento();
    return;
  }

  abrindoPagamento = true;
  atualizarAvanco();
  avancar.textContent = 'Processando…';
  exibirAvisoPagamento(avisoPagamento, 'processando', 'Processando pagamento… Aguarde a confirmação.');
  avisoPagamento.scrollIntoView({ block: 'nearest' });
  try {
    const resultado = await acoesStripe.confirm({
      email: emailCliente.value.trim() || undefined,
      redirect: 'if_required',
    });
    if (resultado.type === 'error') {
      exibirAvisoPagamento(avisoPagamento, 'erro', resultado.error.message || 'Confira os dados do cartão e tente novamente.');
      return;
    }
    mostrarEtapa(4);
    await atualizarStatusPagamento();
  } catch {
    mostrarEtapa(4);
    await atualizarStatusPagamento();
  } finally {
    abrindoPagamento = false;
    if (etapaAtual === 3) avancar.textContent = 'Finalizar pagamento';
    atualizarAvanco();
  }
}

function restaurarPagamento() {
  const retorno = new URLSearchParams(window.location.search).get('pagamento');
  if (retorno !== 'retorno' && retorno !== 'cancelado') return false;

  try {
    const salvo = JSON.parse(sessionStorage.getItem(chaveSessao) ?? 'null');
    if (typeof salvo?.id === 'string' && typeof salvo?.chave === 'string') {
      acessoPedido = salvo;
    }
  } catch {
    // A sessão do navegador pode estar indisponível.
  }

  if (!acessoPedido) {
    mostrarEtapa(4);
    exibirAvisoPagamento(statusPagamento, 'erro', 'Abra o checkout na mesma aba em que o pedido foi criado.');
    consultarPagamento.hidden = true;
    return true;
  }
  mostrarEtapa(4);
  atualizarStatusPagamento();
  return true;
}

async function atualizarStatusPagamento() {
  if (!acessoPedido || consultarPagamento.disabled) return;
  consultarPagamento.disabled = true;
  exibirAvisoPagamento(statusPagamento, 'processando', 'Consultando status do pagamento…');
  try {
    const resposta = await requisitarPagamento('GET');
    if (!resposta.ok) throw new Error('Status indisponível');
    const { pedido, estado } = await resposta.json();
    preencherPedido(pedido);
    estadoPagamento = estado;
    atualizarAcoesConfirmacao();
    const mensagens = {
      APROVADO: 'Pagamento aprovado em modo de teste.',
      EXPIRADO: 'A sessão de pagamento expirou.',
      FALHOU: 'Não foi possível concluir o pagamento.',
      RECUSADO: 'O pagamento foi recusado.',
      NAO_INICIADO: 'O pagamento ainda não foi iniciado.',
    };
    let destaque = 'pendente';
    if (estado === 'APROVADO') {
      destaque = 'sucesso';
    } else if (pagamentoFalhou(estado)) {
      destaque = 'erro';
    }
    exibirAvisoPagamento(statusPagamento, destaque, mensagens[estado] ?? 'Pagamento pendente. Consulte novamente em instantes.');
  } catch {
    exibirAvisoPagamento(statusPagamento, 'erro', 'Não foi possível consultar o status. Tente novamente.');
  } finally {
    consultarPagamento.disabled = false;
  }
}

function requisitarPagamento(method) {
  return fetch(`/api/pedidos/${encodeURIComponent(acessoPedido.id)}/pagamento`, {
    method,
    headers: { Authorization: `Bearer ${acessoPedido.chave}` },
  });
}

function carregarStripe() {
  carregamentoStripe ??= new Promise((resolver, rejeitar) => {
    const script = document.createElement('script');
    script.src = 'https://js.stripe.com/endive/stripe.js';
    script.onload = () => resolver(window.Stripe);
    script.onerror = () => {
      script.remove();
      rejeitar(new Error('Stripe indisponível'));
    };
    document.head.append(script);
  }).catch(erro => {
    carregamentoStripe = undefined;
    throw erro;
  });
  return carregamentoStripe;
}

function exibirAvisoPagamento(campo, destaque, mensagem) {
  campo.dataset.destaque = destaque;
  campo.textContent = mensagem;
}

function pagamentoFalhou(estado) {
  return estado === 'EXPIRADO' || estado === 'FALHOU' || estado === 'RECUSADO';
}

// Navegação do checkout
function mostrarEtapa(indice) {
  etapaAtual = indice;
  if (indice === 1) {
    atualizarResumo();
  }
  if (indice === 2) {
    mostrarErroCampo(nomeCliente, '');
    mostrarErroCampo(emailCliente, '');
    erroPedido.textContent = '';
  }

  for (let numero = 0; numero < paineis.length; numero++) {
    paineis[numero].hidden = numero !== indice;
    if (numero === indice) {
      indicadores[numero].setAttribute('aria-current', 'step');
    } else {
      indicadores[numero].removeAttribute('aria-current');
    }
  }

  progresso.textContent = `Etapa ${indice + 1} de ${paineis.length}`;
  if (criandoPedido || indice === 0 || indice === 3) {
    voltar.disabled = true;
  } else if (indice === 4 && !acessoPedido) {
    voltar.disabled = true;
  } else {
    voltar.disabled = false;
  }
  avancar.type = indice === 2 ? 'submit' : 'button';
  avancar.textContent = 'Continuar';
  if (indice === 2) {
    avancar.textContent = 'Criar pedido';
  } else if (indice === 3) {
    avancar.textContent = 'Finalizar pagamento';
  }
  avancar.hidden = indice === paineis.length - 1;
  atualizarAcoesConfirmacao();
  atualizarAvanco();
  paineis[indice].querySelector('h2').focus();
}

function atualizarAvanco() {
  if (criandoPedido || abrindoPagamento) {
    avancar.disabled = true;
    return;
  }

  if (etapaAtual === 0) {
    avancar.disabled = !obterProdutoSelecionado();
    return;
  }

  if (etapaAtual === 1) {
    avancar.disabled = !quantidade.validity.valid;
    return;
  }

  avancar.disabled = etapaAtual === paineis.length - 1;
}

function atualizarAcoesConfirmacao() {
  const confirmacao = etapaAtual === 4;
  const aprovado = estadoPagamento === 'APROVADO';
  if (confirmacao && aprovado) {
    voltar.hidden = true;
    comprarNovamente.hidden = false;
  } else {
    voltar.hidden = false;
    comprarNovamente.hidden = true;
  }

  if (!acessoPedido) {
    consultarPagamento.hidden = true;
  } else if (aprovado || pagamentoFalhou(estadoPagamento)) {
    consultarPagamento.hidden = true;
  } else {
    consultarPagamento.hidden = false;
  }
}

voltar.addEventListener('click', () => mostrarEtapa(etapaAtual - 1));
avancar.addEventListener('click', (evento) => {
  if (etapaAtual === 3) {
    finalizarPagamento();
    return;
  }
  if (etapaAtual !== 2) {
    // O botão pode virar submit ao abrir a etapa de dados.
    evento.preventDefault();
    mostrarEtapa(etapaAtual + 1);
  }
});
formularioCliente.addEventListener('submit', (evento) => {
  evento.preventDefault();
  if (etapaAtual === 2) {
    enviarPedido();
  }
});
for (const campo of [nomeCliente, emailCliente]) {
  campo.addEventListener('input', () => {
    mostrarErroCampo(campo, '');
    erroPedido.textContent = '';
  });
}
listaProdutos.addEventListener('change', atualizarAvanco);
quantidade.addEventListener('input', () => {
  atualizarResumo();
  atualizarAvanco();
});
recarregar.addEventListener('click', carregarCatalogo);
consultarPagamento.addEventListener('click', atualizarStatusPagamento);
if (!restaurarPagamento()) {
  carregarCatalogo();
}
