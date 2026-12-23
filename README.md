# Automação Local de WhatsApp para Prospecção B2B (SDR)

> **Protótipo.** Ainda não foi usado com contatos reais.

Depois que o operador faz o primeiro contato, o sistema acompanha a conversa no WhatsApp. A IA classifica cada
resposta do lead e sugere a próxima mensagem, que o operador revisa antes de enviar. Os follow-ups (até 4, em horário
comercial) saem sozinhos. Quando o lead pede preço, orçamento ou reunião, o sistema para e chama o operador.

O assistente nunca finge ser humano: se o contato perguntar se é robô, ele confirma e chama o operador. O envio é
controlado (limite diário, janela de horário, cadência curta) e respeita o contato: opt-out imediato e base legal
registrada, conforme a LGPD.

---

## ⚡ Como Rodar do Zero

### Pré-requisitos Exatos
- **SO:** Windows 10/11 (obrigatório: o sistema usa notificações WinRT nativas e caminhos locais).
- **Node.js:** `24.x LTS` (Node 24.21.0 ou superior; não use v26).
- **PostgreSQL:** `18.x` local instalado e rodando em `127.0.0.1:5432` (com `pg_dump` e `pg_restore` da mesma versão).
- **Diretório de Dados:** `C:\whatsapp_prospecao` (fora do OneDrive; criado automaticamente pelo boot).

### Passo a Passo

1. **Clone e instale dependências:**
   ```powershell
   git clone https://github.com/MDProgramado/agente_ia_whatsapp.git
   cd agente_ia_whatsapp
   npm install
   ```

2. **Configure as Variáveis de Ambiente:**
   Copie o arquivo de exemplo e preencha os seus dados:
   ```powershell
   copy .env.example .env
   ```
   *(Abra o `.env` e configure o `DATABASE_URL`, o seu número em `CHANNEL_PHONE_E164`, o `PANEL_TOKEN` e a sua chave em `LLM_API_KEY`)*.

3. **Crie a base de dados no PostgreSQL:**
   ```powershell
   psql -U postgres -c "CREATE DATABASE whatsapp_prospect;"
   ```
   *(As migrations do Drizzle rodam sozinhas automaticamente no primeiro boot)*.

4. **Inicie o sistema com 1 clique:**
   ```powershell
   .\scripts\iniciar-sistema.cmd
   ```
   *Ou execute manualmente via terminal:*
   ```powershell
   npm run build
   npm run dev
   ```
   O painel de controle abrirá automaticamente em `http://127.0.0.1:8787`.

---

## ⚙️ Variáveis de Ambiente (`.env`)

Todas as variáveis são validadas de forma estrita no boot com Zod (fail-closed):

| Variável | Obrigatória? | Padrão | Descrição |
| :--- | :---: | :---: | :--- |
| `DATABASE_URL` | **Sim** | — | String de conexão com o Postgres local (`postgres://user:pass@127.0.0.1:5432/whatsapp_prospect`). |
| `PANEL_TOKEN` | **Sim** | — | Token secreto Bearer para autenticar o painel web local contra DNS-rebinding. |
| `CHANNEL_PHONE_E164` | **Sim** | — | O número de telefone dedicado em formato internacional E.164 (ex: `+5511999999999`). |
| `LLM_API_KEY` | **Sim** | `""` | Chave de API da LLM configurada (`OpenAI`, `Anthropic` ou `Google`). |
| `LLM_PROVIDER` | Não | `openai` | Provedor de IA: `openai`, `anthropic` ou `google`. |
| `LLM_MODEL` | Não | `gpt-4o-mini` | Modelo da IA utilizado para raciocínio consultivo e classificação. |
| `DATA_ROOT` | Não | `C:\whatsapp_prospecao` | Diretório fora do OneDrive onde vivem a sessão do WhatsApp, logs e backups. |
| `DAILY_MESSAGE_LIMIT` | Não | `25` | Limite operacional máximo de mensagens/dia (teto físico absoluto do banco: 30). |
| `DAILY_LEAD_LIMIT` | Não | `20` | Teto diário de novos contatos/leads abordados por dia útil. |
| `WINDOW_START_HOUR` | Não | `7` | Hora de início da janela comercial (7h). |
| `WINDOW_END_HOUR` | Não | `17` | Hora de término da janela comercial (17h). |
| `TZ` | Não | `America/Sao_Paulo`| Fuso horário de referência para validação da janela e feriados nacionais. |
| `KILL_SWITCH` | Não | `false` | Se `true`, corta imediatamente qualquer envio do bot. |
| `OPERATOR_NAME` | Não | — | Nome usado quando o assistente confirma que é automático ("assistente automático do Maicon"). Vazio: "um assistente automático". |

---

## 🧪 Testes e Cobertura

O projeto adota validação defensiva com suíte de testes automatizados via **Vitest**, cobrindo o banco PostgreSQL real, a máquina de estados, os 12 anti-requisitos e as APIs.

```powershell
# Aplica as migrations (um dos testes lê o banco sem aplicá-las, de propósito)
npx drizzle-kit migrate

# Executa todos os testes automatizados
npm test

# Executa checagem de tipos (Node + Web)
npm run typecheck

# Executa lint e formatação
npm run lint
```

- **Testes:** 610 em 85 arquivos, rodados na CI a cada PR. 606 rodam no Linux com PostgreSQL 18; os 4 que testam
  scripts PowerShell rodam no job Windows.
