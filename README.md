# Fichário do Freelancer — CRM simples

Projeto de portfólio do Victor: CRM pra quem vende sozinho (freelancer/autônomo)
não perder cliente por esquecer follow-up. Angular + TypeScript (standalone
components + signals), clientes **fictícios** de exemplo, tudo salvo só no
navegador (localStorage), com conta e login locais: cada freelancer
  só enxerga os próprios clientes e propostas.

## O que faz

- **Funil em abas de fichário**: Lead novo → Em conversa → Proposta enviada →
  Fechado / Perdido, cada aba com quantidade, valor e probabilidade (10/30/60/100/0%).
  Clicar na aba filtra as fichas.
- **Pipeline de verdade**: valor bruto aberto e **valor ponderado** pela chance de
  fechar (proposta de R$ 5.000 a 60% vale R$ 3.000 no pipeline), total já fechado,
  ticket médio e taxa de conversão.
- **Follow-up sob controle**: vencido aparece em vermelho, o de hoje com 📌, e
  cliente ativo sem contato há mais de 14 dias é marcado como **esfriando**.
- **Ações na ficha**: avançar etapa, "contatei hoje" (registra contato e agenda
  follow-up em 3 dias), marcar perdido e reabrir conversa.
- **Nova ficha com validação**: nome, e-mail válido e sem duplicar, telefone com
  DDD, valor não-negativo, origem e notas.
- **Busca sem acento** e ordenação por urgência de follow-up, valor, contato
  mais antigo ou nome.
- **Persistência local** + restaurar exemplos fictícios.

## Identidade visual

Fichário de escritório/papelaria: papel pautado, tinta azul de caneta, abas
coloridas por etapa, ficha com lombada colorida e carimbo "CLIENTES FICTÍCIOS".
Nada de neon futurista.

## Como rodar

Pré-requisito: Node.js 20+ (no PC do Victor já tem).

```powershell
cd C:\Users\joaov\Desktop\Projetos-Victor\CRM-Freelancer
npm.cmd install
npm.cmd start
```

Abre http://localhost:4200 no navegador.
(`npm.cmd` porque o PowerShell dele bloqueia o `npm.ps1`.)

## Testes e build

```powershell
npm.cmd test -- --watch=false   # 44 testes (34 da lógica + 7 de auth/isolamento + 3 do componente)
npm.cmd run build               # build de produção
```

A regra de negócio (funil, pipeline ponderado, follow-up, esfriando, validação)
fica separada da tela em `src/app/crm.ts`, coberta por `src/app/crm.spec.ts`;
o componente tem `src/app/app.spec.ts`. Testes rodam com o runner oficial do
Angular (Vitest + jsdom).

## Estrutura

```
src/app/crm.ts       regras de negócio + clientes fictícios de exemplo
src/app/crm.spec.ts  testes da lógica
src/app/app.ts       componente (signals + computed)
src/app/app.html     template
src/app/app.css      identidade fichário
```

## Limitações honestas

- Demonstração de portfólio: login local (sem backend), sem sincronizar entre aparelhos.
- Não envia e-mail/WhatsApp nem integra com calendário — o follow-up é só visual.
- Probabilidades por etapa são fixas no código; não tem histórico de interações
  (só última data de contato e notas).

## Conta, login e isolamento (auth local)

- **Criar conta / entrar** com nome, e-mail e senha (mínimo 8 caracteres). A senha
  nunca é salva em texto puro: fica só o hash **PBKDF2-SHA256** (WebCrypto, salt
  aleatório por conta, 120 mil iterações) — ver `src/app/auth.ts`.
- **Sessão com token** aleatório, validade de 7 dias; no registro de sessões fica
  só o hash do token. "Sair" invalida o token na hora.
- **Cada conta só vê os próprios dados**: os clientes/propostas do freelancer moram numa chave separada do
  localStorage por usuário (`crm-freelancer:dados:<id>:v1`). Conta nova começa com os
  exemplos fictícios; a primeira conta criada neste navegador herda os dados de
  antes do login (chave antiga é movida e apagada).
- Limitação honesta: sem backend, contas e dados vivem neste navegador (precisa
  de localhost/HTTPS pro WebCrypto). Quem tem acesso físico ao navegador lê o
  localStorage — pra produção de verdade, o próximo passo é um servidor.
