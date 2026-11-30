import { loadEnvFile } from 'node:process';
import path from 'node:path';
import { app } from './app';

try {
  loadEnvFile(path.resolve(__dirname, '../.env'));
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
    throw error;
  }
}

const port = Number(process.env.PORT ?? '3000');

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT deve ser um número inteiro entre 1 e 65535.');
}

app.listen(port, () => {
  console.log(`ClickStore disponível na porta ${port}`);
});
