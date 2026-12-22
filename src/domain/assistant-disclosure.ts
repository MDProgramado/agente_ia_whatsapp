/**
 * AR-006 — o assistente se apresenta e nunca finge ser humano.
 *
 * Regra (decisão do Admin, 22/12/2026, substitui R-055..R-057):
 *
 * 1. Na **primeira mensagem automática** de cada conversa, o assistente diz que é
 *    um assistente automático e oferece uma pessoa (`comApresentacao`).
 * 2. Se o lead perguntar se é robô, o assistente **confirma** e passa a conversa
 *    para o Admin (`textoConfirmacao` + handoff).
 * 3. Nenhum outbound pode afirmar que é humano nem negar a automação
 *    (`HUMAN_CLAIM_TERM`, guard `ar-006.ts`).
 *
 * Os textos moram aqui, e só aqui: o dispatcher, o inbound e o gate usam as mesmas
 * funções. Módulo puro — o nome do Admin chega por parâmetro (`OPERATOR_NAME`),
 * nunca lido do ambiente.
 */

/** Palavra que o lead responde para falar com uma pessoa. */
export const PALAVRA_PESSOA = "PESSOA";

const limpar = (nome: string | null | undefined): string | null => {
	const t = nome?.trim() ?? "";
	return t.length > 0 ? t : null;
};

/** Corpo da apresentação, sem saudação. */
const corpoApresentacao = (nome: string | null): string =>
	nome
		? `Antes de seguir: sou o assistente automático do ${nome}. Se preferir falar com ele, é só responder ${PALAVRA_PESSOA}.`
		: `Antes de seguir: sou um assistente automático. Se preferir falar com uma pessoa, é só responder ${PALAVRA_PESSOA}.`;

/**
 * Saudação no início do texto: "Oi, João! " ou "Oi! ". Os toques da cadência
 * começam assim; a apresentação reaproveita a saudação para não dizer "Oi" duas
 * vezes.
 */
const SAUDACAO = /^(Oi(?:, [^!\n]{1,40})?!)[ \t]*/u;

/**
 * Prefixa a apresentação na primeira mensagem automática da conversa.
 *
 * - `"Oi, João! Só passando..."` →
 *   `"Oi, João! Antes de seguir: sou ... PESSOA.\n\nSó passando..."`
 * - texto sem saudação → `"Oi! Antes de seguir: ... PESSOA.\n\n<texto>"`
 */
export const comApresentacao = (
	texto: string,
	nomeOperador?: string | null,
): string => {
	const nome = limpar(nomeOperador);
	const achado = texto.match(SAUDACAO);
	const saudacao = achado?.[1] ?? "Oi!";
	const resto = achado ? texto.slice(achado[0].length) : texto;
	const corpo = corpoApresentacao(nome);
	return resto.trim().length > 0
		? `${saudacao} ${corpo}\n\n${resto}`
		: `${saudacao} ${corpo}`;
};

/** Resposta à pergunta "é robô?": confirma e avisa que uma pessoa assume. */
export const textoConfirmacao = (nomeOperador?: string | null): string => {
	const nome = limpar(nomeOperador);
	return nome
		? `Sim, sou um assistente automático do ${nome}. Já avisei o ${nome}, e ele continua a conversa com você por aqui.`
		: "Sim, sou um assistente automático. Já avisei a equipe, e uma pessoa continua a conversa com você por aqui.";
};

/**
 * A confirmação oficial, com qualquer nome. É a ÚNICA mensagem que o AR-010
 * deixa sair depois do handoff: o lead perguntou se fala com um robô e merece a
 * resposta, mesmo com o bot já parado. Casa o texto inteiro (âncoras `^`/`$`),
 * então um rascunho que só contenha a frase não passa.
 */
const CONFIRMACAO_OFICIAL =
	/^Sim, sou um assistente automático(?: do [^\n.]{1,60})?\. Já avisei (?:o [^\n,]{1,60}, e ele|a equipe, e uma pessoa) continua a conversa com você por aqui\.$/u;

export const ehConfirmacaoOficial = (texto: string): boolean =>
	CONFIRMACAO_OFICIAL.test(texto.trim());

/**
 * Afirmação de ser humano ou negação da automação no OUTBOUND (AR-006).
 *
 * Mencionar automação deixou de ser violação: o assistente se apresenta. A
 * violação agora é o contrário — mentir que é uma pessoa. A lista cobre as
 * formas diretas ("sou humano", "não sou um robô", "sou uma pessoa de verdade",
 * "aqui é uma pessoa real") com fronteira de palavra; "robô" usa `(?!\w)` porque
 * `\b` não funciona depois de "ô" em JS (ver `automation-disclosure.ts`).
 */
export const HUMAN_CLAIM_TERM: readonly RegExp[] = [
	/\bsou\s+(?:um\s+|uma\s+)?(?:humano|humana|ser\s+humano)\b/i,
	/\bsou\s+(?:um\s+|uma\s+)?pessoa\s+(?:de\s+verdade|real)\b/i,
	/\b(?:aqui\s+[ée]|est[áa]\s+falando\s+com)\s+(?:um\s+|uma\s+)?(?:humano|humana|pessoa\s+(?:de\s+verdade|real))\b/i,
	/\bn[ãa]o\s+sou\s+(?:um\s+|uma\s+)?(?:rob[ôo](?!\w)|bot\b|ia\b|intelig[êe]ncia\s+artificial|m[áa]quina\b|assistente\s+(?:virtual|autom[áa]tico)\b|programa\b)/i,
	/\bn[ãa]o\s+[ée]\s+(?:um\s+|uma\s+)?(?:rob[ôo](?!\w)|bot\b|m[áa]quina\b)/i,
];

/**
 * Palavra que o lead manda para pedir uma pessoa: a mensagem inteira "pessoa"
 * (a resposta que a apresentação sugere) ou o pedido explícito "falar com uma
 * pessoa/humano/atendente". "A pessoa responsável aqui sou eu" NÃO casa.
 */
export const PEDIDO_PESSOA_TERM =
	/^\s*pessoa\s*[.!]*\s*$|\bfalar\s+com\s+(?:uma\s+|um\s+|o\s+|a\s+)?(?:pessoa|humano|humana|atendente)\b/i;
