# GlamFinanças — Design system (handoff)

Referência visual: `Design System GlamFinancas.dc.html` (abra no navegador; os arquivos `support.js` e `public/brand/` precisam estar ao lado). É um protótipo em HTML: recrie no código existente (React + Tailwind + Inertia), não copie o HTML.

## 1. Tokens
Mantêm os do `tailwind.config.js`:

| Token | Valor | Uso |
|---|---|---|
| brand-50 | #EEF3FB | fundo de item ativo, opção marcada |
| brand-100 | #DCE6FB | anel de foco (3px) |
| brand-500 | #5AA9FF | borda de opção marcada, anel de foco de botão |
| brand-700 | #1E4FD8 | primário, borda de foco do campo, checkbox |
| brand-900 | #0B1F3A | hover do primário, header mobile, backdrop |
| slate-* | Tailwind | textos e bordas |
| emerald / rose / amber | Tailwind | sucesso/receita, erro/despesa, atenção |

Raio: 6 (check) · 12 (campo, botão) · 16 (painel) · 20 (modal) · 24 (bottom sheet).
Altura de controle: 44px desktop / 48px mobile. Texto do campo: 14px desktop / 16px mobile.

## 2. Instalação
1. Substitua o conteúdo de `resources/css/app.css` por `glam-ui.css`.
2. As classes existentes (`.field`, `.btn-primary`, `.btn-plain`, `.panel`, `.opcao`) continuam funcionando, agora com estados de hover, foco, erro e desabilitado.
3. Marque erros com `aria-invalid="true"` no campo (o `CampoDinheiro` já recebe `invalido`: troque `border-red-400` por `aria-invalid={invalido}`).
4. Mensagem de erro: `<span class="error-msg"><AlertCircle size={14}/>{error}</span>` no `Campo` do `FormLancamento`.

## 3. Componentes React sugeridos
- **`<Select>`** (substitui `<select className="field">`): botão `.field` + `.listbox` no desktop; abaixo de `sm` abre `.sheet` com `.option`. Props: `value, onChange, options:[valor, rótulo][], placeholder, invalido`. Busca a partir de 8 opções. Teclado: ↑↓ Enter Esc, `role="listbox"`/`role="option"` com `aria-selected`.
- **`<DatePicker>`**: botão `.field` com ícone `CalendarDays` + popover com grade 7 colunas (botões 34px, dia selecionado brand-700, hoje com borda brand-500), atalhos Hoje/Ontem. No mobile, o calendário abre no `.sheet`. O `SeletorMes` pode usar o mesmo painel em grade de meses.
- **`<Stepper>`** (campo de número): `.field-group` com `.field-step` − / + — substitui o input number de parcelas.
- **`<Switch>`**: `<input type="checkbox" role="switch" className="switch">`.
- **`<Tabs>`**: `.tabs` + `.tab` com `role="tab"` e `aria-selected`.
- **`<Modal>`**: `.modal-backdrop` + `.modal`. No mobile já vira bottom sheet (encosta embaixo, cantos de 24px). Fecha com Esc e clique fora (mesma lógica do `ContaMenu`).
- **`<BottomNav>`** em `Shell.tsx`: renderizar abaixo de `lg` no lugar do botão hambúrguer: Início, Lançamentos, Lançar (FAB → `/rapido`), Cartões, Mais (abre `.sheet` com os demais links do menu). Adicione `pb-24 lg:pb-0` no `<main>`.

## 4. Mobile
- Navegação principal: bottom navigation (opção 1b).
- Seções com subdivisões (Cadastros, Lançamentos): tabs roláveis no topo (1a).
- Novo lançamento: formulário em 3 etapas com botão fixo no rodapé (1c): Quanto e o quê → Detalhes → Pagamento.
- Tabelas viram lista de linhas de 64px (ícone, descrição, categoria · data, valor à direita).

- Lançamento rápido (`Pages/Rapido.tsx`), seção 07 da referência:
  - "Pago com" e "Cartão" viram chips/cartões de toque (40–52px), sem `<select>`. Chip ativo: fundo brand-900, texto branco.
  - Parcelas usa `<Stepper>`.
  - Botão Lançar fixo no rodapé, acima da BottomNav, com o valor no texto. Desabilitado: fundo slate-200, texto slate-400 (não usar só `opacity-50`).
  - Pendência (falta valor, cartão ou tipo de receita) em âmbar: borda amber-500 + anel amber-100, aviso em caixa amber-50. Erro continua vermelho.
  - Campo vazio: exemplos + dica de tela inicial. Com texto: só a conferência.
  - A interpretação continua no servidor (`POST /rapido/interpretar`); o parser do protótipo é só simulação.
