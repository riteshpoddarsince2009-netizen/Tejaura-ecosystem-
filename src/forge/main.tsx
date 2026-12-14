import { createRoot } from 'react-dom/client';
import './forge.css';
import './workbench.css';
import ForgeWorkbench from './ForgeWorkbench.tsx';

createRoot(document.getElementById('root')!).render(<ForgeWorkbench />);
