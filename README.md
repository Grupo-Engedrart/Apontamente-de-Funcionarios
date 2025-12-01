# 🚀 Apontamento Diário de Mão de Obra (Versão 2.0)

Este projeto é uma Aplicação Web (AppWeb) desenvolvida para otimizar o registro e a distribuição da mão de obra diária, garantindo precisão nos saldos e na gravação final dos dados no Google Sheets.

A **Versão 2.0** é uma grande atualização com foco em **Alocação por Nome** e **Gestão Separada de Inatividades**.

---

## 🛠️ 1. Funcionalidades e Escopo do Projeto

| Funcionalidade | Descrição | Status |
| :--- | :--- | :--- |
| **Alocação Flexível (Nome / Função)** | Permite alocar funcionários em obras tanto por **Nome Individual** quanto por **Quantidade Agregada (Função)**. | ✅ |
| **Gestão Global de Saldo** | Calcula em tempo real o saldo disponível por função, descontando alocações ativas e inativas em todas as obras. | ✅ |
| **Registro de Inatividade Separado**| Nova tela (`inatividades.html`) para registrar ausências (chuva, atestado, etc.) de forma **global**, sem vínculo a uma obra específica. | ✅ |
| **Gravação Agregada (V2)** | O sistema consolida todos os registros por **(Função, Obra, Tipo, Motivo)**, garantindo que o registro final seja apenas por **Quantidade** (eliminando a necessidade de registrar o ID individual). | ✅ |

---

## 📁 2. Arquivos Chave e Lógica

| Arquivo | Função Principal | Importância |
| :--- | :--- | :--- |
| **`google-sheets.js`** | **PONTE DE DADOS:** Gerencia a comunicação (`fetch`) para leitura e gravação na planilha Google Sheets (CRUD). | **CRÍTICA** |
| **`main.js` / `main.html`** | Orquestrador principal e Painel de Saldos Globais. | Alta |
| **`obras.html`** | Seleção de Obras. | Média |
| **`distribuicao.html`** | Alocação de **ATIVIDADES** produtivas em obras (Contém *Toggle* Nome/Função). | Alta |
| **`inatividades.html`** | Gestão de **INATIVIDADES** globais (Contém *Toggle* Nome/Função). | Alta |
| **`utils.js`** | **Núcleo Lógico:** Define `RascunhoManager`, `CalculosApontamento` e a função de agregação (`gerarRegistrosParaGravacao`). | CRÍTICA |

---

## ⚙️ 3. Configuração Necessária

1.  **Credenciais:** As credenciais da planilha (`GOOGLE_SHEETS_ID` e `GOOGLE_API_KEY`) devem ser configuradas na constante `CONFIG` nos seguintes arquivos:
    * **`main.js`**
    * **`obras.html`**
    * **`distribuicao.html`**
    * **`inatividades.html`**

2.  **Execução:** O projeto é uma AppWeb e deve ser executado através de um servidor web (como Live Server, XAMPP, ou hospedagem dedicada) para evitar problemas de **CORS** (Cross-Origin Resource Sharing) ao fazer requisições para o Google Sheets.

---

### Exemplo: Estrutura do Rascunho (Local Storage)

O `utils.js` manipula o rascunho de dados no `localStorage` usando a seguinte estrutura:

```javascript
{
  // Dados de Inatividade Global
  "inatividades": {
    "porFuncao": { "Servente": { "Atestado": 3 } },
    "porNome": { "ID_101": { "motivo": "Férias", "funcao": "Líder" } }
  },

  // Dados de Atividade por Obra
  "ID_Obra_123": {
    "atividades": {
      "porFuncao": { "Pedreiro": 5 },
      "porNome": { "ID_202": "Eletricista" } 
    }
  }
}