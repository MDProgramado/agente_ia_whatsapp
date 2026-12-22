/**
 * AR-006 — o assistente nunca finge ser humano.
 *
 * Regra (decisão do Admin, 22/12/2026, substitui R-055..R-057):
 *
 * 1. Nenhum outbound pode afirmar que é humano nem negar a automação
 *    (`HUMAN_CLAIM_TERM`, guard `ar-006.ts`).
 * 2. Se o lead perguntar se é robô, o assistente **confirma** e passa a conversa
 *    para o Admin (`textoConfirmacao` + handoff).
 * 3. Se o lead pedir para falar com uma pessoa, o handoff é imediato
 *    (`PEDIDO_PESSOA_TERM`).
 *
 * O assistente não se apresenta sozinho na primeira mensagem (decisão do Admin).
 * Os textos moram aqui, e só aqui. Módulo puro — o nome do Admin chega por
 * parâmetro (`OPERATOR_NAME`), nunca lido do ambiente.
 */

const limpar = (nome: string | null | undefined): string | null => {
	const t = nome?.trim() ?? "";
	return t.length > 0 ? t : null;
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
 * Mencionar automação deixou de ser violação: se perguntado, o assistente
 * confirma. A violação agora é o contrário — mentir que é uma pessoa. A lista cobre as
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
 * Pedido de pessoa: a mensagem inteira "pessoa" ou o pedido explícito "falar
 * com uma pessoa/humano/atendente". "A pessoa responsável aqui sou eu" NÃO casa.
 */
export const PEDIDO_PESSOA_TERM =
	/^\s*pessoa\s*[.!]*\s*$|\bfalar\s+com\s+(?:uma\s+|um\s+|o\s+|a\s+)?(?:pessoa|humano|humana|atendente)\b/i;
