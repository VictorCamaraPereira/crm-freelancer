import {
  avancarEtapa,
  clientesEsfriando,
  diasSemContato,
  emailValido,
  filtrarClientes,
  followUpsDeHoje,
  followUpsVencidos,
  formatarBRL,
  formatarDataBR,
  gerarExemplos,
  moverEtapa,
  ordenarClientes,
  parseNumeroBR,
  sanitizarClientes,
  pipelinePorEtapa,
  probabilidadeEtapa,
  registrarContato,
  situacaoFollowUp,
  somarDias,
  taxaConversao,
  telefoneValido,
  ticketMedioFechado,
  totalFechado,
  validarNovoCliente,
  valorPipelineBruto,
  valorPonderado,
  type Cliente,
} from "./crm";

const HOJE = "2026-12-18";
const cli = (extra: Partial<Cliente>): Cliente => ({
  id: "x", nome: "Teste", empresa: "Empresa Teste", email: "teste@exemplo.ficticio",
  telefone: "(11) 98888-7777", etapa: "lead", valorEstimado: 1000,
  ultimoContato: HOJE, proximoFollowUp: null, origem: "Indicação", notas: "", ...extra,
});

describe("etapas e probabilidade", () => {
  it("probabilidades do funil", () => {
    expect(probabilidadeEtapa("lead")).toBe(10);
    expect(probabilidadeEtapa("conversa")).toBe(30);
    expect(probabilidadeEtapa("proposta")).toBe(60);
    expect(probabilidadeEtapa("fechado")).toBe(100);
    expect(probabilidadeEtapa("perdido")).toBe(0);
  });
  it("avancarEtapa segue o funil", () => {
    expect(avancarEtapa(cli({ etapa: "lead" }), HOJE).etapa).toBe("conversa");
    expect(avancarEtapa(cli({ etapa: "conversa" }), HOJE).etapa).toBe("proposta");
    expect(avancarEtapa(cli({ etapa: "proposta" }), HOJE).etapa).toBe("fechado");
  });
  it("fechado e perdido não avançam", () => {
    expect(avancarEtapa(cli({ etapa: "fechado" }), HOJE).etapa).toBe("fechado");
    expect(avancarEtapa(cli({ etapa: "perdido" }), HOJE).etapa).toBe("perdido");
  });
  it("avancar atualiza último contato e não muta", () => {
    const original = cli({ etapa: "lead", ultimoContato: "2026-12-01" });
    const novo = avancarEtapa(original, HOJE);
    expect(novo.ultimoContato).toBe(HOJE);
    expect(original.etapa).toBe("lead");
  });
  it("mover pra fechado/perdido limpa follow-up", () => {
    const c = cli({ proximoFollowUp: "2026-12-20" });
    expect(moverEtapa(c, "fechado", HOJE).proximoFollowUp).toBeNull();
    expect(moverEtapa(c, "perdido", HOJE).proximoFollowUp).toBeNull();
    expect(moverEtapa(c, "conversa", HOJE).proximoFollowUp).toBe("2026-12-20");
  });
  it("mover pra mesma etapa não muda nada", () => {
    const c = cli({ etapa: "lead" });
    expect(moverEtapa(c, "lead", HOJE)).toBe(c);
  });
});

describe("dinheiro do pipeline", () => {
  const lista = [
    cli({ id: "1", etapa: "lead", valorEstimado: 1000 }),
    cli({ id: "2", etapa: "proposta", valorEstimado: 5000 }),
    cli({ id: "3", etapa: "fechado", valorEstimado: 4000 }),
    cli({ id: "4", etapa: "perdido", valorEstimado: 9000 }),
  ];
  it("valor ponderado só conta ativo com probabilidade", () => {
    expect(valorPonderado(lista)).toBe(100 + 3000);
  });
  it("pipeline bruto soma ativos", () => expect(valorPipelineBruto(lista)).toBe(6000));
  it("total fechado", () => expect(totalFechado(lista)).toBe(4000));
  it("pipelinePorEtapa traz as 5 etapas", () => {
    const r = pipelinePorEtapa(lista);
    expect(r).toHaveLength(5);
    expect(r.find((e) => e.etapa === "proposta")).toEqual({ etapa: "proposta", quantidade: 1, valor: 5000 });
  });
  it("taxa de conversão entre decididos", () => expect(taxaConversao(lista)).toBe(50));
  it("taxa sem decididos é 0", () => expect(taxaConversao([cli({})])).toBe(0));
  it("ticket médio fechado", () => {
    expect(ticketMedioFechado([...lista, cli({ id: "5", etapa: "fechado", valorEstimado: 6000 })])).toBe(5000);
    expect(ticketMedioFechado([cli({})])).toBe(0);
  });
  it("formatarBRL", () => expect(formatarBRL(4900)).toContain("4.900,00"));
});

