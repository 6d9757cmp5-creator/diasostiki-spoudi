// The worker must load the same compatibility layer before evaluating PDF.js.
import './pdf-compat.mjs?v=1';
export { WorkerMessageHandler } from 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/6.4.299/pdf.worker.min.mjs';
