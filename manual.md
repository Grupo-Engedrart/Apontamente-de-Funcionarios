# Manual do Modelo - Sistema de Apontamento Diário

## Visão Geral
Este manual descreve como configurar e utilizar o sistema de apontamento diário de mão de obra, integrado com Google Sheets e otimizado para tablets Android.

## Configuração Inicial

### 1. Preparação do Google Sheets

#### Estrutura das Abas Necessárias:

**Aba: Funcionarios**
- ID_Funcionario (string/número - chave única)
- Nome (string)
- Funcao (string - deve corresponder a uma função na aba Funcoes)

**Aba: Obras**
- ID_Obra (código único da obra)
- Nome_Obra (nome da obra)
- Empresa (string)
- AF (string)

**Aba: Funcoes**
- ID_Funcao
- Nome_Funcao

**Aba: Inatividades**
- ID_Inatividade
- Motivo (ex: Férias, Atestado, Falta justificada, Folga)

**Aba: Registros_Diarios**
- Data (formato YYYY-MM-DD)
- Dia_Semana (segunda, terca, quarta, etc.)
- Feriado ("SIM" ou "NAO")
- Hora_Registro (HH:MM:SS)
- ID_Obra
- Nome_Obra
- Funcao
- Tipo_Registro ("ATIVIDADE" ou "INATIVIDADE")
- Motivo_Inatividade (string vazia se ATIVIDADE)
- Quantidade (inteiro)

### 2. Configuração de Permissões Google Sheets

1. Crie uma nova planilha no Google Sheets
2. Configure as abas conforme especificado acima
3. Obtenha o ID da planilha (presente na URL)
4. Configure as permissões para permitir acesso ao aplicativo
5. Obtenha as credenciais da API do Google Sheets

### 3. Configuração no Netlify

1. Faça upload dos arquivos do aplicativo
2. Configure as variáveis de ambiente:
   - GOOGLE_SHEETS_ID
   - GOOGLE_API_KEY
   - PIN_ACCESS (PIN de acesso universal)
3. Deploy do aplicativo

## Funcionalidades do Sistema

### Login e Acesso
- Acesso único via PIN universal
- Não há cadastro de usuários múltiplos
- Sessão mantida durante o uso

### Apontamento Diário
1. **Seleção de Data**: Data do apontamento (padrão: data atual)
2. **Copiar Último Apontamento**: Copia registros do último dia com apontamentos
3. **Adicionar Obras**: Seleciona obras ativas para apontamento
4. **Distribuição por Função**: Aloca funcionários por função em cada obra
5. **Inatividades**: Registra funcionários inativos com motivos

### Regras de Negócio Implementadas

#### Limites por Função
- Para cada função, o total distribuído (ativo + inativo) não pode exceder o total de funcionários
- Sistema bloqueia tentativas de ultrapassar o limite
- Mensagem de erro clara quando limite é atingido

#### Validação de Fechamento
- Botão "Registrar dia" só é habilitado quando todas as funções estão completamente distribuídas
- Verificação automática do saldo por função
- Confirmação final com opção de marcar como feriado

#### Cálculos Automáticos
- Total por função baseado na aba Funcionarios
- Distribuição ativa somada de todas as obras
- Distribuição inativa somada de todos os motivos
- Saldo calculado automaticamente

### Integração com Google Sheets

#### Leitura de Dados
- Funcionários e suas funções
- Obras ativas
- Tipos de funções
- Motivos de inatividade
- Registros anteriores para cálculos

#### Gravação de Dados
- Registro único por combinação de data, obra, função e tipo
- Hora automática do registro
- Formato otimizado para Power Query
- Estrutura consistente para análise

## Manutenção do Sistema

### Adicionar Novas Obras
1. Acesse a aba "Obras" no Google Sheets
2. Adicione nova linha com ID_Obra, Nome_Obra, Empresa e AF
3. A obra estará disponível no sistema imediatamente

### Atualizar Funcionários
1. Acesse a aba "Funcionarios"
2. Adicione, edite ou remova funcionários
3. Certifique-se de que as funções correspondem à aba "Funcoes"
4. Os totais por função serão recalculados automaticamente

### Gerenciar Funções
1. Acesse a aba "Funcoes"
2. Adicione novas funções conforme necessário
3. Atualize a aba "Funcionarios" para refletir as novas funções

### Atualizar Motivos de Inatividade
1. Acesse a aba "Inatividades"
2. Adicione ou edite motivos conforme necessário
3. Os novos motivos estarão disponíveis no sistema

## Solução de Problemas

### Problemas Comuns

**Sistema não carrega dados**
- Verifique as permissões do Google Sheets
- Confirme o ID da planilha e chave de API
- Verifique a estrutura das abas

**Não consigo registrar o dia**
- Verifique se todas as funções têm saldo zero
- Confirme se há distribuição para todas as obras necessárias
- Verifique limites por função

**Erro de limite excedido**
- Reduza a quantidade de funcionários alocados
- Verifique o total de funcionários por função
- Ajuste distribuição entre atividades e inatividades

### Suporte Técnico
Para problemas técnicos relacionados à implementação:
1. Verifique console do navegador para erros
2. Confirme configurações de API do Google
3. Valide estrutura dos dados no Google Sheets

## Melhorias Futuras
- Relatórios automáticos
- Exportação de dados
- Dashboard analítico
- Notificações de alerta
- Backup automático dos dados