describe("follow-up e esfriando", () => {
  const lista = [
    cli({ id: "vencido", proximoFollowUp: "2026-12-16" }),
    cli({ id: "hoje", proximoFollowUp: HOJE }),
    cli({ id: "futuro", proximoFollowUp: "2026-12-22" }),
    cli({ id: "fechado-vencido", etapa: "fechado", proximoFollowUp: "2026-12-10" }),
    cli({ id: "sem-data", proximoFollowUp: null }),
  ];
  it("vencidos só ativos e ordenados", () => {
    expect(followUpsVencidos(lista, HOJE).map((c) => c.id)).toEqual(["vencido"]);
  });
  it("de hoje", () => expect(followUpsDeHoje(lista, HOJE).map((c) => c.id)).toEqual(["hoje"]));
  it("situacaoFollowUp cobre todos os casos", () => {
    expect(situacaoFollowUp(lista[0], HOJE)).toBe("vencido");
    expect(situacaoFollowUp(lista[1], HOJE)).toBe("hoje");
    expect(situacaoFollowUp(lista[2], HOJE)).toBe("futuro");
    expect(situacaoFollowUp(lista[3], HOJE)).toBe("encerrado");
    expect(situacaoFollowUp(lista[4], HOJE)).toBe("sem-data");
  });
  it("diasSemContato", () => {
    expect(diasSemContato(cli({ ultimoContato: "2026-12-08" }), HOJE)).toBe(10);
  });
  it("esfriando: ativo sem contato há mais de 14 dias", () => {
    const esfriando = clientesEsfriando(
      [
        cli({ id: "frio", ultimoContato: "2026-11-20" }),
        cli({ id: "morno", ultimoContato: "2026-12-10" }),
        cli({ id: "fechado-frio", etapa: "fechado", ultimoContato: "2026-11-01" }),
      ],
      HOJE,
    );
    expect(esfriando.map((c) => c.id)).toEqual(["frio"]);
  });
  it("registrarContato agenda próximo follow-up", () => {
    const c = registrarContato(cli({ ultimoContato: "2026-12-01" }), HOJE, 3);
    expect(c.ultimoContato).toBe(HOJE);
    expect(c.proximoFollowUp).toBe("2026-12-21");
    expect(registrarContato(c, HOJE, null).proximoFollowUp).toBeNull();
  });
  it("somarDias e formatarDataBR", () => {
    expect(somarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(formatarDataBR(HOJE)).toBe("18/12/2026");
    expect(formatarDataBR(null)).toBe("—");
  });
});

describe("busca, filtro e ordenação", () => {
  const lista = [
    cli({ id: "1", nome: "Padaria Pão Dourado", empresa: "Padaria", etapa: "proposta", valorEstimado: 4900, proximoFollowUp: "2026-12-20", ultimoContato: "2026-12-16" }),
    cli({ id: "2", nome: "Clínica Sorriso", empresa: "Clínica", etapa: "conversa", valorEstimado: 6900, proximoFollowUp: null, ultimoContato: "2026-12-01" }),
    cli({ id: "3", nome: "Oficina do Zé", empresa: "Oficina", etapa: "lead", valorEstimado: 3500, proximoFollowUp: "2026-12-18", ultimoContato: "2026-12-17" }),
  ];
  it("busca ignora acento", () => {
    expect(filtrarClientes(lista, { busca: "clinica" }).map((c) => c.id)).toEqual(["2"]);
    expect(filtrarClientes(lista, { busca: "pao" }).map((c) => c.id)).toEqual(["1"]);
  });
  it("filtro por etapa", () => {
    expect(filtrarClientes(lista, { etapa: "lead" }).map((c) => c.id)).toEqual(["3"]);
    expect(filtrarClientes(lista, { etapa: "todas" })).toHaveLength(3);
  });
  it("ordenar por valor desc", () => {
    expect(ordenarClientes(lista, "valor-desc").map((c) => c.id)).toEqual(["2", "1", "3"]);
  });
  it("ordenar por follow-up: vencido/hoje primeiro, sem data por último", () => {
    expect(ordenarClientes(lista, "followup").map((c) => c.id)).toEqual(["3", "1", "2"]);
  });
  it("ordenar por contato mais antigo", () => {
    expect(ordenarClientes(lista, "contato-antigo").map((c) => c.id)).toEqual(["2", "1", "3"]);
  });
  it("ordenar não muta a lista", () => {
    ordenarClientes(lista, "valor-desc");
    expect(lista[0].id).toBe("1");
  });
});

describe("validação", () => {
  const novo = { nome: "Novo", empresa: "Empresa", email: "novo@exemplo.ficticio", telefone: "(11) 97777-6666", valorEstimado: 1000, origem: "Site" };
  it("válido sem erros", () => expect(validarNovoCliente(novo, [])).toEqual([]));
  it("nome vazio é erro", () => expect(validarNovoCliente({ ...novo, nome: " " }, []).length).toBeGreaterThan(0));
  it("e-mail inválido é erro, vazio pode", () => {
    expect(validarNovoCliente({ ...novo, email: "sem-arroba" }, []).join(" ")).toContain("E-mail");
    expect(validarNovoCliente({ ...novo, email: "" }, [])).toEqual([]);
  });
  it("e-mail duplicado é erro", () => {
    expect(validarNovoCliente(novo, [cli({ email: "NOVO@exemplo.ficticio" })]).join(" ")).toContain("Já tem");
  });
  it("valor negativo é erro", () => expect(validarNovoCliente({ ...novo, valorEstimado: -1 }, []).length).toBeGreaterThan(0));
  it("emailValido / telefoneValido", () => {
    expect(emailValido("a@b.com")).toBe(true);
    expect(emailValido("a@b")).toBe(false);
    expect(telefoneValido("(11) 97777-6666")).toBe(true);
    expect(telefoneValido("123")).toBe(false);
    expect(telefoneValido("")).toBe(true); // opcional
  });
});

describe("exemplos fictícios", () => {
  it("tem todas as situações pra demonstrar", () => {
    const ex = gerarExemplos(HOJE);
    expect(ex.every((c) => c.email.endsWith("@exemplo.ficticio"))).toBe(true);
    expect(followUpsVencidos(ex, HOJE).length).toBeGreaterThan(0);
    expect(followUpsDeHoje(ex, HOJE).length).toBeGreaterThan(0);
    expect(clientesEsfriando(ex, HOJE).length).toBeGreaterThan(0);
    expect(totalFechado(ex)).toBeGreaterThan(0);
  });
});

describe("regressões da revisão 10x", () => {
  it("valor pt-BR com milhar não vira 0 em silêncio", () => {
    expect(parseNumeroBR("4.900,00")).toBe(4900);
    expect(parseNumeroBR("4.900")).toBe(4900);
    expect(parseNumeroBR("4900")).toBe(4900);
    expect(parseNumeroBR("abc")).toBeNull();
  });
  it("telefone com +55 vale; e-mail com domínio quebrado não", () => {
    expect(telefoneValido("+55 11 97777-6666")).toBe(true);
    expect(emailValido("a@b..com")).toBe(false);
    expect(emailValido("a@.com")).toBe(false);
    expect(emailValido("maria@exemplo.com")).toBe(true);
  });
  it("follow-up negativo não agenda no passado", () => {
    expect(registrarContato(cli({}), HOJE, -5).proximoFollowUp).toBe(HOJE);
  });
  it("sanitizarClientes filtra ficha corrompida", () => {
    const ok = cli({});
    expect(sanitizarClientes([ok, { ...ok, valorEstimado: "muito" }, { ...ok, etapa: "hack" }, null])).toHaveLength(1);
    expect(sanitizarClientes("lixo")).toBeNull();
  });
});
