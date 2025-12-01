// Sistema de Apontamento Diário - Lógica Principal
// Integração com Google Sheets e controle de apontamentos

const CONFIG = {
    PIN_UNIVERSAL: '7538',
    GOOGLE_SHEETS_ID: '1tCjG7pA-beaxcxWzQRXlZYlnJZyW07rR78k4T9XznaI',
    GOOGLE_API_KEY: 'AIzaSyBSqsvHHCncbjgqOEDSHJCvxyS1XHQgrug',
    TEMPO_SESSAO_MINUTOS: 480
};

// Estado global do aplicativo
let estadoApp = {
    autenticado: false,
    dataApontamento: new Date().toISOString().split('T')[0],
    // Estrutura V2: { obras: {}, inatividades: { porFuncao: {}, porNome: {} } }
    rascunhoAtual: { obras: {}, inatividades: { porFuncao: {}, porNome: {} } }, 
    funcionarios: [],
    obras: [],
    funcoes: [],
    inatividades: [],
    registrosDiarios: [],
    sobrescreverRegistro: false
};

let modoEdicaoFuncionario = false;

// --- Funções de interface e utilidades ---

function atualizarData() {
    const dataInput = document.getElementById('dataApontamento');
    if (dataInput) {
        estadoApp.dataApontamento = dataInput.value;
        localStorage.setItem('dataApontamento', estadoApp.dataApontamento);
        carregarRascunhoDia();
        atualizarInterface();
    }
}

function carregarRascunhoDia() {
    // Carrega e garante a estrutura V2 via RascunhoManager
    estadoApp.rascunhoAtual = RascunhoManager.carregarRascunho(estadoApp.dataApontamento);
}

function atualizarInterface() {
    atualizarCardsObras();
    atualizarPainelFuncoes();
    atualizarBotaoRegistrar();
}

function atualizarCardsObras() {
    const container = document.getElementById('obrasContainer');
    const semObras = document.getElementById('semObras');
    if (!container) return;

    // Acessa .obras explicitamente devido à nova estrutura
    const obrasNoRascunho = estadoApp.rascunhoAtual.obras || {};
    const idsObrasDoDia = Object.keys(obrasNoRascunho);

    if (idsObrasDoDia.length === 0) {
        container.innerHTML = '';
        if (semObras) semObras.classList.remove('hidden');
        return;
    }
    if (semObras) semObras.classList.add('hidden');

    container.innerHTML = idsObrasDoDia.map(idObra => {
        const obra = estadoApp.obras.find(o => String(o.ID_Obra) === String(idObra));
        if (!obra) return '';
        
        const dadosObra = obrasNoRascunho[idObra]; // Dados da obra no rascunho
        const resumoFuncoes = [];

        // Coletar totais para exibição no card (soma Por Função + Por Nome)
        // 1. Por Função
        if (dadosObra.atividades && dadosObra.atividades.porFuncao) {
            Object.entries(dadosObra.atividades.porFuncao).forEach(([funcao, qtd]) => {
                if (qtd > 0) resumoFuncoes.push({funcao, qtd});
            });
        }
        // 2. Por Nome (Agrupar contagem)
        if (dadosObra.atividades && dadosObra.atividades.porNome) {
            const contagemNomes = {};
            Object.values(dadosObra.atividades.porNome).forEach(f => {
                contagemNomes[f] = (contagemNomes[f] || 0) + 1;
            });
            Object.entries(contagemNomes).forEach(([funcao, qtd]) => {
                // Soma ao existente ou cria novo
                const existente = resumoFuncoes.find(r => r.funcao === funcao);
                if (existente) existente.qtd += qtd;
                else resumoFuncoes.push({funcao, qtd});
            });
        }

        return `
            <div class="obra-card p-6" onclick="editarObra('${idObra}')">
                <div class="flex items-start justify-between mb-4">
                    <div class="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center">
                        <i class="fas fa-building text-xl text-gray-600"></i>
                    </div>
                    <div class="flex items-center">
                        <span class="text-sm text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
                            ${obra.AF}
                        </span>
                        <button onclick="removerObra('${idObra}', event)" class="text-gray-500 hover:text-red-500 ml-3">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
                <h3 class="text-xl font-bold text-gray-800 mb-2">${obra.Nome_Obra}</h3>
                <div class="flex items-center text-gray-600 mb-4">
                    <i class="fas fa-industry mr-2"></i>
                    <span class="text-sm">${obra.Empresa}</span>
                </div>
                ${resumoFuncoes.length > 0 ? `
                    <div class="border-t pt-4">
                        <p class="text-sm text-gray-600 mb-2">Alocações:</p>
                        <div class="flex flex-wrap gap-2">
                            ${resumoFuncoes.map(item => `
                                <span class="bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-xs font-medium">
                                    ${item.qtd} ${item.funcao}
                                </span>
                            `).join('')}
                        </div>
                    </div>
                ` : `
                    <div class="border-t pt-4">
                        <p class="text-sm text-gray-500 text-center">
                            <i class="fas fa-exclamation-triangle mr-1"></i>
                            Sem alocações
                        </p>
                    </div>
                `}
            </div>
        `;
    }).join('');
}

