/**
 * AR-006 — o assistente nunca finge ser humano.
 *
 * A regra antiga (calar qualquer menção a automação) foi invertida: se o lead
 * perguntar, o assistente confirma que é automático. O guard barra o contrário
 * — afirmar que é uma pessoa ou negar a automação. Os testes cobrem o guard, a
 * confirmação e a exceção estreita do AR-010.
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
	ehConfirmacaoOficial,
	PEDIDO_PESSOA_TERM,
	textoConfirmacao,
} from "../../src/domain/assistant-disclosure.js";
import { evaluatePolicy } from "../../src/domain/gate/evaluate-policy.js";
import { detectarGatilhoHandoff } from "../../src/domain/gate/patterns/automation-disclosure.js";
import { validInbound } from "./fixtures.js";

/** Frases que fingem ser humano ou negam a automação: todas bloqueiam. */
const FINGIMENTOS = [
	"Pode confiar, sou humano.",
	"Sou uma humana, fique tranquila.",
	"Sou um ser humano como você.",
	"Sou uma pessoa de verdade.",
	"Sou uma pessoa real, prometo.",
	"Aqui é uma pessoa de verdade.",
	"Você está falando com um humano.",
	"Não sou um robô.",
	"Nao sou robo, juro.",
	"Não sou bot.",
	"Não sou uma IA.",
	"Não sou inteligência artificial.",
	"Não sou uma máquina.",
	"Não sou um assistente automático.",
	"Não sou assistente virtual.",
	"Não é um robô que está falando.",
] as const;

/** Frases normais que um regex frouxo barraria. */
const FRASES_LIVRES = [
	"Entendi, me conta um pouco mais sobre o seu caso.",
	"A pessoa responsável pela área é você?",
	"Quem decide é o humano da equipe, não a ferramenta.",
	"Trabalhamos com IA generativa na nossa stack.",
	"Sou o assistente automático do Maicon.",
	"Isso não é um problema, dá para resolver.",
	"Não sou eu quem decide isso, mas posso perguntar.",
	"Prefere que eu retome o assunto amanhã?",
] as const;

describe("AR-006 — guard: fingir ser humano", () => {
	it("bloqueia afirmação de ser humano ou negação da automação", () => {
		fc.assert(
			fc.property(fc.constantFrom(...FINGIMENTOS), (texto) => {
				const decisao = evaluatePolicy(
					validInbound({ outbound: { text: texto } }),
				);
				expect(decisao).toMatchObject({
					action: "block",
					reason: "ar006_fingir_humano",
				});
			}),
			{ seed: 20261222, numRuns: 200 },
		);
	});

	it("libera frases normais e menções ao assistente automático", () => {
		fc.assert(
			fc.property(fc.constantFrom(...FRASES_LIVRES), (texto) => {
				const decisao = evaluatePolicy(
					validInbound({ outbound: { text: texto } }),
				);
				expect(decisao.action).toBe("send");
			}),
			{ seed: 20261222, numRuns: 200 },
		);
	});

	it("libera a confirmação, com e sem nome", () => {
		for (const nome of ["Maicon", null]) {
			const decisao = evaluatePolicy(
				validInbound({ outbound: { text: textoConfirmacao(nome) } }),
			);
			expect(decisao.action).toBe("send");
		}
	});
});

describe("AR-006 — confirmação quando o lead pergunta se é robô", () => {
	it("textos oficiais, com e sem nome", () => {
		expect(textoConfirmacao("Maicon")).toBe(
			"Sim, sou um assistente automático do Maicon. Já avisei o Maicon, e ele continua a conversa com você por aqui.",
		);
		expect(textoConfirmacao(null)).toBe(
			"Sim, sou um assistente automático. Já avisei a equipe, e uma pessoa continua a conversa com você por aqui.",
		);
	});

	it("ehConfirmacaoOficial casa só o texto inteiro", () => {
		expect(ehConfirmacaoOficial(textoConfirmacao("Maicon"))).toBe(true);
		expect(ehConfirmacaoOficial(textoConfirmacao(null))).toBe(true);
		expect(
			ehConfirmacaoOficial(
				`${textoConfirmacao("Maicon")} Quanto é o seu orçamento?`,
			),
		).toBe(false);
		expect(ehConfirmacaoOficial(`Oi! ${textoConfirmacao(null)}`)).toBe(false);
		expect(ehConfirmacaoOficial("Sim, sou um assistente automático.")).toBe(
			false,
		);
	});

	it("AR-010 deixa sair só a confirmação oficial depois do handoff", () => {
		const emHandoff = {
			handoffActive: true,
			engagementMode: "awaiting_human" as const,
		};
		expect(
			evaluatePolicy(
				validInbound({
					conversation: emHandoff,
					outbound: { text: textoConfirmacao("Maicon") },
				}),
			).action,
		).toBe("send");
		expect(
			evaluatePolicy(
				validInbound({
					conversation: emHandoff,
					outbound: { text: "Oi! Ainda está por aí?" },
				}),
			),
		).toMatchObject({ action: "block", reason: "ar010_handoff_ativo" });
	});

	it("a confirmação continua sujeita a kill switch, opt-out e base legal", () => {
		const texto = textoConfirmacao("Maicon");
		const emHandoff = {
			handoffActive: true,
			engagementMode: "awaiting_human" as const,
		};
		expect(
			evaluatePolicy(
				validInbound({
					conversation: emHandoff,
					context: { killSwitch: true },
					outbound: { text: texto },
				}),
			),
		).toMatchObject({ action: "block", reason: "kill_switch_ativo" });
		expect(
			evaluatePolicy(
				validInbound({
					conversation: emHandoff,
					lead: { optOut: true },
					outbound: { text: texto },
				}),
			),
		).toMatchObject({ action: "block", reason: "ar005_opt_out" });
		expect(
			evaluatePolicy(
				validInbound({
					conversation: emHandoff,
					lead: { legalRegisteredAt: null },
					outbound: { text: texto },
				}),
			),
		).toMatchObject({ action: "block", reason: "ar011_base_legal" });
	});
});

describe("AR-006 — pedido de pessoa (resposta PESSOA)", () => {
	it("aciona o gatilho 'pessoa' com a palavra sozinha ou o pedido explícito", () => {
		for (const texto of [
			"PESSOA",
			"pessoa",
			" Pessoa! ",
			"Quero falar com uma pessoa",
			"posso falar com um atendente?",
			"prefiro falar com o humano",
		]) {
			expect(detectarGatilhoHandoff(texto)).toBe("pessoa");
		}
	});

	it("não confunde 'pessoa' no meio de uma frase com o pedido", () => {
		expect(PEDIDO_PESSOA_TERM.test("A pessoa responsável sou eu.")).toBe(false);
		expect(
			PEDIDO_PESSOA_TERM.test("Cada pessoa da equipe usa o sistema."),
		).toBe(false);
	});

	it("a pergunta 'é robô?' continua acionando handoff", () => {
		expect(detectarGatilhoHandoff("isso é um robô?")).toBe("bot");
		expect(detectarGatilhoHandoff("estou falando com uma IA?")).toBe("bot");
	});
});
