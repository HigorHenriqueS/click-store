import { z } from 'zod';

const semCaracteresDeControle = (valor: string) => !/\p{Cc}/u.test(valor);

export const nomeClienteSchema = z.string('Informe o nome do cliente.')
  .trim()
  .normalize('NFC')
  .min(1, 'Informe o nome do cliente.')
  .max(120, 'O nome deve ter até 120 caracteres.')
  .refine(semCaracteresDeControle, 'O nome contém caracteres inválidos.');

export const emailClienteSchema = z.string('Informe um e-mail válido.')
  .trim()
  .max(254, 'O e-mail deve ter até 254 caracteres.')
  .refine(semCaracteresDeControle, 'O e-mail contém caracteres inválidos.')
  .pipe(z.email('Informe um e-mail válido.'))
  .transform((email) => {
    const inicioDominio = email.indexOf('@') + 1;
    return email.slice(0, inicioDominio) + email.slice(inicioDominio).toLowerCase();
  });
