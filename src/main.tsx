import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { advanceResetDates } from './storage/userBenefits';
import './index.css';

advanceResetDates();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
