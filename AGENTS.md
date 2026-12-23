# AGENTS.md — Automação Local de WhatsApp

## Visão do Projeto
Sistema local de automação de conversas no WhatsApp para prospecção B2B e venda de serviços digitais (sites, sistemas, automações). O usuário envia a primeira mensagem manualmente; o bot assume a partir daí, conduz a conversa com IA externa (API), faz follow-up e aciona handoff humano em momentos críticos.

## Stack
- **Linguagem:** Node.js + TypeScript (preferencial) ou Python
- **Canal WhatsApp:** conexão não oficial inicial (Baileys/WPPConnect), com migração futura para API oficial
- **Banco:** PostgreSQL local
- **IA:** API externa de LLM (OpenAI, Gemini, Claude etc.)
- **Notificações:** locais (som + pop-up no Windows)
- **SO:** Windows

## Estrutura de Pastas
- `src/` — código-fonte
- `docs/` — especificação, requisitos, ADRs, anti-requisitos
- `.ruler/` — skills e personas (fonte de verdade)
- `.opencode/skills/` — skills distribuidas pelo Ruler
- `.planning/` — artefatos do GSD (só local, ignorado pelo git)

## Regras Não Negociáveis
1. **NUNCA** negociar preço, proposta, orçamento ou condições comerciais. Gatilho: handoff imediato (R-012).
2. **NUNCA** agendar reunião sozinho. Apenas notificar o usuário (R-025).
3. **NUNCA** enviar mídia (imagem, PDF, áudio, vídeo). Apenas texto e links (R-037).
4. **NUNCA** contornar opt-out. Pedido de opt-out = bloqueio permanente (R-024).
5. **NUNCA** fingir ser humano. Não há apresentação na primeira mensagem; se o lead perguntar, confirma + handoff; "PESSOA" = handoff (R-055..R-057, AR-006, revisado em 22/12/2026).
6. **NUNCA** responder fora da janela permitida (dias úteis, 7h–17h) (R-058).
7. **NUNCA** ultrapassar 20–30 mensagens/dia no número dedicado (R-023).
8. **NUNCA** processar mídia recebida. Apenas registrar e acionar handoff (R-038).
9. **NUNCA** enviar mensagem após handoff acionado, até o usuário assumir (R-066).
10. **SEMPRE** registrar origem do lead, base legal e finalidade (LGPD, R-064).

## Regras de edição de arquivos críticos

### postgresql.conf
NUNCA editar com Set-Content, Out-File ou > no PowerShell — adiciona BOM UTF-8 e o PostgreSQL recusa subir.
Use:
- Notepad ou VSCode (preservam encoding)
- [System.IO.File]::WriteAllText(, , (New-Object System.Text.UTF8Encoding False))

### Qualquer arquivo de configuração do PostgreSQL
Vale para `postgresql.conf`, `pg_hba.conf` e `pg_ident.conf` — todos são recusados pelo servidor se carregarem BOM.

**Verificar o BOM dos 3 primeiros bytes antes de reiniciar o serviço.** O alvo é o arquivo que vai ser editado; trocar pelo que você realmente está gravando:

```powershell
$arquivo = 'C:\Program Files\PostgreSQL\18\data\postgresql.conf'
$bytes = [System.IO.File]::ReadAllBytes($arquivo)
'{0:X2} {1:X2} {2:X2}' -f $bytes[0], $bytes[1], $bytes[2]
```

PowerShell 5.1 (o runtime desta máquina) exige os índices `{0:X2} {1:X2} {2:X2}`. A forma `{:X2}` é PowerShell 7 e **lança FormatError** aqui.

Leitura do resultado:

- `23 20 2D` (`# -`, um comentário no início do arquivo) ou qualquer coisa **sem** `EF BB BF` → arquivo íntegro, pode reiniciar o serviço.
- `EF BB BF` → **corrompido**. Não reinicie: o PostgreSQL vai recusar subir com *erro de sintaxe na linha 1*. Regrave o arquivo por Notepad, VSCode ou `[System.IO.File]::WriteAllText(, , (New-Object System.Text.UTF8Encoding False))` e verifique de novo.

Reiniciar o serviço exige **PowerShell elevado** (Administrador). `Restart-Service postgresql-x64-18` falha silenciosamente sem elevação — não trate a ausência de erro como sucesso.

## Comandos
- `npm run dev` — desenvolvimento
- `npm run build` — build
- `npm test` — testes
- `npx ruler apply` — distribuir skills
- `npx get-shit-done-cc@latest --opencode --global` — instalar GSD

## Referências
- `docs/10-anti-requisitos.md` — comportamentos proibidos
- `docs/01-requisitos-funcionais.md` — R-001 a R-067
- `.ruler/skills/` — skills especializadas
