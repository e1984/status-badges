import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import './index.css';
import OBR from '@owlbear-rodeo/sdk';
import { createRoot } from 'react-dom/client';
import { App } from './App';

const root = createRoot(document.getElementById('root')!);
const mode = new URLSearchParams(location.search).get('mode');
const view = mode === 'menu' || mode === 'stats' ? mode : 'panel';
if (OBR.isAvailable) OBR.onReady(() => root.render(<App view={view} />));
else root.render(<p className="p-4">Status Badges runs inside Owlbear Rodeo. Add it there with this site's manifest.json link.</p>);
