import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/fredoka';
import '@fontsource-variable/rubik';
import './styles.css';
import { App } from './App';
import { findRecipe } from './data';
import { keepOnDevice } from './pwa';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

keepOnDevice(() => Boolean(findRecipe(window.location.hash.replace(/^#\/?/, ''))));
