// Utilitários e funções auxiliares
class Utils {
    // Formatação de datas
    static formatarData(data) {
        if (!data) return '';
        const [ano, mes, dia] = data.split('-');
        return `${dia}/${mes}/${ano}`;
    }

    static formatarDataCompleta(data) {
        const diasSemana = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
        let dataObj;
        if (typeof data === 'string' && data.includes('-')) {
            const [ano, mes, dia] = data.split('-').map(Number);
            dataObj = new Date(ano, mes - 1, dia);
        } else if (data instanceof Date) {
            dataObj = data;
        } else {
            const [ano, mes, dia] = data.split('-').map(Number);
            dataObj = new Date(ano, mes - 1, dia);
        }
        const diaSemana = diasSemana[dataObj.getDay()];
        return {
            dataFormatada: this.formatarData(
                `${dataObj.getFullYear()}-${String(dataObj.getMonth() + 1).padStart(2, '0')}-${String(dataObj.getDate()).padStart(2, '0')}`
            ),
            diaSemana,
            dataObj
        };
    }

    static obterHoraAtual() {
        const agora = new Date();
        return agora.toTimeString().split(' ')[0];
    }

    static obterDataAtual() {
        return new Date().toISOString().split('T')[0];
    }

    // Validações básicas
    static validarData(data) {
        const regex = /^\d{4}-\d{2}-\d{2}$/;
        if (!regex.test(data)) return false;
        const dataObj = new Date(data);
        return dataObj instanceof Date && !isNaN(dataObj);
    }

    static validarPIN(pin) {
        return /^\d{4}$/.test(pin);
    }

    static validarQuantidade(quantidade) {
        const num = parseInt(quantidade);
        return Number.isInteger(num) && num >= 0;
    }

    // Manipulação de strings
    static capitalizarPrimeiraLetra(string) {
        return string.charAt(0).toUpperCase() + string.slice(1).toLowerCase();
    }

    static normalizarString(string) {
        return string.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    }

    // Armazenamento local seguro
    static salvarDados(chave, dados) {
        try {
            localStorage.setItem(chave, JSON.stringify(dados));
            return true;
        } catch (error) {
            console.error('Erro ao salvar dados:', error);
            return false;
        }
    }

    static carregarDados(chave, padrao = null) {
        try {
            const dados = localStorage.getItem(chave);
            return dados ? JSON.parse(dados) : padrao;
        } catch (error) {
            console.error('Erro ao carregar dados:', error);
            return padrao;
        }
    }

    static removerDados(chave) {
        try {
            localStorage.removeItem(chave);
            return true;
        } catch (error) {
            console.error('Erro ao remover dados:', error);
            return false;
        }
    }

    // Gerenciamento de sessão
    static iniciarSessao(dadosUsuario) {
        const sessao = {
            ...dadosUsuario,
            timestamp: new Date().toISOString(),
            expiraEm: new Date(Date.now() + (8 * 60 * 60 * 1000)).toISOString()
        };
        return this.salvarDados('appSession', sessao);
    }

    static verificarSessao() {
        let sessao = null;
        try {
            sessao = this.carregarDados('appSession');
        } catch (e) {
            sessao = null;
        }

        if (sessao && typeof sessao === 'object' && sessao.expiraEm) {
            const agora = new Date();
            const expiraEm = new Date(sessao.expiraEm);

            if (agora > expiraEm) {
                this.removerDados('appSession');
                localStorage.removeItem('loginTime');
                return { valida: false, motivo: 'Sessão expirada' };
            }
            return { valida: true, dados: sessao };
        }

        // Fallback legado
        const sessaoBruta = localStorage.getItem('appSession');
        const loginTime = localStorage.getItem('loginTime');
        if (sessaoBruta === 'authenticated' && loginTime) {
            const agora = new Date();
            const inicio = new Date(loginTime);
            const expiraEm = new Date(inicio.getTime() + (8 * 60 * 60 * 1000));
            if (agora > expiraEm) {
                localStorage.removeItem('appSession');
                localStorage.removeItem('loginTime');
                return { valida: false, motivo: 'Sessão expirada' };
            }
            return { valida: true, dados: { modo: 'legacy', loginTime } };
        }
        return { valida: false, motivo: 'Sessão não encontrada' };
    }

    static encerrarSessao() {
        return this.removerDados('appSession');
    }

    // UI Helpers
    static mostrarCarregamento(elementoId, mostrar = true) {
        const elemento = document.getElementById(elementoId);
        if (!elemento) return;
        if (mostrar) {
            elemento.innerHTML = `
                <div class="flex items-center justify-center py-8">
                    <i class="fas fa-spinner fa-spin text-2xl text-gray-500 mr-2"></i>
                    <span class="text-gray-500">Carregando...</span>
                </div>
            `;
        }
    }
}

// Gerenciador de rascunhos
class RascunhoManager {
    static salvarRascunho(data, dados) {
        return Utils.salvarDados(`rascunho_${data}`, dados);
    }

    static carregarRascunho(data) {
        // Inicializa estrutura padrão V2 se não existir
        const padrao = {
            obras: {},
            inatividades: {
                porFuncao: {},
                porNome: {}
            }
        };
        const salvo = Utils.carregarDados(`rascunho_${data}`, padrao);
        
        // Migração simples: se o salvo não tem a chave 'obras', provavelmente é da versão antiga
        if (salvo && !salvo.obras && !salvo.inatividades) {
            return {
                obras: salvo, 
                inatividades: { porFuncao: {}, porNome: {} }
            };
        }
        return salvo;
    }

    static removerRascunho(data) {
        return Utils.removerDados(`rascunho_${data}`);
    }
}

