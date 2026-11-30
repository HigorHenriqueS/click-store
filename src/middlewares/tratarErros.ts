import type { ErrorRequestHandler } from 'express';

export const tratarErros: ErrorRequestHandler = (erro: unknown, _requisicao, resposta, proximo) => {
  if (resposta.headersSent) {
    proximo(erro);
    return;
  }

  let status: unknown;
  if (erro instanceof URIError) {
    status = 400;
  } else if (erro instanceof Error && 'status' in erro) {
    status = erro.status;
  }

  switch (status) {
    case 400:
      resposta.status(400).json({ erro: 'Corpo ou endereço da requisição inválido.' });
      return;
    case 413:
      resposta.status(413).json({ erro: 'Corpo da requisição muito grande.' });
      return;
    case 415:
      resposta.status(415).json({ erro: 'Formato ou codificação da requisição não suportado.' });
      return;
    default:
      console.error('Falha interna ao processar a requisição HTTP.');
      resposta.status(500).json({ erro: 'Não foi possível processar a requisição.' });
  }
};
