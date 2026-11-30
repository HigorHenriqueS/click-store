import Stripe from 'stripe';

export function criarIntegracaoStripe(ambiente: NodeJS.ProcessEnv = process.env) {
  const chave = ambiente.STRIPE_SECRET_KEY?.trim();
  if (!chave || !/^(sk|rk)_test_[A-Za-z0-9]+$/.test(chave)) {
    throw new Error('Configure STRIPE_SECRET_KEY com uma chave de teste do Stripe.');
  }

  const endereco = URL.parse(ambiente.APP_URL ?? '');
  const hostLocal = endereco && ['localhost', '127.0.0.1', '[::1]'].includes(endereco.hostname);
  if (
    !endereco || (endereco.protocol !== 'https:' && !(endereco.protocol === 'http:' && hostLocal)) ||
    endereco.username || endereco.password || endereco.pathname !== '/' || endereco.search || endereco.hash
  ) {
    throw new Error('Configure APP_URL com a origem da ClickStore. HTTP é aceito em localhost.');
  }

  return {
    cliente: new Stripe(chave, { timeout: 10_000, maxNetworkRetries: 1 }),
    origemAplicacao: endereco.origin,
  };
}
