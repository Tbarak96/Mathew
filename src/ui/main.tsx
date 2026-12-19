import { render } from 'preact';
import { App } from './App';
import { openStore } from './env';
import './styles.css';

const root = document.getElementById('app')!;
openStore().then((store) => render(<App store={store} />, root));
