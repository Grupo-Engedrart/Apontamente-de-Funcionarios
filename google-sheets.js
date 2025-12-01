// Integração com Google Sheets API e gerenciamento de dados
class GoogleSheetsIntegration {
    constructor(sheetId, apiKey) {
        this.sheetId = sheetId;
        this.apiKey = apiKey;
        this.baseUrl = 'https://sheets.googleapis.com/v4/spreadsheets';
        this.ranges = {
            funcionarios: 'Funcionarios!A1:C1000',
            obras: 'Obras!A1:D1000',
            funcoes: 'Funcoes!A1:B1000',
            inatividades: 'Inatividades!A1:B1000',
            registrosDiarios: 'Registros_Diarios!A1:J1000'
        };
        // IDs internos das sheets (atribuídos na inicialização)
        this.sheetIdFuncionarios = null;
        this.sheetIdRegistros = null;
    }

    // Inicialização e teste de conexão
    async initialize() {
        try {
            const docInfo = await this.testConnection();
            console.log('Conexão com Google Sheets estabelecida');
            if (docInfo && docInfo.sheets) {
                const funcSheet = docInfo.sheets.find(s => s.properties.title === 'Funcionarios');
                const regSheet = docInfo.sheets.find(s => s.properties.title === 'Registros_Diarios');
                this.sheetIdFuncionarios = funcSheet ? funcSheet.properties.sheetId : null;
                this.sheetIdRegistros = regSheet ? regSheet.properties.sheetId : null;
            }
            return true;
        } catch (error) {
            console.error('Erro ao conectar com Google Sheets:', error);
            return false;
        }
    }

