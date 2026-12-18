// Lógica pura do CRM — sem Angular, sem navegador. Testável isolada (crm.spec.ts).

export type Etapa = "lead" | "conversa" | "proposta" | "fechado" | "perdido";

export const ETAPAS: { id: Etapa; rotulo: string; probabilidade: number }[] = [
  { id: "lead", rotulo: "Lead novo", probabilidade: 10 },
  { id: "conversa", rotulo: "Em conversa", probabilidade: 30 },
  { id: "proposta", rotulo: "Proposta enviada", probabilidade: 60 },
  { id: "fechado", rotulo: "Fechado 🎉", probabilidade: 100 },
  { id: "perdido", rotulo: "Perdido", probabilidade: 0 },
];

export interface Cliente {
  id: string;
  nome: string;
  empresa: string;
  email: string;
  telefone: string;
  etapa: Etapa;
  valorEstimado: number; // R$ do projeto/oportunidade
  ultimoContato: string; // AAAA-MM-DD
  proximoFollowUp: string | null; // AAAA-MM-DD
  origem: string; // indicação, Instagram, site...
  notas: string;
}

export function rotuloEtapa(etapa: Etapa): string {
  return ETAPAS.find((e) => e.id === etapa)?.rotulo ?? etapa;
}

export function probabilidadeEtapa(etapa: Etapa): number {
  return ETAPAS.find((e) => e.id === etapa)?.probabilidade ?? 0;
}

export function estaAtivo(c: Cliente): boolean {
  return c.etapa !== "fechado" && c.etapa !== "perdido";
}

/** Valor ponderado: quanto o pipeline "vale" considerando a chance de fechar. */
export function valorPonderado(clientes: Cliente[]): number {
  return arredondar(
    clientes
      .filter(estaAtivo)
      .reduce((s, c) => s + (c.valorEstimado * probabilidadeEtapa(c.etapa)) / 100, 0),
  );
}

export function valorPipelineBruto(clientes: Cliente[]): number {
  return arredondar(clientes.filter(estaAtivo).reduce((s, c) => s + c.valorEstimado, 0));
}

export function totalFechado(clientes: Cliente[]): number {
  return arredondar(
    clientes.filter((c) => c.etapa === "fechado").reduce((s, c) => s + c.valorEstimado, 0),
  );
}

export interface ResumoEtapa {
  etapa: Etapa;
  quantidade: number;
  valor: number;
}

export function pipelinePorEtapa(clientes: Cliente[]): ResumoEtapa[] {
  return ETAPAS.map(({ id }) => {
    const daEtapa = clientes.filter((c) => c.etapa === id);
    return {
      etapa: id,
      quantidade: daEtapa.length,
      valor: arredondar(daEtapa.reduce((s, c) => s + c.valorEstimado, 0)),
    };
  });
}

/** % de fechamento entre oportunidades decididas (fechado + perdido). */
export function taxaConversao(clientes: Cliente[]): number {
  const fechados = clientes.filter((c) => c.etapa === "fechado").length;
  const perdidos = clientes.filter((c) => c.etapa === "perdido").length;
  if (fechados + perdidos === 0) return 0;
  return Math.round((fechados / (fechados + perdidos)) * 100);
}

export function ticketMedioFechado(clientes: Cliente[]): number {
  const fechados = clientes.filter((c) => c.etapa === "fechado");
  if (!fechados.length) return 0;
  return arredondar(totalFechado(clientes) / fechados.length);
}

// --- Datas (strings AAAA-MM-DD, sem fuso) -----------------------------------
export function diferencaDias(deISO: string, ateISO: string): number {
  const [a1, m1, d1] = deISO.split("-").map(Number);
  const [a2, m2, d2] = ateISO.split("-").map(Number);
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86_400_000);
}

