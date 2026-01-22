# Deploy no Vercel — Registro de Problemas

- Build web gerou avisos de módulos não exportados em multiformats/uint8arrays (fallback de resolução). Não impactou a exportação, mas pode ser otimizado atualizando dependências ou ajustando imports.
- Execução de deploy direto via CLI requer autenticação na conta Vercel; sem login/token, o passo é bloqueado. A integração via extensão do IDE deve realizar o login e o link do projeto antes do deploy.
- Vulnerabilidades detectadas em lodash e tar foram corrigidas com `npm audit fix`.

## Recomendações
- Garantir login na Vercel pela extensão do IDE e associar o projeto (vercel link).
- Configurar variáveis de ambiente de produção na Vercel com prefixo `EXPO_PUBLIC_*` conforme mapeamento.
- Após o deploy, validar páginas principais e rotas dinâmicas (SPA com rewrites para `/index.html`).