// LÓGICA CENTRAL DE CÁLCULO E AGREGACÃO
class CalculosApontamento {
    
    // Total de funcionários cadastrados na função
    static calcularTotalFuncao(funcionarios, nomeFuncao) {
        return funcionarios.filter(f => f.Funcao === nomeFuncao).length;
    }

    // Calcula quantos estão alocados
    static calcularDistribuido(rascunhoCompleto, nomeFuncao, tipo) {
        let total = 0;

        // 1. Calcular ATIVIDADES (em Obras)
        if (tipo === 'atividade') {
            const obras = rascunhoCompleto.obras || {};
            Object.values(obras).forEach(obraData => {
                const atividades = obraData.atividades || {};
                
                // Soma alocação numérica por função
                if (atividades.porFuncao && atividades.porFuncao[nomeFuncao]) {
                    total += atividades.porFuncao[nomeFuncao];
                }

                // Soma contagem de alocação por nome
                if (atividades.porNome) {
                    Object.values(atividades.porNome).forEach(funcaoAlocada => {
                        if (funcaoAlocada === nomeFuncao) {
                            total += 1;
                        }
                    });
                }
            });
        } 
        // 2. Calcular INATIVIDADES (Global)
        else if (tipo === 'inatividade') {
            const inatividades = rascunhoCompleto.inatividades || {};
            
            // Soma alocação numérica por função
            if (inatividades.porFuncao && inatividades.porFuncao[nomeFuncao]) {
                Object.values(inatividades.porFuncao[nomeFuncao]).forEach(qtd => {
                    total += qtd;
                });
            }

            // Soma contagem de alocação por nome
            if (inatividades.porNome) {
                Object.values(inatividades.porNome).forEach(dadosInat => {
                    if (dadosInat.funcao === nomeFuncao) {
                        total += 1;
                    }
                });
            }
        }

        return total;
    }

    static calcularSaldoFuncao(funcionarios, rascunhoCompleto, nomeFuncao) {
        const totalFuncao = this.calcularTotalFuncao(funcionarios, nomeFuncao);
        const distribuidoAtivo = this.calcularDistribuido(rascunhoCompleto, nomeFuncao, 'atividade');
        const distribuidoInativo = this.calcularDistribuido(rascunhoCompleto, nomeFuncao, 'inatividade');
        return totalFuncao - (distribuidoAtivo + distribuidoInativo);
    }

    static podeRegistrarDia(funcionarios, funcoes, rascunhoCompleto) {
        return funcoes.every(funcao => {
            const saldo = this.calcularSaldoFuncao(funcionarios, rascunhoCompleto, funcao.Nome_Funcao);
            return saldo === 0;
        });
    }

    static gerarRegistrosParaGravacao(rascunhoCompleto, data, isFeriado, listaObras, listaFuncionarios) {
        const dataInfo = Utils.formatarDataCompleta(data);
        const horaAtual = Utils.obterHoraAtual();
        
        const mapaAgregado = new Map();

        const adicionarAoMapa = (idObra, nomeObra, funcao, tipo, motivo, qtd) => {
            if (qtd <= 0) return;
            const chave = `${idObra}|${nomeObra}|${funcao}|${tipo}|${motivo}`;
            const atual = mapaAgregado.get(chave) || 0;
            mapaAgregado.set(chave, atual + qtd);
        };

        // 1. OBRAS
        const obras = rascunhoCompleto.obras || {};
        Object.keys(obras).forEach(idObra => {
            const obraRef = listaObras.find(o => String(o.ID_Obra) === String(idObra));
            const nomeObra = obraRef ? obraRef.Nome_Obra : 'Obra Desconhecida';
            const dadosObra = obras[idObra];
            const atividades = dadosObra.atividades || {};

            if (atividades.porFuncao) {
                Object.entries(atividades.porFuncao).forEach(([funcao, qtd]) => {
                    adicionarAoMapa(idObra, nomeObra, funcao, 'ATIVIDADE', '', qtd);
                });
            }

            if (atividades.porNome) {
                Object.values(atividades.porNome).forEach(funcao => {
                    adicionarAoMapa(idObra, nomeObra, funcao, 'ATIVIDADE', '', 1);
                });
            }
        });

        // 2. INATIVIDADES
        const inatividades = rascunhoCompleto.inatividades || {};
        
        if (inatividades.porFuncao) {
            Object.entries(inatividades.porFuncao).forEach(([funcao, motivosObj]) => {
                Object.entries(motivosObj).forEach(([motivo, qtd]) => {
                    adicionarAoMapa('', '', funcao, 'INATIVIDADE', motivo, qtd);
                });
            });
        }

        if (inatividades.porNome) {
            Object.values(inatividades.porNome).forEach(dados => {
                adicionarAoMapa('', '', dados.funcao, 'INATIVIDADE', dados.motivo, 1);
            });
        }

        const registros = [];
        mapaAgregado.forEach((qtd, chave) => {
            const [idObra, nomeObra, funcao, tipo, motivo] = chave.split('|');
            registros.push({
                Data: data,
                Dia_Semana: dataInfo.diaSemana,
                Feriado: isFeriado ? 'SIM' : 'NAO',
                Hora_Registro: horaAtual,
                ID_Obra: idObra,
                Nome_Obra: nomeObra,
                Funcao: funcao,
                Tipo_Registro: tipo,
                Motivo_Inatividade: motivo,
                Quantidade: qtd
            });
        });

        return registros;
    }
}

// Exportar classes para uso global
window.Utils = Utils;
window.RascunhoManager = RascunhoManager;
window.CalculosApontamento = CalculosApontamento;
console.log('Utils.js carregado com sucesso vFinal');