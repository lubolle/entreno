import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(cleanup);

// jsdom no implementa scrollTo; la app lo llama al cambiar de pantalla.
window.scrollTo = () => {};
