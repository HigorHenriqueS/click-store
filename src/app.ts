import express from 'express';
import path from 'node:path';
import { tratarErros } from './middlewares/tratarErros';
import { rotasProdutos } from './routes/produtos';
import { rotasPedidos } from './routes/pedidos';

export const app = express();

app.disable('x-powered-by');
app.set('view engine', 'ejs');
app.set('views', path.resolve(__dirname, '../views'));
app.use('/vendor/bootstrap', express.static(path.resolve(__dirname, '../node_modules/bootstrap/dist/css')));
app.use(express.static(path.resolve(__dirname, '../public')));
app.use('/api/produtos', rotasProdutos);
app.use('/api/pedidos', rotasPedidos);

app.get('/', (_request, response) => {
  response.render('index', { title: 'ClickStore' });
});

app.get('/health', (_request, response) => {
  response.json({ status: 'ok' });
});

app.use(tratarErros);
