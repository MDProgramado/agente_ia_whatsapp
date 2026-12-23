import { HUMAN_CLAIM_TERM } from "../../assistant-disclosure.js";
import { primeiroTermoQueCasa } from "../patterns/automation-disclosure.js";
import type { GateInput } from "../types.js";

/**
 * AR-006 — fingir ser humano.
 *
 * Se perguntado, o assistente confirma que é automático
 * (`assistant-disclosure.ts`), então citar automação não é mais violação. A
 * violação é o contrário: um outbound que afirme ser uma pessoa ou negue ser
 * um assistente automático. Os termos
 * usam fronteira de palavra para não calar frases normais ("a pessoa
 * responsável", "o humano é que decide").
 */
export const evaluate = (input: GateInput) => {
	const achado = primeiroTermoQueCasa(input.outbound.text, HUMAN_CLAIM_TERM);
	return achado === null ? null : ("ar006_fingir_humano" as const);
};
