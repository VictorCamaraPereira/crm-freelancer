import { Component, computed, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import {
  avancarEtapa,
  clientesEsfriando,
  diasSemContato,
  ETAPAS,
  filtrarClientes,
  followUpsDeHoje,
  followUpsVencidos,
  formatarBRL,
  formatarDataBR,
  gerarExemplos,
  moverEtapa,
  ordenarClientes,
  pipelinePorEtapa,
  probabilidadeEtapa,
  registrarContato,
  rotuloEtapa,
  situacaoFollowUp,
  taxaConversao,
  ticketMedioFechado,
  totalFechado,
  validarNovoCliente,
  valorPipelineBruto,
  valorPonderado,
  type Cliente,
  type Etapa,
  type Ordenacao,
} from "./crm";
import { criarAuth, type Usuario } from "./auth";

/** Chave antiga (antes do login): a primeira conta criada herda esses dados. */
const CHAVE_LEGADA = "crm-freelancer-v1";
const auth = criarAuth("crm-freelancer");

function hojeISO(): string {
  const agora = new Date();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${agora.getFullYear()}-${mes}-${dia}`;
}

@Component({
  selector: "app-root",
  imports: [FormsModule],
  templateUrl: "./app.html",
  styleUrl: "./app.css",
})
export class App {
  protected readonly hoje = hojeISO();
  protected readonly etapas = ETAPAS;
  protected readonly formatarBRL = formatarBRL;
  protected readonly formatarDataBR = formatarDataBR;
  protected readonly rotuloEtapa = rotuloEtapa;
  protected readonly probabilidadeEtapa = probabilidadeEtapa;

  protected readonly usuario = signal<Usuario | null>(null);
  protected readonly modoAuth = signal<"entrar" | "cadastrar">("entrar");
  protected readonly erroAuth = signal("");
  protected readonly ocupadoAuth = signal(false);
  protected authForm = { nome: "", email: "", senha: "" };

  protected readonly clientes = signal<Cliente[]>([]);
  protected readonly busca = signal("");
  protected readonly etapaFiltro = signal<Etapa | "todas">("todas");
  protected readonly ordenacao = signal<Ordenacao>("followup");
  protected readonly aviso = signal("");
  protected readonly mostrarForm = signal(false);

  protected form = {
    nome: "",
    empresa: "",
    email: "",
    telefone: "",
    valorEstimado: "",
    origem: "Indicação",
    notas: "",
  };

  protected readonly visiveis = computed(() =>
    ordenarClientes(
      filtrarClientes(this.clientes(), { busca: this.busca(), etapa: this.etapaFiltro() }),
      this.ordenacao(),
    ),
  );
  protected readonly pipeline = computed(() => pipelinePorEtapa(this.clientes()));
  protected readonly bruto = computed(() => valorPipelineBruto(this.clientes()));
  protected readonly ponderado = computed(() => valorPonderado(this.clientes()));
  protected readonly fechado = computed(() => totalFechado(this.clientes()));
  protected readonly conversao = computed(() => taxaConversao(this.clientes()));
  protected readonly ticket = computed(() => ticketMedioFechado(this.clientes()));
  protected readonly vencidos = computed(() => followUpsVencidos(this.clientes(), this.hoje));
  protected readonly deHoje = computed(() => followUpsDeHoje(this.clientes(), this.hoje));
  protected readonly esfriando = computed(() => clientesEsfriando(this.clientes(), this.hoje));

  constructor() {
    // Sessão salva neste navegador? Volta direto pro fichário da conta.
    auth
      .sessaoAtual()
      .then((u) => {
        if (u) this.abrirConta(u, false);
      })
      .catch(() => {
        /* sem WebCrypto/sessão: fica na tela de entrada */
      });
  }

  /** Abre o fichário DA CONTA: só os clientes dela. Conta nova começa com exemplos. */
  private abrirConta(u: Usuario, primeiraConta: boolean): void {
    if (primeiraConta) auth.migrarLegado(u.id, CHAVE_LEGADA);
    let carregou = false;
    try {
      const salvo = localStorage.getItem(auth.chaveDados(u.id));
      if (salvo) {
        const lista = JSON.parse(salvo) as Cliente[];
        if (Array.isArray(lista)) {
          this.clientes.set(lista);
          carregou = true;
        }
      }
    } catch {
      /* dado corrompido: fica o exemplo fictício */
    }
    if (!carregou) this.clientes.set(gerarExemplos(this.hoje));
    this.usuario.set(u);
  }

  protected async enviarAuth(): Promise<void> {
    this.erroAuth.set("");
    this.ocupadoAuth.set(true);
    try {
      if (this.modoAuth() === "cadastrar") {
        const { usuario: u, primeiraConta } = await auth.cadastrar(
          this.authForm.nome,
          this.authForm.email,
          this.authForm.senha,
        );
        this.abrirConta(u, primeiraConta);
        this.aviso.set(
          primeiraConta
            ? `Conta criada, ${u.nome.split(" ")[0]}! Se já tinha fichas neste navegador, elas vieram pro teu fichário.`
            : `Conta criada, ${u.nome.split(" ")[0]}! Teu fichário começa com clientes fictícios de exemplo.`,
        );
      } else {
        const u = await auth.entrar(this.authForm.email, this.authForm.senha);
        this.abrirConta(u, false);
        this.aviso.set(`Bem-vindo de volta, ${u.nome.split(" ")[0]}! Bora vender, mano.`);
      }
      this.authForm = { nome: "", email: "", senha: "" };
    } catch (erro) {
      this.erroAuth.set(erro instanceof Error ? erro.message : "Não deu pra entrar. Tenta de novo aí.");
    } finally {
      this.ocupadoAuth.set(false);
    }
  }

  protected alternarModoAuth(): void {
    this.modoAuth.set(this.modoAuth() === "entrar" ? "cadastrar" : "entrar");
    this.erroAuth.set("");
  }

  protected async sair(): Promise<void> {
    await auth.sair();
    this.usuario.set(null);
    this.clientes.set([]);
    this.aviso.set("");
    this.modoAuth.set("entrar");
  }

  private salvar(): void {
    const u = this.usuario();
    if (!u) return; // sem conta logada, nada é salvo em chave nenhuma
    try {
      localStorage.setItem(auth.chaveDados(u.id), JSON.stringify(this.clientes()));
    } catch {
      /* sem espaço/permissão: segue sem salvar */
    }
  }

  protected situacao(c: Cliente): string {
    return situacaoFollowUp(c, this.hoje);
  }

  protected semContato(c: Cliente): number {
    return diasSemContato(c, this.hoje);
  }

  protected adicionar(): void {
    const novo = {
      nome: this.form.nome,
      empresa: this.form.empresa,
      email: this.form.email,
      telefone: this.form.telefone,
      valorEstimado: Number(this.form.valorEstimado.replace(",", ".")) || 0,
      origem: this.form.origem,
    };
    const erros = validarNovoCliente(novo, this.clientes());
    if (erros.length) {
      this.aviso.set(erros.join(" "));
      return;
    }
    const cliente: Cliente = {
      ...novo,
      id: `c-${Date.now()}`,
      etapa: "lead",
      ultimoContato: this.hoje,
      proximoFollowUp: null,
      notas: this.form.notas,
    };
    this.clientes.update((atual) => [...atual, cliente]);
    this.salvar();
    this.form = { nome: "", empresa: "", email: "", telefone: "", valorEstimado: "", origem: "Indicação", notas: "" };
    this.mostrarForm.set(false);
    this.aviso.set(`Ficha de "${cliente.nome}" criada como lead novo. Bora vender, mano.`);
  }

  protected avancar(c: Cliente): void {
    const atualizado = avancarEtapa(c, this.hoje);
    this.clientes.update((atual) => atual.map((x) => (x.id === c.id ? atualizado : x)));
    this.salvar();
    this.aviso.set(
      atualizado.etapa === "fechado"
        ? `🎉 ${c.nome} FECHOU por ${formatarBRL(c.valorEstimado)}!`
        : `${c.nome} avançou pra "${rotuloEtapa(atualizado.etapa)}".`,
    );
  }

  protected mover(c: Cliente, etapa: Etapa): void {
    const atualizado = moverEtapa(c, etapa, this.hoje);
    this.clientes.update((atual) => atual.map((x) => (x.id === c.id ? atualizado : x)));
    this.salvar();
    this.aviso.set(`${c.nome} agora tá em "${rotuloEtapa(etapa)}".`);
  }

  protected contatei(c: Cliente): void {
    const atualizado = registrarContato(c, this.hoje, 3);
    this.clientes.update((atual) => atual.map((x) => (x.id === c.id ? atualizado : x)));
    this.salvar();
    this.aviso.set(
      `Contato com ${c.nome} registrado hoje. Próximo follow-up: ${formatarDataBR(atualizado.proximoFollowUp)}.`,
    );
  }

  protected restaurarExemplo(): void {
    this.clientes.set(gerarExemplos(this.hoje));
    this.salvar();
    this.aviso.set("Fichário restaurado pros clientes fictícios de exemplo.");
  }
}
