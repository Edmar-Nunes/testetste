// CONFIGURAÇÕES
const API_URL = 'https://script.google.com/macros/s/AKfycbwlkWsn5myN5kev4YIXWg8xi1BCW067-UntlciXtB_jUoyJa4XUaaz5OOhnTp7R1anj/exec';

// ESTADO DA APLICAÇÃO
let comprasAtuais = [];
let historicoCompras = [];
let categorias = [];
let callbackCounter = 0;

// UTILITÁRIOS
function isMobile() {
    return window.innerWidth <= 768;
}

function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function formatarMoeda(valor) {
    return parseFloat(valor).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
}

function formatarData(dataString) {
    if (!dataString) return '';
    const data = new Date(dataString);
    return data.toLocaleDateString('pt-BR');
}

// FUNÇÕES DE API
function callAPI(action, params = {}, callback) {
    callbackCounter++;
    const callbackName = `apiCallback${callbackCounter}`;
    
    window[callbackName] = function(response) {
        delete window[callbackName];
        document.getElementById('jsonpScript')?.remove();
        callback(response);
    };
    
    const urlParams = new URLSearchParams({
        action: action,
        callback: callbackName,
        ...params
    });
    
    const script = document.createElement('script');
    script.id = 'jsonpScript';
    script.src = `${API_URL}?${urlParams}`;
    document.head.appendChild(script);
}

// GESTÃO DO DOM
function mostrarNotificacao(mensagem, tipo = 'success') {
    const notification = document.getElementById('notification');
    notification.textContent = mensagem;
    notification.className = `notification ${tipo} show`;
    
    setTimeout(() => {
        notification.classList.remove('show');
    }, 3000);
}

function preencherCategorias() {
    const select = document.getElementById('categoria');
    const editSelect = document.getElementById('editCategoria');
    
    select.innerHTML = '<option value="">Selecione...</option>';
    editSelect.innerHTML = '<option value="">Selecione...</option>';
    
    categorias.forEach(cat => {
        const nome = cat.nome || cat.Nome;
        if (nome) {
            select.innerHTML += `<option value="${nome}">${nome}</option>`;
            editSelect.innerHTML += `<option value="${nome}">${nome}</option>`;
        }
    });
}

function carregarProdutosSugeridos() {
    const produtos = [...new Set(historicoCompras.map(item => item.Produto))];
    const datalist = document.getElementById('produtosSugeridos');
    datalist.innerHTML = '';
    produtos.forEach(produto => {
        datalist.innerHTML += `<option value="${produto}">`;
    });
}

// RENDERIZAÇÃO
function renderizarCompras() {
    const container = document.getElementById('comprasContainer');
    
    if (comprasAtuais.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-shopping-basket"></i>
                <h3 style="margin-bottom: 8px;">Lista vazia</h3>
                <p>Adicione produtos usando o formulário</p>
            </div>
        `;
        return;
    }

    let html = `
        <table>
            <thead>
                <tr>
                    <th>Produto</th>
                    <th>Categoria</th>
                    <th>Qtd</th>
                    <th>Valor</th>
                    <th>Total</th>
                    <th>Ações</th>
                </tr>
            </thead>
            <tbody>
    `;

    comprasAtuais.forEach(item => {
        const quantidade = parseFloat(item.Quantidade);
        const valorUnitario = parseFloat(item['Valor Unitário']);
        const total = quantidade * valorUnitario;
        
        html += `
            <tr>
                <td>
                    <div class="product-name">${item.Produto}</div>
                    ${item.Unidade && item.Unidade !== 'un' ? 
                      `<small class="product-unit">${item.Unidade}</small>` : ''}
                </td>
                <td><span class="category-badge">${item.Categoria}</span></td>
                <td>${quantidade.toFixed(2)}</td>
                <td>${formatarMoeda(valorUnitario)}</td>
                <td><strong>${formatarMoeda(total)}</strong></td>
                <td class="actions-cell">
                    <button onclick="editarProduto('${item.ID}')" class="btn btn-secondary" 
                            title="Editar" aria-label="Editar produto">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button onclick="removerProduto('${item.ID}')" class="btn btn-danger" 
                            title="Remover" aria-label="Remover produto">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    });

    html += '</tbody></table>';
    container.innerHTML = html;
    atualizarTotal();
}

