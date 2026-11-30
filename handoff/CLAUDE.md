# Instruções para o agente (copie para a raiz do repositório)

Este projeto usa o design system GlamFinanças. Antes de mexer em qualquer tela:

1. Leia `design/README.md` (tokens, componentes, regras de mobile).
2. Abra `design/Design System GlamFinancas.dc.html` como referência visual de cores, tamanhos e estados.
3. O CSS base é `resources/css/app.css` (conteúdo de `design/glam-ui.css`). Use as classes existentes (`.field`, `.btn-primary`, `.btn-plain`, `.panel`, `.opcao`, `.tabs`, `.sheet`, `.modal`) em vez de criar estilos novos.

Regras:
- Cores só da paleta brand-* e slate/emerald/rose/amber do Tailwind. Raio 12px em campos e botões, 16px em painéis.
- Controles com 44px de altura no desktop e 48px no mobile; texto de campo 16px no mobile.
- Nada de `<select>` nativo: use `<Select>` (desktop: listbox, mobile: bottom sheet). Datas: `<DatePicker>`. Número de parcelas: `<Stepper>`.
- Todo campo tem estados de hover, foco (borda brand-700 + anel brand-100 de 3px), erro (`aria-invalid`, vermelho) e desabilitado. Pendência é âmbar.
- Abaixo de `lg`: `<BottomNav>` no `Shell.tsx` (Início, Lançamentos, Lançar, Cartões, Mais).
- Não mude textos, rotas nem regras de negócio ao aplicar o visual.