- **Auditoria de Envio:** O choke-point de disparo garante que **apenas um único arquivo no sistema inteiro** (`src/application/dispatcher.ts`) pode invocar `sendText` do canal, garantindo que nenhuma mensagem sai sem passar pelo gate de segurança.

---

## 🏛️ Decisões de Arquitetura

| Decisão | Por quê | O que custa |
| :--- | :--- | :--- |
| **Gate em código antes de todo envio** ([ADR-004](docs/08-adr/004-gate-invariantes.md)) | A IA só escreve rascunhos. 12 anti-requisitos (preço, agenda, opt-out, janela, limite...) são checados em código, e um único arquivo (`src/application/dispatcher.ts`) envia mensagens | Mais uma camada para manter; um regex pode barrar uma frase legítima |
| **A IA rascunha, o operador aprova** ([ADR-010](docs/08-adr/010-shadow-mode.md)) | Calibrar prompt e tom com conversas reais sem risco para o lead | Operação mais lenta: cada resposta passa pelo operador |
| **O assistente nunca finge ser humano** ([AR-006](docs/10-anti-requisitos.md), revisão do [ADR-012](docs/08-adr/012-prompt-persona.md)) | O contato tem o direito de saber que fala com uma automação; se perguntar, o assistente confirma e chama o operador | Parte dos contatos pode responder menos a um assistente |
| **Baileys (não oficial) atrás de uma interface** ([ADR-001](docs/08-adr/001-canal-hibrido.md)) | Custo zero no piloto; a `ChannelPort` permite trocar pela API oficial da Meta sem mexer no banco nem nas regras | Risco de banimento do número e de quebra da biblioteca |
| **PostgreSQL local, com a fila no próprio banco** ([ADR-003](docs/08-adr/003-postgresql-local.md)) | `FOR UPDATE SKIP LOCKED` evita envio duplicado sem instalar Redis | Exige PostgreSQL instalado e rodando no Windows |
| **Follow-up conservador** ([ADR-009](docs/08-adr/009-follow-up-conservador.md)) | Até 4 toques em 7 dias, com variação de horário e só de 7h às 17h em dias úteis | Lead que responderia depois de 7 dias fica como perdido |
| **Legítimo interesse (LGPD) para B2B** ([ADR-013](docs/08-adr/013-lgpd-legitimo-interesse.md)) | Permite o primeiro contato sem opt-in, com origem e base legal registradas | Base interpretativa; a API oficial exige opt-in |
| **Sem criptografia local** ([ADR-005](docs/08-adr/005-sem-criptografia.md)) | Setup simples, sem chave para perder | Quem tiver acesso ao PC lê os dados e a sessão do WhatsApp |

---

## ⚠️ Limitações e Dívidas Técnicas Conhecidas

1. **Estabilidade do Socket Baileys (`P-007`):**
   O emparelhamento na versão `7.0.0-rc14` sofre com encerramento prematuro de socket contra os servidores atuais do WhatsApp em certas redes (`Connection Failure`). Um fork atualizado do Baileys ou migração para Cloud API oficial está mapeado como ADR-002.
2. **Áudios de Leads não são ouvidos:**
   Se um cliente responde por mensagem de voz, o bot não transcreve o áudio: ele registra a mídia e aciona o handoff humano imediatamente.
3. **Mono-máquina / Single-Operator:**
   O sistema foi desenhado para rodar no PC local do Admin. Se a máquina for desligada ou suspender, o bot pausa os envios e retoma no dia seguinte com dreno controlado de catch-up (sem rajadas).

---

## 🔒 Segurança e LGPD

- **Segredos:** O arquivo `.env` nunca sobe para o Git. O `PANEL_TOKEN` protege o Fastify contra ataques de DNS-Rebinding originados em abas do navegador.
- **Base Legal (LGPD Art. 7º, IX):** Todo lead importado é obrigatoriamente associado à sua origem e à base de *Legítimo Interesse comercial B2B*.
- **Opt-Out Irreversível:** Qualquer pedido de opt-out (ex: *"pare", "não quero"*) fica gravado numa tabela que só aceita inserção (`optout_ledger`), e o gate bloqueia qualquer envio para esse número.
- **Isolamento de Dados:** A pasta de autenticação do WhatsApp e logs (`C:\whatsapp_prospecao`) é forçada para fora de diretórios sincronizados na nuvem (OneDrive/Dropbox) para evitar vazamento de credenciais de sessão.

---

## 📋 Comandos do Operador (CLI)

Além do painel web em `http://127.0.0.1:8787`, você pode operar e auditar via terminal:

```powershell
# Diagnóstico estatístico da cadência real de follow-up
npm run pilot:calibrate

# Relatório mensal de KPIs do piloto (5 reuniões, 30% qualificação, auditoria)
npm run pilot:report

# Pausar ou retomar toda a automação manualmente
npm run mode pause
npm run mode resume

# Fazer backup verificado dos dados locais
npm run backup -- -Verify
```

---

## 📄 Licença e Manutenção

- **Licença:** Privada / Proprietária. Uso restrito e pessoal.
- **Contribuições:** Este repositório é um projeto pessoal de uso operacional único e não aceita Pull Requests externos.
- **Documentação de Engenharia:** Consulte as pastas `docs/` e `.planning/` para ler as regras de negócio completas (R-001 a R-067), os anti-requisitos (AR-001 a AR-012) e os Registros de Decisão de Arquitetura (ADRs). O AR-006 e as regras R-055 a R-057 foram revisados em 22/12/2026: o assistente não age mais como humano e confirma que é automático quando perguntado.

