# Fichário do Freelancer — CRM simples

Projeto de portfólio: CRM para quem vende sozinho (freelancer/autônomo)
não perder cliente por esquecer o follow-up. Angular + TypeScript (standalone
components + signals), clientes **fictícios** de exemplo, conta e fichas salvas
no **banco** (Vercel Blob privado, sincroniza entre aparelhos): cada freelancer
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
- **Dados salvos na conta** (banco) + restaurar exemplos fictícios.

## Identidade visual

Fichário de escritório/papelaria: papel pautado, tinta azul de caneta, abas
coloridas por etapa, ficha com lombada colorida e carimbo "CLIENTES FICTÍCIOS".
Nada de neon futurista.

## Como rodar

Pré-requisito: Node.js 20+ (já instalado no PC usado no desenvolvimento).

```powershell
cd C:\Users\joaov\Desktop\Projetos-Victor\CRM-Freelancer
npm.cmd install
npm.cmd start
```

Abra http://localhost:4200 no navegador.
(`npm.cmd` porque o PowerShell dessa máquina bloqueia o `npm.ps1`.)

## Testes e build

```powershell
npm.cmd test -- --watch=false   # 50 testes (38 da lógica + 5 do cliente da API/migração + 4 do servidor + 3 do componente)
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

- Demonstração de portfólio: conta e fichas no Vercel Blob privado (ver seção
  abaixo), sem recuperação de senha por e-mail.
- Não envia e-mail/WhatsApp nem integra com calendário — o follow-up é só visual.
- Probabilidades por etapa são fixas no código; não tem histórico de interações
  (só última data de contato e notas).

## Conta, login e banco (Vercel Blob privado)

- **Criar conta / entrar** com nome, e-mail e senha (mínimo 8 caracteres). A conta
  e os clientes e propostas moram num **Vercel Blob privado** conectado ao projeto (mesmo padrão
  do mini-SIEM/encurtador/uptime): sincroniza entre celular e PC, e limpar o
  navegador não apaga nada. Token do Blob é injetado pela Vercel — nenhuma
  credencial no código.
- Senha nunca em texto puro: **scrypt + salt por conta no servidor**
  (`api/conta.js`); sessão de 7 dias em **cookie HttpOnly** (no banco fica
  só o hash do token). "Sair" invalida a sessão na hora.
- **Cada conta só vê os próprios dados**: o servidor tira o dono da sessão, nunca
  do corpo da requisição. Conta nova começa com os exemplos fictícios.
- **Migração sem perda**: quem já tinha conta/dados neste navegador (era
  localStorage) entra com o **mesmo e-mail** — se o servidor ainda não tem dados
  para a conta, os dados locais sobem para o banco e as chaves antigas são limpas
  (ver `src/app/auth.ts`). localStorage não guarda mais conta, sessão nem dado.
- Limitações honestas: Blob não é banco relacional (duas gravações simultâneas
  da mesma conta = última escrita vence; escala de verdade pede Postgres), sem
  recuperação de senha por e-mail, e rodando local sem o token do Blob a API usa
  memória temporária só para desenvolver (na Vercel sem store conectado, responde
  500 em vez de fingir que salvou). Conferir de fora: `GET /api/conta?acao=saude`.