function renderizarHistorico() {
    const container = document.getElementById('historicoContainer');
    const recentes = historicoCompras.slice(-8).reverse();

    if (recentes.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-history"></i>
                <p>Nenhuma compra registrada</p>
            </div>
        `;
        return;
    }

    let html = `
        <table>
            <thead>
                <tr>
                    <th>Data</th>
                    <th>Produto</th>
                    <th>Preço</th>
                    <th>Variação</th>
                </tr>
            </thead>
            <tbody>
    `;

    recentes.forEach(item => {
        const variacao = parseFloat(item.Variação) || 0;
        const porcentagem = item['% Variação'] || '';
        const precoAtual = parseFloat(item['Preço Atual']) || 0;
        const precoAnterior = parseFloat(item['Preço Anterior']) || 0;
        
        let classe = variacao > 0 ? 'price-up' : variacao < 0 ? 'price-down' : '';
        let icone = variacao > 0 ? '↑' : variacao < 0 ? '↓' : '';
        let textoVariacao = variacao !== 0 ? 
            `${icone} ${formatarMoeda(Math.abs(variacao))}` : 'Sem variação';

        html += `
            <tr>
                <td>${formatarData(item.Data)}</td>
                <td>
                    <div class="product-name">${item.Produto}</div>
                    <span class="category-badge">${item.Categoria}</span>
                </td>
                <td><strong>${formatarMoeda(precoAtual)}</strong></td>
                <td>
                    <span class="price-change ${classe}">
                        ${textoVariacao}
                        ${porcentagem ? ` (${porcentagem}%)` : ''}
                    </span>
                </td>
            </tr>
        `;
    });

    html += '</tbody></table>';
    container.innerHTML = html;
}

function atualizarTotal() {
    let total = 0;
    comprasAtuais.forEach(item => {
        total += (parseFloat(item.Quantidade) * parseFloat(item['Valor Unitário'])) || 0;
    });
    document.getElementById('totalCompra').textContent = formatarMoeda(total);
}

// LÓGICA DE NEGÓCIO
function adicionarProduto() {
    const produto = document.getElementById('produto').value.trim();
    const categoria = document.getElementById('categoria').value;
    const quantidade = document.getElementById('quantidade').value;
    const unidade = document.getElementById('unidade').value;
    const valor = document.getElementById('valor_unitario').value;

    if (!produto || !categoria || !quantidade || !valor) {
        mostrarNotificacao('Preencha todos os campos obrigatórios', 'error');
        return;
    }

    if (parseFloat(valor) <= 0 || parseFloat(quantidade) <= 0) {
        mostrarNotificacao('Valores devem ser maiores que zero', 'error');
        return;
    }

    callAPI('addCompra', {
        produto: produto,
        categoria: categoria,
        quantidade: quantidade,
        unidade: unidade,
        valor_unitario: valor
    }, (data) => {
        if (data.status === 'ok') {
            mostrarNotificacao('Produto adicionado com sucesso!', 'success');
            limparFormulario();
            carregarDadosIniciais();
        } else {
            mostrarNotificacao(data.error || 'Erro ao adicionar produto', 'error');
        }
    });
}

function buscarProdutoHistorico(nome) {
    if (nome.length < 3) {
        document.getElementById('produtoHistory').innerHTML = '';
        return;
    }

    callAPI('produtoPorNome', { produto: nome }, (data) => {
        const div = document.getElementById('produtoHistory');
        if (data.error) {
            div.innerHTML = '<em>Produto não encontrado no histórico</em>';
        } else {
            const preco = data.ultimoPreco ? 
                `Último preço: ${formatarMoeda(data.ultimoPreco)}` : 
                'Primeira compra deste produto';
            div.innerHTML = `
                <strong>${data.produto}</strong> - ${data.categoria}<br>
                ${preco}
            `;
            if (data.categoria) {
                document.getElementById('categoria').value = data.categoria;
            }
        }
    });
}

function editarProduto(id) {
    const produto = comprasAtuais.find(item => item.ID === id);
    if (!produto) {
        mostrarNotificacao('Produto não encontrado', 'error');
        return;
    }

    document.getElementById('editId').value = id;
    document.getElementById('editProduto').value = produto.Produto;
    document.getElementById('editCategoria').value = produto.Categoria;
    document.getElementById('editQuantidade').value = produto.Quantidade;
    document.getElementById('editUnidade').value = produto.Unidade || 'un';
    document.getElementById('editValor').value = produto['Valor Unitário'];

    // Buscar histórico do produto
    callAPI('produtoPorNome', { produto: produto.Produto }, (data) => {
        const infoDiv = document.getElementById('editPriceInfo');
        if (data.error || !data.ultimoPreco) {
            infoDiv.innerHTML = '<em>Primeira compra deste produto</em>';
        } else {
            const anterior = parseFloat(data.ultimoPreco);
            const atual = parseFloat(produto['Valor Unitário']);
            const diferenca = atual - anterior;
            const porcentagem = anterior ? 
                ((diferenca / anterior) * 100).toFixed(2) : '0.00';
            
            const classe = diferenca > 0 ? 'price-up' : 
                          diferenca < 0 ? 'price-down' : '';
            
            infoDiv.innerHTML = `
                <span class="${classe}">
                    Preço anterior: ${formatarMoeda(anterior)} 
                    (${diferenca >= 0 ? '+' : ''}${formatarMoeda(Math.abs(diferenca))} = ${porcentagem}%)
                </span>
            `;
        }
    });

    // Mostrar modal
    document.getElementById('editModal').style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

function atualizarProduto() {
    const id = document.getElementById('editId').value;
    
    // Primeiro remover o produto antigo
    callAPI('delete', { id: id }, (deleteData) => {
        if (deleteData.status === 'ok') {
            // Adicionar o produto atualizado
            const produto = document.getElementById('editProduto').value;
            const categoria = document.getElementById('editCategoria').value;
            const quantidade = document.getElementById('editQuantidade').value;
            const unidade = document.getElementById('editUnidade').value;
            const valor = document.getElementById('editValor').value;

            callAPI('addCompra', {
                produto: produto,
                categoria: categoria,
                quantidade: quantidade,
                unidade: unidade,
                valor_unitario: valor
            }, (addData) => {
                if (addData.status === 'ok') {
                    mostrarNotificacao('Produto atualizado com sucesso!', 'success');
                    closeModal();
                    carregarDadosIniciais();
                } else {
                    mostrarNotificacao('Erro ao atualizar produto', 'error');
                }
            });
        } else {
            mostrarNotificacao('Erro ao atualizar produto', 'error');
        }
    });
}

function removerProduto(id) {
    if (!confirm('Tem certeza que deseja remover este produto da lista?')) return;
    
    callAPI('delete', { id: id }, (data) => {
        if (data.status === 'ok') {
            mostrarNotificacao('Produto removido com sucesso!', 'success');
            carregarDadosIniciais();
        } else {
            mostrarNotificacao('Erro ao remover produto', 'error');
        }
    });
}

function fecharCompra() {
    if (comprasAtuais.length === 0) {
        mostrarNotificacao('Lista de compras vazia', 'error');
        return;
    }

    const total = comprasAtuais.reduce((sum, item) => {
        return sum + (parseFloat(item.Quantidade) * parseFloat(item['Valor Unitário']));
    }, 0);

    const confirmacao = confirm(
        `Finalizar compra com ${comprasAtuais.length} produtos?\n` +
        `Valor total: ${formatarMoeda(total)}`
    );

    if (!confirmacao) return;
    
    callAPI('fecharCompra', {}, (data) => {
        if (data.status === 'ok') {
            mostrarNotificacao(
                `Compra finalizada com sucesso! (${data.registros} itens)`,
                'success'
            );
            carregarDadosIniciais();
        } else {
            mostrarNotificacao(data.error || 'Erro ao finalizar compra', 'error');
        }
    });
}

function filtrarCompras(termo) {
    const tabela = document.querySelector('#comprasContainer table tbody');
    if (!tabela) return;
    
    const linhas = tabela.getElementsByTagName('tr');
    for (let linha of linhas) {
        const texto = linha.textContent.toLowerCase();
        linha.style.display = texto.includes(termo.toLowerCase()) ? '' : 'none';
    }
}

function limparFormulario() {
    document.getElementById('formProduto').reset();
    document.getElementById('produtoHistory').innerHTML = '';
}

function closeModal() {
    document.getElementById('editModal').style.display = 'none';
    document.body.style.overflow = 'auto';
}

// INICIALIZAÇÃO
async function carregarDadosIniciais() {
    try {
        // Carregar categorias
        callAPI('categorias', {}, (data) => {
            categorias = data;
            preencherCategorias();
        });
        
        // Carregar compras atuais
        callAPI('compras', {}, (data) => {
            comprasAtuais = data;
            renderizarCompras();
        });
        
        // Carregar histórico
        callAPI('historico', {}, (data) => {
            historicoCompras = data;
            renderizarHistorico();
            carregarProdutosSugeridos();
        });
    } catch (error) {
        mostrarNotificacao('Erro ao carregar dados. Tente novamente.', 'error');
        console.error('Erro:', error);
    }
}

function configurarEventos() {
    // Formulário de novo produto
    document.getElementById('formProduto').addEventListener('submit', (e) => {
        e.preventDefault();
        adicionarProduto();
    });

    // Busca de produto no histórico
    document.getElementById('produto').addEventListener('input', (e) => {
        buscarProdutoHistorico(e.target.value);
    });

    // Busca na lista de compras
    document.getElementById('searchCompras').addEventListener('input', (e) => {
        filtrarCompras(e.target.value);
    });

    // Formulário de edição
    document.getElementById('editForm').addEventListener('submit', (e) => {
        e.preventDefault();
        atualizarProduto();
    });

    // Fechar modal ao clicar fora
    document.getElementById('editModal').addEventListener('click', (e) => {
        if (e.target === document.getElementById('editModal')) {
            closeModal();
        }
    });

    // Mostrar/ocultar botão flutuante
    window.addEventListener('scroll', function() {
        const fab = document.getElementById('fabButton');
        if (window.scrollY > 300) {
            fab.style.display = 'flex';
        } else {
            fab.style.display = 'none';
        }
    });

    // Configurar gestos para mobile
    if (isMobile()) {
        configurarGestosMobile();
    }
}

function configurarGestosMobile() {
    let startY;
    
    const modal = document.getElementById('editModal');
    
    modal.addEventListener('touchstart', function(e) {
        startY = e.touches[0].clientY;
    }, { passive: true });
    
    modal.addEventListener('touchend', function(e) {
        if (startY && e.changedTouches[0].clientY - startY > 100) {
            closeModal();
        }
    }, { passive: true });
}

// INICIALIZAÇÃO DA APLICAÇÃO
document.addEventListener('DOMContentLoaded', function() {
    carregarDadosIniciais();
    configurarEventos();
    
    // Forçar redimensionamento inicial
    window.dispatchEvent(new Event('resize'));
});

// Redimensionamento da janela
window.addEventListener('resize', function() {
    const fab = document.getElementById('fabButton');
    if (isMobile()) {
        fab.style.display = window.scrollY > 300 ? 'flex' : 'none';
    } else {
        fab.style.display = 'none';
    }
});

// Fechar modal com ESC
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        closeModal();
    }
});