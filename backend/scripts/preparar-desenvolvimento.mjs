import './ambiente-desenvolvimento.mjs';

await import('../dist/banco/migrar.js');
await import('../dist/autenticacao/inicializar-admin.js');
