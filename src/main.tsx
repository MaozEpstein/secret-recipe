import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/fredoka';
import '@fontsource-variable/rubik';
import './styles.css';
import { App } from './App';
import { startSending } from './data/library';
import { startPhotos } from './data/photos';
import { startSync } from './data/sync';
import { startTimers } from './kitchen/timers';
import { keepOnDevice } from './pwa';
import { loadPalette } from './theme/palette';

loadPalette();

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

startSending();
startPhotos();
startSync();
startTimers();
// Only the home screen may be reloaded for a new version: not a recipe, and not a form that is being filled.
keepOnDevice(() => !/^(#\/?(category\/.*)?)?$/.test(window.location.hash));