function atualizarPainelFuncoes() {
    const container = document.getElementById('funcoesContainer');
    if (!container) return;

    container.innerHTML = estadoApp.funcoes.map(funcao => {
        // Usa os cálculos atualizados do utils.js
        const totalFuncao = CalculosApontamento.calcularTotalFuncao(estadoApp.funcionarios, funcao.Nome_Funcao);
        const distribuidoAtivo = CalculosApontamento.calcularDistribuido(estadoApp.rascunhoAtual, funcao.Nome_Funcao, 'atividade');
        const distribuidoInativo = CalculosApontamento.calcularDistribuido(estadoApp.rascunhoAtual, funcao.Nome_Funcao, 'inatividade');
        const saldo = totalFuncao - (distribuidoAtivo + distribuidoInativo);

        const badgeClass = saldo === 0 ? 'success-badge' : 'warning-badge';
        const statusText = saldo === 0 ? 'Completo' : `${saldo} pendente`;

        return `
            <div class="funcao-panel p-4">
                <div class="flex items-center justify-between mb-2">
                    <h3 class="text-lg font-bold text-gray-800">${funcao.Nome_Funcao}</h3>
                    <span class="${badgeClass}">${statusText}</span>
                </div>
                <div class="grid grid-cols-3 gap-4 text-center">
                    <div>
                        <div class="text-2xl font-bold text-blue-600">${distribuidoAtivo}</div>
                        <div class="text-sm text-gray-500">Ativos</div>
                    </div>
                    <div>
                        <div class="text-2xl font-bold text-orange-600">${distribuidoInativo}</div>
                        <div class="text-sm text-gray-500">Inativos</div>
                    </div>
                    <div>
                        <div class="text-2xl font-bold text-gray-700">${totalFuncao}</div>
                        <div class="text-sm text-gray-500">Total</div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function atualizarBotaoRegistrar() {
    const botao = document.getElementById('btnRegistrarDia');
    if (!botao) return;
    const completo = CalculosApontamento.podeRegistrarDia(estadoApp.funcionarios, estadoApp.funcoes, estadoApp.rascunhoAtual);
    botao.disabled = !completo;
    if (completo) {
        botao.classList.remove('opacity-50', 'cursor-not-allowed');
        botao.title = 'Clique para registrar o dia';
    } else {
        botao.classList.add('opacity-50', 'cursor-not-allowed');
        botao.title = 'Complete a distribuição de todas as funções para habilitar';
    }
}

function adicionarObra() {
    window.location.href = 'obras.html';
}

function editarObra(idObra) {
    localStorage.setItem('obraSelecionada', idObra);
    window.location.href = 'distribuicao.html';
}

function removerObra(idObra, event) {
    if (event) event.stopPropagation();
    if (!estadoApp.rascunhoAtual.obras[idObra]) return;
    
    // Remove apenas a obra do objeto de obras
    delete estadoApp.rascunhoAtual.obras[idObra];
    
    RascunhoManager.salvarRascunho(estadoApp.dataApontamento, estadoApp.rascunhoAtual);
    atualizarInterface();
}

async function copiarUltimoApontamento() {
    if (!confirm('Deseja buscar e copiar o último apontamento salvo? O rascunho atual será substituído.')) return;

    const btn = document.getElementById('btnCopiarUltimo');
    let btnTextoAnterior;
    if (btn) {
        btnTextoAnterior = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Buscando...';
    }

    try {
        const registrosUltimoDia = await dataManager.googleSheets.getLastApontamentoViaAppsScript();
        if (!registrosUltimoDia || registrosUltimoDia.length === 0) {
            alert('Não foi encontrado nenhum registro anterior.');
            return;
        }

        // Estrutura Nova Limpa
        const novoRascunho = {
            obras: {},
            inatividades: { porFuncao: {}, porNome: {} }
        };

        registrosUltimoDia.forEach(reg => {
            const qtd = Number(reg.Quantidade);
            
            if (reg.Tipo_Registro === 'ATIVIDADE' && reg.ID_Obra) {
                const idObra = String(reg.ID_Obra);
                const obraExiste = estadoApp.obras.some(o => String(o.ID_Obra) === idObra);
                
                if (obraExiste) {
                    if (!novoRascunho.obras[idObra]) {
                        novoRascunho.obras[idObra] = { 
                            atividades: { porFuncao: {}, porNome: {} } // Inicia estrutura nova
                        };
                    }
                    // Copia sempre para "porFuncao" pois histórico não tem nomes individuais salvos dessa forma
                    novoRascunho.obras[idObra].atividades.porFuncao[reg.Funcao] = qtd;
                }
            } else if (reg.Tipo_Registro === 'INATIVIDADE') {
                // Copia para inatividade global "porFuncao"
                if (!novoRascunho.inatividades.porFuncao[reg.Funcao]) {
                    novoRascunho.inatividades.porFuncao[reg.Funcao] = {};
                }
                const atual = novoRascunho.inatividades.porFuncao[reg.Funcao][reg.Motivo_Inatividade] || 0;
                novoRascunho.inatividades.porFuncao[reg.Funcao][reg.Motivo_Inatividade] = atual + qtd;
            }
        });

        estadoApp.rascunhoAtual = novoRascunho;
        RascunhoManager.salvarRascunho(estadoApp.dataApontamento, novoRascunho);
        atualizarInterface();
        alert('Apontamento copiado e adaptado para a nova estrutura!');

    } catch (error) {
        console.error('Erro ao copiar:', error);
        alert('Erro ao buscar dados: ' + error.message);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = btnTextoAnterior;
        }
    }
}

async function registrarDia() {
    if (!CalculosApontamento.podeRegistrarDia(estadoApp.funcionarios, estadoApp.funcoes, estadoApp.rascunhoAtual)) {
        alert('Ainda existem pendências na distribuição. Verifique os saldos.');
        return;
    }
    const btnRegistrar = document.getElementById('btnRegistrarDia');
    let textoAnterior;
    if (btnRegistrar) {
        textoAnterior = btnRegistrar.innerHTML;
        btnRegistrar.disabled = true;
        btnRegistrar.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Verificando...';
    }
    
    try {
        const registrosExistentes = await dataManager.googleSheets.getRegistrosDiarios(estadoApp.dataApontamento);
        if (registrosExistentes && registrosExistentes.length > 0) {
            if (!confirm('Já existe um registro para esta data. Deseja sobrescrever?')) {
                if (btnRegistrar) {
                    btnRegistrar.disabled = false;
                    if (textoAnterior) btnRegistrar.innerHTML = textoAnterior;
                }
                return;
            }
            estadoApp.sobrescreverRegistro = true;
        } else {
            estadoApp.sobrescreverRegistro = false;
        }
        mostrarModalConfirmacao();
    } catch (error) {
        console.error('Erro ao verificar:', error);
        // Em caso de erro de rede, assume que pode tentar gravar
        mostrarModalConfirmacao();
    }
}

function mostrarModalConfirmacao() {
    const modal = document.getElementById('modalConfirmacao');
    const dataInfo = Utils.formatarDataCompleta(estadoApp.dataApontamento);
    document.getElementById('confirmData').textContent = dataInfo.dataFormatada;
    document.getElementById('confirmDiaSemana').textContent = dataInfo.diaSemana;
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
}

function fecharModal() {
    const modal = document.getElementById('modalConfirmacao');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
    const btnRegistrar = document.getElementById('btnRegistrarDia');
    if (btnRegistrar) {
        btnRegistrar.disabled = false;
        btnRegistrar.innerHTML = '<i class="fas fa-check mr-2"></i>Registrar Dia';
    }
}

async function confirmarRegistro() {
    const confirmBtn = document.getElementById('btnConfirmar');
    const cancelBtn = document.getElementById('btnCancelar');
    let textoConfirmAnterior;

    if (confirmBtn) {
        textoConfirmAnterior = confirmBtn.innerHTML;
        confirmBtn.disabled = true;
        confirmBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Registrando...';
    }
    if (cancelBtn) cancelBtn.disabled = true;

    const isFeriado = document.getElementById('checkFeriado').checked;

    // Gera registros anonimizados usando a nova lógica
    const registrosParaGravar = CalculosApontamento.gerarRegistrosParaGravacao(
        estadoApp.rascunhoAtual,
        estadoApp.dataApontamento,
        isFeriado,
        estadoApp.obras,
        estadoApp.funcionarios
    );

    try {
        if (estadoApp.sobrescreverRegistro) {
            await dataManager.googleSheets.removeRegistrosDia(estadoApp.dataApontamento);
            await new Promise(r => setTimeout(r, 1000));
        }

        await dataManager.gravarRegistros(registrosParaGravar);
        
        // Limpa estado
        estadoApp.rascunhoAtual = { obras: {}, inatividades: { porFuncao: {}, porNome: {} } };
        RascunhoManager.removerRascunho(estadoApp.dataApontamento); 
        
        atualizarInterface();
        fecharModal();
        alert(`Apontamento registrado com sucesso!`);
        estadoApp.sobrescreverRegistro = false;

    } catch (error) {
        console.error('Erro no registro:', error);
        alert('Erro ao processar o registro.');
    } finally {
        if (confirmBtn) {
            confirmBtn.disabled = false;
            confirmBtn.innerHTML = textoConfirmAnterior || '<i class="fas fa-check mr-2"></i>Confirmar';
        }
        if (cancelBtn) cancelBtn.disabled = false;
    }
}

function logout() {
    if (confirm('Sair do sistema?')) {
        localStorage.removeItem('appSession');
        localStorage.removeItem('loginTime');
        window.location.href = 'index.html';
    }
}

function verificarSessao() {
    const status = Utils.verificarSessao();
    if (!status.valida) {
        window.location.href = 'index.html';
    }
}

async function inicializarApp() {
    verificarSessao();
    estadoApp.autenticado = true;
    
    // Garante que SEMPRE haja uma data no localStorage
    let dataStorage = localStorage.getItem('dataApontamento');
    if (!dataStorage) {
        // Usa a data padrão (hoje) que já está em estadoApp
        dataStorage = estadoApp.dataApontamento;
        localStorage.setItem('dataApontamento', dataStorage);
    }
    estadoApp.dataApontamento = dataStorage;
    
    const dataInput = document.getElementById('dataApontamento');
    if (dataInput && !dataInput.value) {
        dataInput.value = estadoApp.dataApontamento;
    }

    const conectado = await dataManager.initialize(CONFIG.GOOGLE_SHEETS_ID, CONFIG.GOOGLE_API_KEY);
    if (conectado) {
        estadoApp.funcionarios = dataManager.getFuncionarios();
        estadoApp.obras        = dataManager.getObras();
        estadoApp.funcoes      = dataManager.getFuncoes();
        estadoApp.inatividades = dataManager.getInatividades();
    }
    
    carregarRascunhoDia();
    atualizarInterface();
    setInterval(verificarSessao, 60000);
}

// Funções de Gerenciamento de Funcionários (mantendo lógica de negócio)
function abrirModalFuncionarios() {
    // Modo padrão: cadastro (não edição)
    modoEdicaoFuncionario = false;

    // Reseta o formulário
    const form = document.getElementById('formFuncionario');
    if (form) {
        form.reset();
    }

    // Garante que o ID fique oculto e vazio (usado só na edição)
    const idInput = document.getElementById('idFuncionario');
    if (idInput) {
        idInput.type = "hidden";
        idInput.value = "";
    }

    // Botão volta para estado "Adicionar"
    const btnSalvar = document.getElementById('btnSalvarFuncionario');
    if (btnSalvar) {
        btnSalvar.innerHTML = '<i class="fas fa-plus mr-2"></i>Adicionar';
        btnSalvar.classList.remove('btn-warning');
        btnSalvar.classList.add('btn-primary');
    }

    // Recarrega opções de função
    const selectFuncao = document.getElementById('funcaoFuncionario');
    if (selectFuncao) {
        selectFuncao.innerHTML =
            `<option value="">Selecione</option>` +
            estadoApp.funcoes
                .map(f => `<option value="${f.Nome_Funcao}">${f.Nome_Funcao}</option>`)
                .join('');
    }

    // Atualiza a lista de funcionários (cards clicáveis com botões grandes)
    atualizarListaFuncionarios();

    // Exibe o modal
    const modalFunc = document.getElementById('modalFuncionarios');
    if (modalFunc) {
        modalFunc.classList.remove('hidden');
        modalFunc.classList.add('flex');
    }
}

function fecharModalFuncionarios() {
    const modalFunc = document.getElementById('modalFuncionarios');
    if (modalFunc) {
        modalFunc.classList.add('hidden');
        modalFunc.classList.remove('flex');
    }
    document.getElementById('formFuncionario').reset();
}

function atualizarListaFuncionarios() {
    const listaUl = document.getElementById('listaFuncionarios');
    if (!listaUl) return;

    const funcionarios = [...estadoApp.funcionarios];

    if (funcionarios.length === 0) {
        listaUl.innerHTML = '<li class="text-gray-600 text-sm">Nenhum funcionário cadastrado.</li>';
        return;
    }

    // Ordena por nome para facilitar a busca visual (não altera a lógica de negócio)
    funcionarios.sort((a, b) => a.Nome.localeCompare(b.Nome));

    listaUl.innerHTML = funcionarios.map(func => `
        <li class="flex items-center justify-between px-3 py-2 rounded-lg border bg-gray-50">
            <div class="flex-1 mr-2">
                <p class="text-sm font-semibold text-gray-800 leading-tight">${func.Nome}</p>
                <p class="text-xs text-gray-500 mt-0.5">${func.Funcao}</p>
            </div>
            <div class="flex items-center gap-2">
                <button
                    type="button"
                    onclick="editarFuncionario('${func.ID_Funcionario}')"
                    class="flex items-center justify-center w-10 h-10 rounded-full bg-blue-50 text-blue-600 active:scale-95"
                    aria-label="Editar ${func.Nome}"
                >
                    <i class="fas fa-edit"></i>
                </button>
                <button
                    type="button"
                    onclick="confirmarRemocaoFuncionario('${func.ID_Funcionario}')"
                    class="flex items-center justify-center w-10 h-10 rounded-full bg-red-50 text-red-600 active:scale-95"
                    aria-label="Remover ${func.Nome}"
                >
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </li>
    `).join('');
}

function editarFuncionario(id) {
    const func = estadoApp.funcionarios.find(f => String(f.ID_Funcionario) === String(id));
    if (!func) return;

    modoEdicaoFuncionario = true;
    const idInput = document.getElementById('idFuncionario');
    if (idInput) {
        idInput.value = func.ID_Funcionario;
        idInput.readOnly = true; 
    }
    document.getElementById('nomeFuncionario').value = func.Nome;
    const selectFuncao = document.getElementById('funcaoFuncionario');
    if (selectFuncao.options.length <= 1) {
         selectFuncao.innerHTML = `<option value="">Selecione</option>` + estadoApp.funcoes.map(f =>
            `<option value="${f.Nome_Funcao}">${f.Nome_Funcao}</option>`
        ).join('');
    }
    selectFuncao.value = func.Funcao;
    const btnSalvar = document.getElementById('btnSalvarFuncionario');
    if (btnSalvar) btnSalvar.innerHTML = '<i class="fas fa-save mr-2"></i>Salvar Alterações';
    const modalFunc = document.getElementById('modalFuncionarios');
    if (modalFunc) {
        modalFunc.classList.remove('hidden');
        modalFunc.classList.add('flex');
    }
}

function confirmarRemocaoFuncionario(id) {
    if (confirm('Deseja remover este funcionário?')) removerFuncionario(id);
}

function gerarNovoIdFuncionario() {
    let maxId = 0;
    estadoApp.funcionarios.forEach(f => {
        const num = parseInt(f.ID_Funcionario);
        if (!isNaN(num) && num > maxId) maxId = num;
    });
    return (maxId + 1).toString();
}

async function removerFuncionario(idFuncionario) {
    try {
        await dataManager.googleSheets.removerFuncionario(idFuncionario);
        estadoApp.funcionarios = estadoApp.funcionarios.filter(f => f.ID_Funcionario !== idFuncionario);
        atualizarPainelFuncoes();
        atualizarListaFuncionarios();
        alert('Funcionário removido com sucesso.');
    } catch (error) {
        console.error('Erro:', error);
        alert('Não foi possível remover o funcionário.');
    }
}

// Handlers do DOM
document.addEventListener('DOMContentLoaded', inicializarApp);

const formFunc = document.getElementById('formFuncionario');
if (formFunc) {
    const newFormFunc = formFunc.cloneNode(true);
    formFunc.parentNode.replaceChild(newFormFunc, formFunc);
    newFormFunc.addEventListener('submit', async function(e) {
        e.preventDefault();
        const idVal = document.getElementById('idFuncionario').value;
        const nomeVal = document.getElementById('nomeFuncionario').value.trim();
        const funcaoVal = document.getElementById('funcaoFuncionario').value;
        const submitBtn = document.getElementById('btnSalvarFuncionario');
        if (!nomeVal || !funcaoVal) return;

        let btnHTML = '';
        if (submitBtn) {
            btnHTML = submitBtn.innerHTML;
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processando...';
        }

        try {
            if (modoEdicaoFuncionario) {
                const dadosUpdate = { ID_Funcionario: idVal, Nome: nomeVal, Funcao: funcaoVal };
                await dataManager.googleSheets.atualizarFuncionarioViaAppsScript(dadosUpdate);
                const idx = estadoApp.funcionarios.findIndex(f => String(f.ID_Funcionario) === String(idVal));
                if (idx !== -1) estadoApp.funcionarios[idx] = dadosUpdate;
                alert('Funcionário atualizado!');
                abrirModalFuncionarios(); 
            } else {
                const novoId = gerarNovoIdFuncionario(); 
                const novoFunc = { ID_Funcionario: novoId, Nome: nomeVal, Funcao: funcaoVal };
                await dataManager.googleSheets.appendFuncionarioViaAppsScript(novoFunc);
                estadoApp.funcionarios.push(novoFunc);
                alert('Funcionário adicionado!');
                abrirModalFuncionarios();
            }
            atualizarPainelFuncoes();
            atualizarListaFuncionarios();
        } catch (error) {
            console.error(error);
            alert('Erro: ' + error.message);
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = btnHTML;
            }
        }
    });
}

// Exportação global
window.apontamentoApp = {
    atualizarData,
    adicionarObra,
    editarObra,
    copiarUltimoApontamento,
    registrarDia,
    logout,
    fecharModal,
    confirmarRegistro,
    abrirModalFuncionarios,
    fecharModalFuncionarios
};