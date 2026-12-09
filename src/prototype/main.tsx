import { createRoot } from 'react-dom/client';
import '../index.css';
import './prototype.css';
import PrototypeApp from './PrototypeApp.tsx';

createRoot(document.getElementById('root')!).render(<PrototypeApp />);
