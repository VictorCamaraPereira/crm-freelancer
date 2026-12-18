import { TestBed } from "@angular/core/testing";
import { App } from "./app";

describe("App (Fichário do Freelancer)", () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it("cria o componente", () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it("renderiza o título e o aviso de dados fictícios", async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector("h1")?.textContent).toContain("Fichário do Freelancer");
    expect(compiled.textContent).toContain("clientes fictícios");
  });

  it("sem login, mostra a tela de entrada e nenhuma ficha", async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector(".cartao-login")).toBeTruthy();
    expect(compiled.textContent).toContain("Abre teu fichário");
    expect(compiled.querySelectorAll(".ficha").length).toBe(0);
    expect(compiled.textContent).not.toContain("Padaria Exemplo");
  });
});