    async testConnection() {
        const url = `${this.baseUrl}/${this.sheetId}?key=${this.apiKey}`;
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Erro na conexão: ${response.status}`);
        }
        return await response.json();
    }

    // Funções de leitura de dados (buscam dados das abas do Google Sheets)
    async getFuncionarios() {
        const data = await this.readRange(this.ranges.funcionarios);
        return this.parseFuncionarios(data);
    }

    // Adicione este método dentro da classe GoogleSheetsIntegration em google-sheets.js
    
    async getLastApontamentoViaAppsScript() {
        try {
            const response = await fetch("https://script.google.com/macros/s/AKfycbweijzh3PxVMZKQbU6mtxAQAm--BtXanxRiZk7hb_9P7KDKh8br4_ybk3duXljEbfBQ9Q/exec", {
                method: 'POST',
                body: JSON.stringify({ action: 'getLastApontamento' })
            });
            const data = await response.json();
            
            if (!response.ok || !data.success) {
                throw new Error("Erro no Apps Script: " + (data.error || response.status));
            }
            
            // Processa os dados brutos retornados (Array de Arrays) para objetos
            // Usa a mesma lógica de parseRegistrosDiarios, mas assumindo que o Script retornou os valores raw
            const rawRows = data.data; // Array de arrays
            if (!rawRows || rawRows.length === 0) return [];
            
            // Mapeia manualmente conforme a ordem das colunas em Registros_Diarios
            // 0:Data, 1:Dia, 2:Feriado, 3:Hora, 4:ID_Obra, 5:Nome, 6:Funcao, 7:Tipo, 8:Motivo, 9:Qtd
            return rawRows.map(row => ({
                Data: row[0] || '',
                Dia_Semana: row[1] || '',
                Feriado: row[2] || '',
                Hora_Registro: row[3] || '',
                ID_Obra: row[4] || '',
                Nome_Obra: row[5] || '',
                Funcao: row[6] || '',
                Tipo_Registro: row[7] || '',
                Motivo_Inatividade: row[8] || '',
                Quantidade: parseInt(row[9]) || 0
            }));

        } catch (error) {
            console.error("Erro ao buscar último apontamento:", error);
            throw error;
        }
    }

    async getObras() {
        const data = await this.readRange(this.ranges.obras);
        return this.parseObras(data);
    }

    async getFuncoes() {
        const data = await this.readRange(this.ranges.funcoes);
        return this.parseFuncoes(data);
    }

    async getInatividades() {
        const data = await this.readRange(this.ranges.inatividades);
        return this.parseInatividades(data);
    }

    async getRegistrosDiarios(filtroData = null) {
        try {
            const data = await this.readRange(this.ranges.registrosDiarios);
            let registros = this.parseRegistrosDiarios(data);
            if (filtroData) {
                registros = registros.filter(r => {
                    if (r.Data === filtroData) return true;
                    if (typeof r.Data === 'string') {
                        // Comparação cruzada de formatos (ISO vs DD/MM/YYYY)
                        if (r.Data.includes('/') && filtroData.includes('-')) {
                            const [ano, mes, dia] = filtroData.split('-');
                            const ddmm = `${dia}/${mes}/${ano}`;
                            return r.Data === ddmm;
                        }
                        if (r.Data.includes('-') && filtroData.includes('/')) {
                            const [dia, mes, ano] = filtroData.split('/');
                            const iso = `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
                            return r.Data === iso;
                        }
                    }
                    if (typeof r.Data === 'number') {
                        // Serial numérico de data
                        const date = new Date(Math.round((r.Data - 25569) * 86400000));
                        const iso = date.toISOString().split('T')[0];
                        if (iso === filtroData) return true;
                        if (filtroData.includes('/')) {
                            const [d, m, y] = filtroData.split('/');
                            const isoFiltro = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
                            return iso === isoFiltro;
                        }
                    }
                    return false;
                });
            }
            return registros;
        } catch (error) {
            console.error('Erro ao buscar registros:', error);
            return [];
        }
    }

    // Função genérica para ler dados de um intervalo usando Google Sheets API
    async readRange(range) {
        const url = `${this.baseUrl}/${this.sheetId}/values/${range}?key=${this.apiKey}`;
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Erro ao ler dados: ${response.status}`);
        }
        const data = await response.json();
        return data.values || [];
    }

    // Funções de escrita de dados (envio para Google Sheets)
    async appendRegistros(registros) {
        try {
            const values = registros.map(registro => [
                registro.Data,
                registro.Dia_Semana,
                registro.Feriado,
                registro.Hora_Registro,
                registro.ID_Obra,
                registro.Nome_Obra,
                registro.Funcao,
                registro.Tipo_Registro,
                registro.Motivo_Inatividade,
                registro.Quantidade
            ]);
            const range = this.ranges.registrosDiarios;
            const url = `${this.baseUrl}/${this.sheetId}/values/${range}:append?valueInputOption=RAW&key=${this.apiKey}`;
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ values: values })
            });
            if (!response.ok) {
                throw new Error(`Erro ao gravar registros: ${response.status}`);
            }
            return await response.json();
        } catch (error) {
            console.error('Erro ao gravar registros:', error);
            console.log("Falhou na API → enviando via WebApp...");
            return await this.appendRegistrosViaAppsScript(registros);
        }
    }

    // Envia registros para o Apps Script (método alternativo, mais estável)
    async appendRegistrosViaAppsScript(registros) {
        try {
            const response = await fetch("https://script.google.com/macros/s/AKfycbweijzh3PxVMZKQbU6mtxAQAm--BtXanxRiZk7hb_9P7KDKh8br4_ybk3duXljEbfBQ9Q/exec", {
                method: 'POST',
                body: JSON.stringify(registros)
            });
            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error("Erro no Apps Script: " + data.error);
            }
            return true;
        } catch (error) {
            console.error("Erro ao enviar via Apps Script:", error);
            throw error;
        }
    }

    // ==== Operações de gerenciamento de funcionários (aba "Funcionarios") ====
    async appendFuncionario(funcionario) {
        try {
            const values = [[funcionario.ID_Funcionario, funcionario.Nome, funcionario.Funcao]];
            const range = this.ranges.funcionarios;
            const url = `${this.baseUrl}/${this.sheetId}/values/${range}:append?valueInputOption=RAW&key=${this.apiKey}`;
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ values: values })
            });
            if (!response.ok) {
                throw new Error(`Erro ao adicionar funcionário: ${response.status}`);
            }
            return await response.json();
        } catch (error) {
            console.error('Erro ao adicionar funcionário:', error);
            console.log("Falha na API → enviando via WebApp...");
            return await this.appendFuncionarioViaAppsScript(funcionario);
        }
    }

    async appendFuncionarioViaAppsScript(funcionario) {
        try {
            const response = await fetch("https://script.google.com/macros/s/AKfycbweijzh3PxVMZKQbU6mtxAQAm--BtXanxRiZk7hb_9P7KDKh8br4_ybk3duXljEbfBQ9Q/exec", {
                method: 'POST',
                body: JSON.stringify({ action: 'appendFuncionario', funcionario: funcionario })
            });
            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error("Erro no Apps Script: " + (data.error || response.status));
            }
            return true;
        } catch (error) {
            console.error("Erro ao enviar via Apps Script:", error);
            throw error;
        }
    }

    async atualizarFuncionario(funcionario) {
        try {
            // Localiza a linha do funcionário pelo ID
            const data = await this.readRange(this.ranges.funcionarios);
            let rowIndex = -1;
            for (let i = 1; i < data.length; i++) {
                if (data[i][0] === funcionario.ID_Funcionario) {
                    rowIndex = i + 1;
                    break;
                }
            }
            if (rowIndex === -1) {
                throw new Error('Funcionário não encontrado para atualizar');
            }
            const range = `Funcionarios!A${rowIndex}:C${rowIndex}`;
            const url = `${this.baseUrl}/${this.sheetId}/values/${encodeURIComponent(range)}?valueInputOption=RAW&key=${this.apiKey}`;
            const response = await fetch(url, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ values: [[funcionario.ID_Funcionario, funcionario.Nome, funcionario.Funcao]] })
            });
            if (!response.ok) {
                throw new Error(`Erro ao atualizar funcionário: ${response.status}`);
            }
            return await response.json();
        } catch (error) {
            console.error('Erro ao atualizar funcionário:', error);
            console.log("Falha na API → enviando via WebApp...");
            return await this.atualizarFuncionarioViaAppsScript(funcionario);
        }
    }

    async atualizarFuncionarioViaAppsScript(funcionario) {
        try {
            const response = await fetch("https://script.google.com/macros/s/AKfycbweijzh3PxVMZKQbU6mtxAQAm--BtXanxRiZk7hb_9P7KDKh8br4_ybk3duXljEbfBQ9Q/exec", {
                method: 'POST',
                body: JSON.stringify({ action: 'updateFuncionario', funcionario: funcionario })
            });
            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error("Erro no Apps Script: " + (data.error || response.status));
            }
            return true;
        } catch (error) {
            console.error("Erro ao enviar via Apps Script:", error);
            throw error;
        }
    }

    async removerFuncionario(idFuncionario) {
        try {
            const data = await this.readRange(this.ranges.funcionarios);
            let rowIndex = -1;
            for (let i = 1; i < data.length; i++) {
                if (data[i][0] === idFuncionario) {
                    rowIndex = i + 1;
                    break;
                }
            }
            if (rowIndex === -1) {
                throw new Error('Funcionário não encontrado para remover');
            }
            if (!this.sheetIdFuncionarios) {
                // Se ID da sheet não disponível, obtém via conexão
                const docInfo = await this.testConnection();
                const sheetObj = docInfo.sheets.find(s => s.properties.title === 'Funcionarios');
                this.sheetIdFuncionarios = sheetObj ? sheetObj.properties.sheetId : null;
                if (!this.sheetIdFuncionarios) throw new Error('Sheet ID da aba Funcionarios não encontrada');
            }
            const batchUrl = `${this.baseUrl}/${this.sheetId}:batchUpdate?key=${this.apiKey}`;
            const requests = [{
                deleteDimension: {
                    range: {
                        sheetId: this.sheetIdFuncionarios,
                        dimension: "ROWS",
                        startIndex: rowIndex - 1,
                        endIndex: rowIndex
                    }
                }
            }];
            const response = await fetch(batchUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ requests: requests })
            });
            if (!response.ok) {
                throw new Error(`Erro ao remover funcionário: ${response.status}`);
            }
            return true;
        } catch (error) {
            console.error('Erro ao remover funcionário:', error);
            console.log("Falha na API → enviando via WebApp...");
            return await this.removerFuncionarioViaAppsScript(idFuncionario);
        }
    }

    async removerFuncionarioViaAppsScript(idFuncionario) {
        try {
            const response = await fetch("https://script.google.com/macros/s/AKfycbweijzh3PxVMZKQbU6mtxAQAm--BtXanxRiZk7hb_9P7KDKh8br4_ybk3duXljEbfBQ9Q/exec", {
                method: 'POST',
                body: JSON.stringify({ action: 'removeFuncionario', id: idFuncionario })
            });
            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error("Erro no Apps Script: " + (data.error || response.status));
            }
            return true;
        } catch (error) {
            console.error("Erro ao enviar via Apps Script:", error);
            throw error;
        }
    }

    // ==== Remoção de registros diários duplicados (sobrescrita) ====
    async removeRegistrosDia(data) {
        console.log(`[FORÇANDO GAS] Solicitando remoção de registros para a data: ${data}`);
        try {
            // Força o uso do método Apps Script, ignorando a lógica complexa da API REST (que falha CORS)
            return await this.removeRegistrosDiaViaAppsScript(data);
        } catch (error) {
            console.error('Erro ao chamar removeRegistrosDiaViaAppsScript:', error);
            throw error;
        }
    }

    async removeRegistrosDiaViaAppsScript(data) {
        try {
            const response = await fetch("https://script.google.com/macros/s/AKfycbweijzh3PxVMZKQbU6mtxAQAm--BtXanxRiZk7hb_9P7KDKh8br4_ybk3duXljEbfBQ9Q/exec", {
                method: 'POST',
                body: JSON.stringify({ action: 'removeRegistros', data: data })
            });
            const resData = await response.json();
            if (!response.ok || !resData.success) {
                throw new Error("Erro no Apps Script: " + (resData.error || response.status));
            }
            return true;
        } catch (error) {
            console.error("Erro ao enviar via Apps Script:", error);
            throw error;
        }
    }

    // Funções de parsing dos dados retornados pela API
    parseFuncionarios(data) {
        if (!data || data.length < 2) return [];
        // Espera cabeçalhos em data[0]: ID_Funcionario, Nome, Funcao
        const rows = data.slice(1);
        return rows.map(row => ({
            ID_Funcionario: row[0] || '',
            Nome: row[1] || '',
            Funcao: row[2] || ''
        }));
    }

    parseObras(data) {
        if (!data || data.length < 2) return [];
        const rows = data.slice(1);
        return rows.map(row => ({
            ID_Obra: row[0] || '',
            Nome_Obra: row[1] || '',
            Empresa: row[2] || '',
            AF: row[3] || ''
        }));
    }

    parseFuncoes(data) {
        if (!data || data.length < 2) return [];
        const rows = data.slice(1);
        return rows.map(row => ({
            ID_Funcao: row[0] || '',
            Nome_Funcao: row[1] || ''
        }));
    }

    parseInatividades(data) {
        if (!data || data.length < 2) return [];
        const rows = data.slice(1);
        return rows.map(row => ({
            ID_Inatividade: row[0] || '',
            Motivo: row[1] || ''
        }));
    }

    parseRegistrosDiarios(data) {
        if (!data || data.length < 2) return [];
        const rows = data.slice(1);
        return rows.map(row => ({
            Data: row[0] || '',
            Dia_Semana: row[1] || '',
            Feriado: row[2] || '',
            Hora_Registro: row[3] || '',
            ID_Obra: row[4] || '',
            Nome_Obra: row[5] || '',
            Funcao: row[6] || '',
            Tipo_Registro: row[7] || '',
            Motivo_Inatividade: row[8] || '',
            Quantidade: parseInt(row[9]) || 0
        }));
    }
    
}

// Gerenciador de dados principal do aplicativo
class DataManager {
    constructor() {
        this.googleSheets = null;
        this.dados = {
            funcionarios: [],
            obras: [],
            funcoes: [],
            inatividades: [],
            registrosDiarios: []
        };
    }

    async initialize(sheetId, apiKey) {
        this.googleSheets = new GoogleSheetsIntegration(sheetId, apiKey);
        const conectado = await this.googleSheets.initialize();
        if (conectado) {
            await this.carregarDados();
            return true;
        } else {
            console.error('Não foi possível carregar dados do Google Sheets.');
            return false;
        }
    }

    async carregarDados() {
        try {
            this.dados.funcionarios = await this.googleSheets.getFuncionarios();
            this.dados.obras = await this.googleSheets.getObras();
            this.dados.funcoes = await this.googleSheets.getFuncoes();
            this.dados.inatividades = await this.googleSheets.getInatividades();
            console.log('Dados carregados do Google Sheets:', this.dados);
        } catch (error) {
            console.error('Erro ao carregar dados:', error);
        }
    }

    // Acessores para dados carregados
    getFuncionarios() {
        return this.dados.funcionarios;
    }
    getObras() {
        return this.dados.obras;
    }
    getFuncoes() {
        return this.dados.funcoes;
    }
    getInatividades() {
        return this.dados.inatividades;
    }

    // Cálculos agregados e verificações (utilizando dados carregados e rascunhos locais)
    calcularTotalFuncao(nomeFuncao, data = estadoApp.rascunhoAtual) {
        // ... (demais métodos de cálculo não exibidos para brevidade)
    }

    // Gravação de registros diários (utiliza Apps Script por padrão)
    async gravarRegistros(registros) {
        try {
            if (this.googleSheets) {
                // Envia via Apps Script por estabilidade
                return await this.googleSheets.appendRegistrosViaAppsScript(registros);
            } else {
                // Fallback: grava em localStorage caso offline
                const registrosExistentes = JSON.parse(localStorage.getItem('registros_diarios') || '[]');
                registrosExistentes.push(...registros);
                localStorage.setItem('registros_diarios', JSON.stringify(registrosExistentes));
                return { success: true, message: 'Registros salvos localmente' };
            }
        } catch (error) {
            console.error('Erro ao gravar registros:', error);
            throw error;
        }
    }
}

// Instância global de DataManager
const dataManager = new DataManager();

// Exportar classes e instâncias para escopo global
window.GoogleSheetsIntegration = GoogleSheetsIntegration;
window.DataManager = DataManager;
window.dataManager = dataManager;
