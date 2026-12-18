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
  parseNumeroBR,
  pipelinePorEtapa,
  sanitizarClientes,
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

/** Chave antiga (era localStorage): migra pra conta no primeiro login. */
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

  private ultimoSalvo: string | null = null;
  private timerSalvar: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // Sessão aberta (cookie)? Volta direto pro fichário da conta.
    auth
      .sessaoAtual()
      .then(async (u) => {
        if (u) await this.abrirConta(u);
      })
      .catch((e) => {
        this.erroAuth.set(e instanceof Error ? e.message : "Não deu pra conferir tua sessão.");
      });
  }

  /**
   * Abre o fichário DA CONTA a partir do banco (sincroniza entre
   * aparelhos). Sem dados no servidor + fichas antigas neste navegador
   * (mesmo e-mail) = migra pra cima. Conta nova começa com exemplos.
   */
  private async abrirConta(u: Usuario): Promise<void> {
    const dados = await auth.carregarDados<Cliente[]>();
    if (dados) {
      const lista = sanitizarClientes(dados);
      if (!lista) throw new Error("Os dados da tua conta vieram estranhos do servidor. Recarrega aí.");
      this.ultimoSalvo = JSON.stringify(lista);
      this.clientes.set(lista);
    } else {
      const antigos = auth.lerDadosLocaisAntigos(u.email, CHAVE_LEGADA);
      const listaAntiga = antigos ? sanitizarClientes(antigos.dados) : null;
      if (antigos && listaAntiga) {
        await auth.salvarDados(listaAntiga);
        antigos.limpar();
        this.ultimoSalvo = JSON.stringify(listaAntiga);
        this.clientes.set(listaAntiga);
        this.aviso.set("☁️ Teu fichário que tava só neste navegador subiu pra tua conta — agora sincroniza entre aparelhos.");
      } else {
        this.clientes.set(gerarExemplos(this.hoje));
        this.ultimoSalvo = null;
        this.usuario.set(u);
        this.salvar(); // exemplos passam a morar na conta
        return;
      }
    }
    this.usuario.set(u);
  }

  protected async enviarAuth(): Promise<void> {
    this.erroAuth.set("");
    this.ocupadoAuth.set(true);
    try {
      if (this.modoAuth() === "cadastrar") {
        const { usuario: u } = await auth.cadastrar(
          this.authForm.nome,
          this.authForm.email,
          this.authForm.senha,
        );
        await this.abrirConta(u);
        this.aviso.set(
          `Conta criada, ${u.nome.split(" ")[0]}! Se já tinha fichas neste navegador com esse e-mail, elas subiram pra tua conta; senão, o fichário começa com clientes fictícios de exemplo.`,
        );
      } else {
        const u = await auth.entrar(this.authForm.email, this.authForm.senha);
        await this.abrirConta(u);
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
    this.ultimoSalvo = null;
    this.usuario.set(null);
    this.clientes.set([]);
    this.aviso.set("");
    this.modoAuth.set("entrar");
  }

  /** Salva no banco (debounce) — o dado da conta não mora mais no navegador. */
  private salvar(): void {
    if (!this.usuario()) return;
    const payload = JSON.stringify(this.clientes());
    if (payload === this.ultimoSalvo) return;
    if (this.timerSalvar) clearTimeout(this.timerSalvar);
    this.timerSalvar = setTimeout(() => {
      auth
        .salvarDados(JSON.parse(payload) as Cliente[])
        .then(() => { this.ultimoSalvo = payload; })
        .catch(() =>
          this.aviso.set("⚠️ Não consegui salvar no servidor agora — confere a internet. A alteração tá na tela e tento de novo na próxima mexida."),
        );
    }, 600);
  }

  protected situacao(c: Cliente): string {
    return situacaoFollowUp(c, this.hoje);
  }

  protected semContato(c: Cliente): number {
    return diasSemContato(c, this.hoje);
  }

  protected adicionar(): void {
    const valor = this.form.valorEstimado.trim() === "" ? 0 : parseNumeroBR(this.form.valorEstimado);
    if (valor === null) {
      this.aviso.set("Confere o valor aí, mano: usa formato tipo 4.900,00.");
      return;
    }
    const novo = {
      nome: this.form.nome,
      empresa: this.form.empresa,
      email: this.form.email,
      telefone: this.form.telefone,
      valorEstimado: valor,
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
