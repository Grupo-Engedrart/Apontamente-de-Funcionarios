# Arquitetura do Sistema de Apontamento Diário

## Visão Geral
Sistema web responsivo para apontamento diário de mão de obra, integrado com Google Sheets e otimizado para tablets Android.

## Tecnologias Utilizadas
- **Frontend**: HTML5, CSS3 (Tailwind CSS), JavaScript (Vanilla)
- **Backend**: JavaScript (Client-side)
- **Banco de Dados**: Google Sheets API
- **Hospedagem**: Netlify (Static Site)
- **Estilo**: Design minimalista com cores neutras (#F8F9FA, #212529, #495057, #6C757D)

## Estrutura de Arquivos
```
/output/
├── index.html              # Tela de login
├── main.html               # Tela principal de apontamento
├── obras.html              # Tela de seleção de obras
├── distribuicao.html       # Tela de distribuição por função
├── main.js                 # Lógica principal do aplicativo
├── google-sheets.js        # Integração com Google Sheets
├── utils.js                # Funções utilitárias
├── resources/              # Recursos estáticos
│   └── icons/              # Ícones do aplicativo
└── manual.md               # Manual do usuário
```

## Componentes Principais

### 1. Sistema de Login
- Validação de PIN universal
- Redirecionamento para tela principal
- Armazenamento de sessão

### 2. Gerenciamento de Dados
- **Funcionários**: Cadastro com funções específicas
- **Obras**: Obras ativas para apontamento
- **Funções**: Tipos de funções disponíveis
- **Inatividades**: Motivos de inatividade
- **Registros Diários**: Histórico de apontamentos

### 3. Lógica de Negócio
- Validação de limites por função
- Cálculo automático de totais
- Verificação de distribuição completa
- Controle de consistência dos dados

### 4. Interface do Usuário
- Design responsivo para tablets
- Botões grandes para fácil interação
- Feedback visual imediato
- Navegação intuitiva

## Fluxo de Dados
1. Login → Validação PIN
2. Tela Principal → Seleção de data e visualização de resumo
3. Adicionar Obra → Seleção de obra ativa
4. Distribuição → Alocação de funcionários por função
5. Registrar Dia → Validação e gravação no Google Sheets

## Segurança
- PIN único para acesso
- Validação de dados em tempo real
- Controle de transações no Google Sheets
- Armazenamento seguro de configurações

## Performance
- Carregamento assíncrono de dados
- Cache local para operações rápidas
- Otimização para tablets Android
- Resposta imediata às interações do usuário