export function somarDias(dataISO: string, dias: number): string {
  const [ano, mes, dia] = dataISO.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

export function formatarDataBR(dataISO: string | null): string {
  if (!dataISO) return "—";
  const [ano, mes, dia] = dataISO.split("-");
  return `${dia}/${mes}/${ano}`;
}

export function diasSemContato(c: Cliente, hojeISO: string): number {
  return diferencaDias(c.ultimoContato, hojeISO);
}

/** Follow-up vencido: data passada e cliente ainda ativo. */
export function followUpsVencidos(clientes: Cliente[], hojeISO: string): Cliente[] {
  return clientes
    .filter((c) => estaAtivo(c) && c.proximoFollowUp !== null && c.proximoFollowUp < hojeISO)
    .sort((a, b) => (a.proximoFollowUp ?? "").localeCompare(b.proximoFollowUp ?? ""));
}

export function followUpsDeHoje(clientes: Cliente[], hojeISO: string): Cliente[] {
  return clientes.filter((c) => estaAtivo(c) && c.proximoFollowUp === hojeISO);
}

/** Cliente ativo sem contato há mais de X dias = esfriando, vai perder se bobear. */
export function clientesEsfriando(clientes: Cliente[], hojeISO: string, limiteDias = 14): Cliente[] {
  return clientes
    .filter((c) => estaAtivo(c) && diasSemContato(c, hojeISO) > limiteDias)
    .sort((a, b) => diasSemContato(b, hojeISO) - diasSemContato(a, hojeISO));
}

export type SituacaoFollowUp = "vencido" | "hoje" | "futuro" | "sem-data" | "encerrado";

export function situacaoFollowUp(c: Cliente, hojeISO: string): SituacaoFollowUp {
  if (!estaAtivo(c)) return "encerrado";
  if (!c.proximoFollowUp) return "sem-data";
  if (c.proximoFollowUp < hojeISO) return "vencido";
  if (c.proximoFollowUp === hojeISO) return "hoje";
  return "futuro";
}

// --- Mover de etapa ----------------------------------------------------------
const ORDEM: Etapa[] = ["lead", "conversa", "proposta", "fechado"];

/** Avança uma etapa no funil. Fechado/perdido não avançam. Não muta o original. */
export function avancarEtapa(c: Cliente, hojeISO: string): Cliente {
  const indice = ORDEM.indexOf(c.etapa);
  if (indice === -1 || indice === ORDEM.length - 1) return c;
  return { ...c, etapa: ORDEM[indice + 1], ultimoContato: hojeISO };
}

export function moverEtapa(c: Cliente, etapa: Etapa, hojeISO: string): Cliente {
  if (c.etapa === etapa) return c;
  return {
    ...c,
    etapa,
    ultimoContato: hojeISO,
    proximoFollowUp: etapa === "fechado" || etapa === "perdido" ? null : c.proximoFollowUp,
  };
}

/** Registra contato hoje e agenda o próximo follow-up em X dias. */
export function registrarContato(c: Cliente, hojeISO: string, followUpEmDias: number | null): Cliente {
  return {
    ...c,
    ultimoContato: hojeISO,
    proximoFollowUp: followUpEmDias === null ? null : somarDias(hojeISO, Math.max(0, followUpEmDias)),
  };
}

// --- Busca / filtro / ordenação ---------------------------------------------
function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

export function filtrarClientes(
  clientes: Cliente[],
  filtro: { busca?: string; etapa?: Etapa | "todas" },
): Cliente[] {
  const busca = normalizar(filtro.busca ?? "");
  return clientes.filter((c) => {
    if (filtro.etapa && filtro.etapa !== "todas" && c.etapa !== filtro.etapa) return false;
    if (!busca) return true;
    return [c.nome, c.empresa, c.email, c.origem].some((campo) =>
      normalizar(campo).includes(busca),
    );
  });
}

export type Ordenacao = "followup" | "valor-desc" | "contato-antigo" | "nome";

export function ordenarClientes(clientes: Cliente[], ordenacao: Ordenacao): Cliente[] {
  const copia = [...clientes];
  switch (ordenacao) {
    case "valor-desc":
      return copia.sort((a, b) => b.valorEstimado - a.valorEstimado);
    case "contato-antigo":
      return copia.sort((a, b) => a.ultimoContato.localeCompare(b.ultimoContato));
    case "nome":
      return copia.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    case "followup":
      return copia.sort((a, b) => {
        if (a.proximoFollowUp === b.proximoFollowUp) return b.valorEstimado - a.valorEstimado;
        if (a.proximoFollowUp === null) return 1;
        if (b.proximoFollowUp === null) return -1;
        return a.proximoFollowUp.localeCompare(b.proximoFollowUp);
      });
  }
}

// --- Validação ---------------------------------------------------------------
export function emailValido(email: string): boolean {
  // Rótulos do domínio não podem ser vazios: "a@b..com" e "a@.com" não valem.
  return /^[^\s@.]+(\.[^\s@.]+)*@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/.test(email.trim());
}

export function telefoneValido(telefone: string): boolean {
  let digitos = telefone.replace(/\D/g, "");
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith("55")) {
    digitos = digitos.slice(2); // +55 colado do WhatsApp
  }
  return digitos.length === 0 || digitos.length === 10 || digitos.length === 11;
}

/**
 * Valor do jeito que brasileiro digita: "4.900,00", "4900", "4.900".
 * null se não der pra entender — nunca vira 0 em silêncio.
 */
export function parseNumeroBR(texto: string): number | null {
  const limpo = texto.trim().replace(/^R\$\s*/i, "").replace(/\s/g, "");
  if (!limpo) return null;
  let normalizado: string;
  if (limpo.includes(",")) normalizado = limpo.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(limpo)) normalizado = limpo.replace(/\./g, "");
  else normalizado = limpo;
  if (!/^-?\d+(\.\d+)?$/.test(normalizado)) return null;
  const valor = Number(normalizado);
  return Number.isFinite(valor) ? valor : null;
}

/** Filtra ficha corrompida do storage em vez de quebrar o pipeline. */
export function sanitizarClientes(valor: unknown): Cliente[] | null {
  if (!Array.isArray(valor)) return null;
  const etapas: Etapa[] = ["lead", "conversa", "proposta", "fechado", "perdido"];
  const dataOk = (d: unknown): d is string =>
    typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
  return valor.filter((c): c is Cliente => {
    if (typeof c !== "object" || c === null) return false;
    const x = c as Partial<Cliente>;
    return typeof x.id === "string" && typeof x.nome === "string"
      && typeof x.empresa === "string" && typeof x.email === "string"
      && typeof x.telefone === "string" && typeof x.origem === "string"
      && typeof x.notas === "string"
      && etapas.includes(x.etapa as Etapa)
      && typeof x.valorEstimado === "number" && Number.isFinite(x.valorEstimado)
      && dataOk(x.ultimoContato)
      && (x.proximoFollowUp === null || dataOk(x.proximoFollowUp));
  });
}

export interface NovoCliente {
  nome: string;
  empresa: string;
  email: string;
  telefone: string;
  valorEstimado: number;
  origem: string;
}

export function validarNovoCliente(novo: NovoCliente, existentes: Cliente[]): string[] {
  const erros: string[] = [];
  if (!novo.nome.trim()) erros.push("Nome é obrigatório.");
  if (novo.email.trim() && !emailValido(novo.email)) erros.push("E-mail inválido.");
  if (!telefoneValido(novo.telefone)) erros.push("Telefone precisa ter DDD + número.");
  if (!Number.isFinite(novo.valorEstimado) || novo.valorEstimado < 0)
    erros.push("Valor estimado não pode ser negativo.");
  const email = novo.email.trim().toLowerCase();
  if (email && existentes.some((c) => c.email.trim().toLowerCase() === email)) {
    erros.push("Já tem cliente com esse e-mail na ficha.");
  }
  return erros;
}

export function formatarBRL(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function arredondar(valor: number): number {
  return Math.round(valor * 100) / 100;
}

// --- Exemplos fictícios relativos a hoje -------------------------------------
export function gerarExemplos(hojeISO: string): Cliente[] {
  const mk = (
    id: string, nome: string, empresa: string, etapa: Etapa, valorEstimado: number,
    contatoDiasAtras: number, followUpEmDias: number | null, origem: string, notas: string,
  ): Cliente => ({
    id, nome, empresa, etapa, valorEstimado, origem, notas,
    email: `${id}@exemplo.ficticio`,
    telefone: "(11) 90000-0000",
    ultimoContato: somarDias(hojeISO, -contatoDiasAtras),
    proximoFollowUp: followUpEmDias === null ? null : somarDias(hojeISO, followUpEmDias),
  });
  return [
    mk("c1", "Padaria Exemplo", "Padaria Pão Dourado (fictícia)", "proposta", 4900, 2, 0, "Indicação", "Proposta de site enviada, aguardando retorno do dono."),
    mk("c2", "Clínica Exemplo", "Clínica Sorriso (fictícia)", "conversa", 6900, 5, -1, "Instagram", "Quer agendamento online. Follow-up vencido de propósito no exemplo."),
    mk("c3", "Oficina Exemplo", "Oficina do Zé (fictícia)", "lead", 3500, 1, 2, "Site", "Pediu orçamento pelo formulário, ainda não respondi."),
    mk("c4", "Loja Exemplo", "Loja Vitrine (fictícia)", "fechado", 5900, 10, null, "Indicação", "Fechou! 50% de entrada recebida (exemplo)."),
    mk("c5", "Restaurante Exemplo", "Restaurante Sabor (fictício)", "proposta", 7900, 20, 3, "Prospecção", "Sem contato há 20 dias: esfriando, precisa cutucar."),
    mk("c6", "Academia Exemplo", "Academia Força (fictícia)", "perdido", 4500, 30, null, "Instagram", "Fechou com outra agência. Tentar de novo em 6 meses."),
    mk("c7", "Imobiliária Exemplo", "Imobiliária Lar (fictícia)", "conversa", 9900, 3, 1, "Indicação", "Quer catálogo de imóveis com busca."),
    mk("c8", "Petshop Exemplo", "Petshop AuAu (fictício)", "lead", 2900, 0, 4, "WhatsApp", "Chegou hoje pelo WhatsApp."),
  ];
}
