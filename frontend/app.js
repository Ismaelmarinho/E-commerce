const API_URL = "http://localhost:3010";

const authSection = document.getElementById("auth-section");
const cardLogin = document.getElementById("card-login");
const cardCadastro = document.getElementById("card-cadastro");
const dashboardSection = document.getElementById("dashboard-section");
const btnLogout = document.getElementById("btn-logout");
const feedbackEl = document.getElementById("feedback");

let ultimoEstoqueCache = [];
let ultimosPedidosCache = [];
let acaoModalPendente = null;

// Modal Bootstrap reutilizável (substitui confirm() nativo)
function abrirConfirmacao(titulo, texto, callbackConfirmar) {
  document.getElementById("modalConfirmacaoTitulo").textContent = titulo;
  document.getElementById("modalConfirmacaoTexto").textContent = texto;
  acaoModalPendente = callbackConfirmar;
  bootstrap.Modal.getOrCreateInstance(
    document.getElementById("modalConfirmacao"),
  ).show();
}

document
  .getElementById("btnConfirmarModal")
  ?.addEventListener("click", async () => {
    const modalEl = document.getElementById("modalConfirmacao");
    bootstrap.Modal.getInstance(modalEl)?.hide();
    if (typeof acaoModalPendente === "function") {
      const fn = acaoModalPendente;
      acaoModalPendente = null;
      await fn();
    }
  });

// Máscara automática de CPF no cadastro
document.getElementById("cad-cpf")?.addEventListener("input", (e) => {
  let v = e.target.value.replace(/\D/g, "").slice(0, 11);
  v = v.replace(/(\d{3})(\d)/, "$1.$2");
  v = v.replace(/(\d{3})(\d)/, "$1.$2");
  v = v.replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  e.target.value = v;
});

// Alternar entre Login e Cadastro
document.getElementById("link-ir-cadastro").addEventListener("click", (e) => {
  e.preventDefault();
  cardLogin.classList.add("hidden");
  cardCadastro.classList.remove("hidden");
});

document.getElementById("link-ir-login").addEventListener("click", (e) => {
  e.preventDefault();
  cardCadastro.classList.add("hidden");
  cardLogin.classList.remove("hidden");
});

document.getElementById("link-esqueci-senha").addEventListener("click", (e) => {
  e.preventDefault();
  mostrarMensagem(
    "Entre em contato com o administrador do sistema para redefinir sua senha.",
    "erro",
  );
});

function mostrarMensagem(texto, tipo = "sucesso") {
  const classeAlerta = tipo === "sucesso" ? "alert-success" : "alert-danger";
  feedbackEl.textContent = texto;
  feedbackEl.className = `alert ${classeAlerta} shadow-sm`;
  setTimeout(() => feedbackEl.classList.add("hidden"), 4500);
}

function getStorage() {
  return document.getElementById("lembrar-sessao")?.checked
    ? localStorage
    : sessionStorage;
}

function getToken() {
  return sessionStorage.getItem("token") || localStorage.getItem("token");
}

function extrairPerfilDoToken(token) {
  try {
    if (!token) return null;
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64));
    return payload.perfil || payload.role || null;
  } catch {
    return null;
  }
}

function getPerfil() {
  const salvo =
    sessionStorage.getItem("perfil") || localStorage.getItem("perfil");
  if (salvo && salvo !== "undefined" && salvo !== "null") {
    return salvo.toUpperCase();
  }
  const doToken = extrairPerfilDoToken(getToken());
  return doToken ? doToken.toUpperCase() : "CLIENTE";
}

function getHeaders() {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${getToken()}`,
  };
}

// Atualiza os 4 cartões de KPI no topo
function atualizarKPIs(produtos, pedidos) {
  const totalProdutos = produtos.length;
  const estoqueBaixo = produtos.filter(
    (p) => Number(p.quantidade_disponivel || 0) < 10,
  ).length;
  const pendentes = pedidos.filter((p) => p.status === "PENDENTE").length;
  const valorTotalEstoque = produtos.reduce(
    (soma, p) =>
      soma + Number(p.preco || 0) * Number(p.quantidade_disponivel || 0),
    0,
  );

  const elTotal = document.getElementById("kpi-total-produtos");
  const elBaixo = document.getElementById("kpi-estoque-baixo");
  const elPend = document.getElementById("kpi-pendentes");
  const elValor = document.getElementById("kpi-valor-estoque");

  if (elTotal) elTotal.textContent = totalProdutos;
  if (elBaixo) elBaixo.textContent = estoqueBaixo;
  if (elPend) elPend.textContent = pendentes;
  if (elValor) {
    elValor.textContent = valorTotalEstoque.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  }
}

// CONTROLE DE VISIBILIDADE POR PERFIL (PRESERVA A ABA ATIVA NO F5)
function atualizarTela() {
  if (!getToken()) {
    authSection.classList.remove("hidden");
    dashboardSection.classList.add("hidden");
    return;
  }

  authSection.classList.add("hidden");
  dashboardSection.classList.remove("hidden");

  const perfil = getPerfil();
  const badgePerfil = document.getElementById("badge-perfil-ativo");

  const navEstoque = document.getElementById("nav-item-estoque");
  const navPedidos = document.getElementById("nav-item-pedidos");
  const navMeuEstoque = document.getElementById("nav-item-meu-estoque");
  const navAutorizacao = document.getElementById("nav-item-autorizacao");
  const navReposicoes = document.getElementById("nav-item-reposicoes");

  [
    navEstoque,
    navPedidos,
    navMeuEstoque,
    navAutorizacao,
    navReposicoes,
  ].forEach((el) => el.classList.add("hidden"));

  const abaSalva = sessionStorage.getItem("aba_ativa");

  if (perfil === "AUTORIZADOR") {
    badgePerfil.textContent = "Perfil: Autorizador";
    navAutorizacao.classList.remove("hidden");
    navReposicoes.classList.remove("hidden");

    const abasValidas = ["tab-autorizacao-btn", "tab-reposicoes-btn"];
    const abaAlvo = abasValidas.includes(abaSalva)
      ? abaSalva
      : "tab-autorizacao-btn";

    bootstrap.Tab.getOrCreateInstance(document.getElementById(abaAlvo)).show();
    carregarTelaAutorizador();
  } else {
    badgePerfil.textContent = "Perfil: Cliente";
    navEstoque.classList.remove("hidden");
    navPedidos.classList.remove("hidden");
    navMeuEstoque.classList.remove("hidden");

    const abasValidas = [
      "tab-estoque-btn",
      "tab-pedidos-btn",
      "tab-meu-estoque-btn",
    ];
    const abaAlvo = abasValidas.includes(abaSalva)
      ? abaSalva
      : "tab-estoque-btn";

    bootstrap.Tab.getOrCreateInstance(document.getElementById(abaAlvo)).show();
    carregarEstoque();
    carregarTelaCliente();
  }
}

// Cálculo automático do valor no formulário de pedido
function calcularValorPedido() {
  const selectSku = document.getElementById("ped-sku");
  const qtdInput = document.getElementById("ped-qtd");
  const valorInput = document.getElementById("ped-valor");
  if (!selectSku || !qtdInput || !valorInput) return;

  const opcaoSelecionada = selectSku.options[selectSku.selectedIndex];
  const precoUnitario = Number(opcaoSelecionada?.dataset?.preco || 0);
  const qtd = Number(qtdInput.value || 0);

  if (precoUnitario > 0 && qtd > 0) {
    valorInput.value = (precoUnitario * qtd).toFixed(2);
  }
}

document
  .getElementById("ped-sku")
  ?.addEventListener("change", calcularValorPedido);
document
  .getElementById("ped-qtd")
  ?.addEventListener("input", calcularValorPedido);

// 1. CADASTRO
document
  .getElementById("form-cadastro")
  .addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      nome: document.getElementById("cad-nome").value,
      email: document.getElementById("cad-email").value,
      cpf: document.getElementById("cad-cpf").value,
      senha: document.getElementById("cad-senha").value,
      perfil: document.getElementById("cad-perfil").value,
    };

    const res = await fetch(`${API_URL}/auth/cadastro`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (res.ok) {
      mostrarMensagem("Cadastro realizado! Agora faça login.");
      e.target.reset();
      cardCadastro.classList.add("hidden");
      cardLogin.classList.remove("hidden");
    } else {
      mostrarMensagem(data.mensagem || "Erro ao cadastrar.", "erro");
    }
  });

// 2. LOGIN
document.getElementById("form-login").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    email: document.getElementById("login-email").value,
    senha: document.getElementById("login-senha").value,
  };

  const res = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();

  if (res.ok && data.token) {
    localStorage.removeItem("token");
    localStorage.removeItem("perfil");
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("perfil");
    sessionStorage.removeItem("aba_ativa");

    const perfilDetectado =
      data.perfil ||
      data.usuario?.perfil ||
      data.dados?.perfil ||
      extrairPerfilDoToken(data.token) ||
      "CLIENTE";

    const storage = getStorage();
    storage.setItem("token", data.token);
    storage.setItem("perfil", perfilDetectado.toUpperCase());
    e.target.reset();
    atualizarTela();
  } else {
    mostrarMensagem(data.mensagem || "Falha no login.", "erro");
  }
});

// LOGOUT
btnLogout.addEventListener("click", () => {
  localStorage.removeItem("token");
  localStorage.removeItem("perfil");
  sessionStorage.removeItem("token");
  sessionStorage.removeItem("perfil");
  sessionStorage.removeItem("aba_ativa");
  atualizarTela();
});

// =====================================================================
// ABA 1: CONTROLE DE ESTOQUE
// =====================================================================
async function carregarEstoque() {
  try {
    const nome = document.getElementById("filtro-nome")?.value || "";
    const corredor = document.getElementById("filtro-corredor")?.value || "";
    const params = new URLSearchParams();
    if (nome) params.append("nome", nome);
    if (corredor) params.append("corredor", corredor);
    params.append("_t", Date.now());

    const [resEstoque, resPedidos] = await Promise.all([
      fetch(`${API_URL}/estoque?${params.toString()}`, {
        headers: getHeaders(),
      }),
      fetch(`${API_URL}/pedidos?_t=${Date.now()}`, {
        headers: getHeaders(),
      }),
    ]);

    if (!resEstoque.ok || !resPedidos.ok) return;

    const jsonEstoque = await resEstoque.json();
    const jsonPedidos = await resPedidos.json();

    const produtos = jsonEstoque.dados || [];
    const pedidos = jsonPedidos.dados || [];

    ultimoEstoqueCache = produtos;
    ultimosPedidosCache = pedidos;
    atualizarKPIs(produtos, pedidos);

    const meuSaldoPorSku = {};
    pedidos
      .filter((p) => p.status === "CONFIRMADO")
      .forEach((p) => {
        meuSaldoPorSku[p.codigo_sku] =
          (meuSaldoPorSku[p.codigo_sku] || 0) + Number(p.quantidade || 0);
      });

    const tbody = document.getElementById("tabela-estoque");
    if (!tbody) return;

    const valoresSalvos = {};
    tbody.querySelectorAll("input").forEach((inp) => {
      if (inp.id) valoresSalvos[inp.id] = inp.value;
    });

    tbody.innerHTML = "";

    if (produtos.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted py-4">Nenhum produto encontrado.</td></tr>`;
      return;
    }

    produtos.forEach((item) => {
      const saldoGeral = Number(item.quantidade_disponivel || 0);
      const preco = Number(item.preco || 0);
      const qtdNoMeuEstoque = meuSaldoPorSku[item.codigo_sku] || 0;
      const temNoMeuEstoque = qtdNoMeuEstoque > 0;
      const temNaLoja = saldoGeral > 0;

      const badgeCor = temNaLoja
        ? "bg-success-subtle text-success-emphasis"
        : "bg-danger-subtle text-danger-emphasis";

      const idPreco = `preco-prod-${item.codigo_sku}`;
      const valorPrecoExibir =
        valoresSalvos[idPreco] !== undefined
          ? valoresSalvos[idPreco]
          : preco.toFixed(2);

      const colunaPreco = `
        <div class="input-group input-group-sm flex-nowrap justify-content-center" style="min-width: 155px; max-width: 175px; margin: 0 auto;">
          <span class="input-group-text px-2">R$</span>
          <input
            type="number"
            step="0.01"
            min="0"
            id="${idPreco}"
            class="form-control text-end fw-semibold text-success px-1"
            style="min-width: 72px;"
            value="${valorPrecoExibir}"
          />
          <button
            type="button"
            class="btn btn-outline-success px-2"
            onclick="salvarPrecoProduto('${item.codigo_sku}')"
            title="Salvar novo preço"
          >
            OK
          </button>
        </div>
      `;

      const idRepor = `qtd-repor-cat-${item.codigo_sku}`;
      const valorReporExibir = valoresSalvos[idRepor] || "1";

      const botaoReposicao = temNoMeuEstoque
        ? `<div class="input-group input-group-sm flex-nowrap justify-content-center" style="min-width: 145px; max-width: 165px; margin: 0 auto;">
             <input
               type="number"
               id="${idRepor}"
               class="form-control text-center fw-semibold px-1"
               style="min-width: 58px;"
               min="1"
               max="${qtdNoMeuEstoque}"
               value="${valorReporExibir}"
             />
             <button
               type="button"
               class="btn btn-outline-primary px-2"
               onclick="reporEstoque('${item.codigo_sku}', ${qtdNoMeuEstoque}, '${idRepor}')"
             >
               Repor
             </button>
           </div>`
        : `<button class="btn btn-outline-secondary btn-sm" onclick="avisarFaltaMeuEstoque('${item.codigo_sku}')">
             Faça um pedido p/ repor
           </button>`;

      const idPedir = `qtd-pedir-${item.codigo_sku}`;
      const valorPedirExibir = valoresSalvos[idPedir] || "1";

      const colunaMeuEstoque = `
        <div class="d-flex justify-content-center align-items-center gap-2 flex-nowrap">
          <span class="badge ${temNoMeuEstoque ? "bg-primary-subtle text-primary-emphasis" : "bg-light text-muted border"} px-2 py-2">
            ${qtdNoMeuEstoque} un.
          </span>
          ${
            temNaLoja
              ? `<div class="input-group input-group-sm flex-nowrap" style="min-width: 120px; max-width: 135px;">
                   <input
                     type="number"
                     id="${idPedir}"
                     class="form-control text-center fw-semibold px-1"
                     style="min-width: 54px;"
                     min="1"
                     value="${valorPedirExibir}"
                   />
                   <button
                     type="button"
                     class="btn btn-success px-2"
                     onclick="pedirParaMeuEstoque('${item.codigo_sku}', ${preco})"
                   >
                     Pedir
                   </button>
                 </div>`
              : ""
          }
        </div>
      `;

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td class="text-nowrap fw-semibold">${item.codigo_sku}</td>
        <td>${item.nome_produto}</td>
        <td class="text-nowrap">${colunaPreco}</td>
        <td class="text-nowrap text-muted">${item.localizacao_corredor}</td>
        <td class="text-nowrap">
          <span class="badge ${badgeCor} rounded-pill px-3 py-2">${saldoGeral} un.</span>
        </td>
        <td class="text-nowrap">${botaoReposicao}</td>
        <td class="text-nowrap">${colunaMeuEstoque}</td>
        <td class="text-nowrap">
          <button class="btn btn-outline-danger btn-sm" onclick="excluirProduto('${item.codigo_sku}')">
            Excluir
          </button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    console.warn("Erro ao carregar estoque:", err);
  }
}

window.salvarPrecoProduto = async (sku) => {
  const inputPreco = document.getElementById(`preco-prod-${sku}`);
  const novoPreco = Number(inputPreco?.value);

  if (isNaN(novoPreco) || novoPreco < 0) {
    mostrarMensagem("Informe um preço válido.", "erro");
    return;
  }

  const res = await fetch(`${API_URL}/estoque/${encodeURIComponent(sku)}`, {
    method: "PUT",
    headers: getHeaders(),
    body: JSON.stringify({ preco: novoPreco }),
  });
  const data = await res.json();

  if (res.ok) {
    mostrarMensagem(
      `Preço de ${sku} atualizado para R$ ${novoPreco.toFixed(2)}!`,
    );
    await carregarEstoque();
    await carregarTelaCliente();
  } else {
    mostrarMensagem(data.mensagem || "Erro ao atualizar preço.", "erro");
  }
};

window.pedirParaMeuEstoque = async (sku, precoUnitario) => {
  const inputQtd = document.getElementById(`qtd-pedir-${sku}`);
  const qtd = Number(inputQtd?.value || 0);

  if (!qtd || qtd <= 0) {
    mostrarMensagem("Informe uma quantidade maior que zero.", "erro");
    return;
  }

  const unitario = Number(precoUnitario) > 0 ? Number(precoUnitario) : 1;
  const valorTotal = Number((unitario * qtd).toFixed(2));

  const res = await fetch(`${API_URL}/pedidos`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({
      codigo_sku: sku,
      quantidade: qtd,
      valor_total: valorTotal,
    }),
  });
  const data = await res.json();

  if (res.ok) {
    if (inputQtd) inputQtd.value = "1";
    mostrarMensagem(
      `Pedido de ${qtd} un. de ${sku} enviado! Aguardando autorização.`,
    );
    await carregarEstoque();
    await carregarTelaCliente();
  } else {
    mostrarMensagem(data.mensagem || "Erro ao solicitar produto.", "erro");
  }
};

window.excluirProduto = (sku) => {
  abrirConfirmacao(
    "Excluir Produto",
    `Tem certeza que deseja remover o produto ${sku} da listagem de estoque?`,
    async () => {
      const res = await fetch(`${API_URL}/estoque/${encodeURIComponent(sku)}`, {
        method: "DELETE",
        headers: getHeaders(),
      });
      const data = await res.json();

      if (res.ok) {
        mostrarMensagem(data.mensagem || "Produto removido com sucesso!");
        await carregarEstoque();
        await carregarTelaCliente();
      } else {
        mostrarMensagem(data.mensagem || "Erro ao remover produto.", "erro");
      }
    },
  );
};

// Filtros instantâneos com debounce
let timerFiltro = null;
function acionarFiltroInstantaneo() {
  clearTimeout(timerFiltro);
  timerFiltro = setTimeout(() => carregarEstoque(), 300);
}

document
  .getElementById("filtro-nome")
  ?.addEventListener("input", acionarFiltroInstantaneo);
document
  .getElementById("filtro-corredor")
  ?.addEventListener("input", acionarFiltroInstantaneo);
document.getElementById("btn-limpar-filtros")?.addEventListener("click", () => {
  const fNome = document.getElementById("filtro-nome");
  const fCorr = document.getElementById("filtro-corredor");
  if (fNome) fNome.value = "";
  if (fCorr) fCorr.value = "";
  carregarEstoque();
});

// Exportar CSV
function baixarCSV(nomeArquivo, linhas) {
  const conteudo = linhas
    .map((l) =>
      l.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";"),
    )
    .join("\n");
  const blob = new Blob(["\uFEFF" + conteudo], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  a.click();
  URL.revokeObjectURL(url);
}

document
  .getElementById("btn-exportar-estoque")
  ?.addEventListener("click", () => {
    const cabecalho = ["SKU", "Produto", "Preço (R$)", "Corredor", "Saldo"];
    const linhas = ultimoEstoqueCache.map((p) => [
      p.codigo_sku,
      p.nome_produto,
      Number(p.preco || 0).toFixed(2),
      p.localizacao_corredor,
      p.quantidade_disponivel,
    ]);
    baixarCSV("estoque_conectadados.csv", [cabecalho, ...linhas]);
  });

document
  .getElementById("btn-exportar-reposicoes")
  ?.addEventListener("click", () => {
    const repostos = ultimosPedidosCache.filter(
      (p) => p.status === "EM_ESTOQUE",
    );
    const cabecalho = ["ID", "SKU", "Quantidade", "Valor Total (R$)", "Status"];
    const linhas = repostos.map((p) => [
      p.id,
      p.codigo_sku,
      p.quantidade,
      Number(p.valor_total || 0).toFixed(2),
      p.status,
    ]);
    baixarCSV("reposicoes_conectadados.csv", [cabecalho, ...linhas]);
  });

document
  .getElementById("form-produto")
  ?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      codigo_sku: document.getElementById("prod-sku").value,
      nome_produto: document.getElementById("prod-nome").value,
      preco: Number(document.getElementById("prod-preco").value),
      quantidade_disponivel: Number(document.getElementById("prod-qtd").value),
      localizacao_corredor: document.getElementById("prod-corredor").value,
    };

    const res = await fetch(`${API_URL}/estoque`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (res.ok) {
      mostrarMensagem(data.mensagem || "Produto cadastrado no estoque!");
      e.target.reset();
      await carregarEstoque();
      await carregarTelaCliente();
    } else {
      mostrarMensagem(data.mensagem || "Erro ao cadastrar produto.", "erro");
    }
  });

// =====================================================================
// ABAS DO CLIENTE: PEDIDOS E BAIXAS + MEU ESTOQUE
// =====================================================================
async function carregarTelaCliente() {
  try {
    const [resEstoque, resPedidos] = await Promise.all([
      fetch(`${API_URL}/estoque?_t=${Date.now()}`, {
        headers: getHeaders(),
      }),
      fetch(`${API_URL}/pedidos?_t=${Date.now()}`, {
        headers: getHeaders(),
      }),
    ]);

    if (!resEstoque.ok || !resPedidos.ok) return;

    const jsonEstoque = await resEstoque.json();
    const jsonPedidos = await resPedidos.json();

    const produtos = jsonEstoque.dados || [];
    const pedidos = jsonPedidos.dados || [];

    atualizarKPIs(produtos, pedidos);

    const selectSku = document.getElementById("ped-sku");
    if (selectSku && document.activeElement !== selectSku) {
      const valorAtual = selectSku.value;
      selectSku.innerHTML = `<option value="">Selecione um produto...</option>`;
      produtos.forEach((p) => {
        selectSku.innerHTML += `<option value="${p.codigo_sku}" data-preco="${p.preco}">${p.codigo_sku} — ${p.nome_produto} (Saldo: ${p.quantidade_disponivel})</option>`;
      });
      selectSku.value = valorAtual;
    }

    const tbodyPedidos = document.getElementById("tabela-pedidos-cliente");
    if (tbodyPedidos) {
      tbodyPedidos.innerHTML = "";
      if (pedidos.length === 0) {
        tbodyPedidos.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-4">Nenhum pedido realizado ainda.</td></tr>`;
      } else {
        pedidos.forEach((ped) => {
          const status = ped.status || "PENDENTE";
          let badge = `<span class="badge bg-warning-subtle text-warning-emphasis">AGUARDANDO AUTORIZAÇÃO</span>`;
          let acao = `<button class="btn btn-outline-danger btn-sm" onclick="cancelarPedido(${ped.id})">Cancelar</button>`;

          if (status === "CONFIRMADO") {
            badge = `<span class="badge bg-primary-subtle text-primary-emphasis">NO MEU ESTOQUE</span>`;
            acao = `<span class="text-muted small">Autorizado</span>`;
          } else if (status === "EM_ESTOQUE") {
            badge = `<span class="badge bg-success-subtle text-success-emphasis">REPOSTO NO ESTOQUE</span>`;
            acao = `<span class="text-muted small">Concluído</span>`;
          } else if (status === "CANCELADO") {
            badge = `<span class="badge bg-danger-subtle text-danger-emphasis">RECUSADO / CANCELADO</span>`;
            acao = `<span class="text-muted small">—</span>`;
          }

          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td class="text-muted">#${ped.id}</td>
            <td class="text-nowrap fw-semibold">${ped.codigo_sku}</td>
            <td class="text-nowrap">${ped.quantidade} un.</td>
            <td class="text-nowrap">R$ ${Number(ped.valor_total).toFixed(2)}</td>
            <td class="text-nowrap">${badge}</td>
            <td class="text-nowrap">${acao}</td>
          `;
          tbodyPedidos.appendChild(tr);
        });
      }
    }

    const tbodyMeuEstoque = document.getElementById("tabela-meu-estoque");
    const resumoBadge = document.getElementById("resumo-meu-estoque");
    if (tbodyMeuEstoque) {
      const valoresSalvosMeu = {};
      tbodyMeuEstoque.querySelectorAll("input").forEach((inp) => {
        if (inp.id) valoresSalvosMeu[inp.id] = inp.value;
      });

      tbodyMeuEstoque.innerHTML = "";
      const mapaItens = {};
      let totalUnidades = 0;

      pedidos
        .filter((p) => p.status === "CONFIRMADO")
        .forEach((ped) => {
          const sku = ped.codigo_sku;
          if (!mapaItens[sku]) {
            const infoProd = produtos.find((item) => item.codigo_sku === sku);
            mapaItens[sku] = {
              codigo_sku: sku,
              nome_produto: infoProd ? infoProd.nome_produto : "Produto",
              corredor: infoProd ? infoProd.localizacao_corredor : "—",
              quantidade: 0,
              valor_investido: 0,
            };
          }
          mapaItens[sku].quantidade += Number(ped.quantidade || 0);
          mapaItens[sku].valor_investido += Number(ped.valor_total || 0);
          totalUnidades += Number(ped.quantidade || 0);
        });

      const listaConsolidada = Object.values(mapaItens);
      if (resumoBadge) {
        resumoBadge.textContent = `${totalUnidades} un. em ${listaConsolidada.length} produto(s)`;
      }

      if (listaConsolidada.length === 0) {
        tbodyMeuEstoque.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-4">Seu estoque pessoal está vazio. Faça um pedido e aguarde a autorização para receber itens aqui.</td></tr>`;
      } else {
        listaConsolidada.forEach((item) => {
          const valorFormatado = item.valor_investido.toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL",
          });

          const idInputMeu = `qtd-repor-meu-${item.codigo_sku}`;
          const valorExibir = valoresSalvosMeu[idInputMeu] || "1";

          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td class="text-nowrap fw-semibold">${item.codigo_sku}</td>
            <td>${item.nome_produto}</td>
            <td class="text-nowrap text-muted">${item.corredor}</td>
            <td class="text-nowrap">
              <span class="badge bg-success-subtle text-success-emphasis rounded-pill px-3 py-2">${item.quantidade} un.</span>
            </td>
            <td class="text-nowrap fw-semibold">${valorFormatado}</td>
            <td class="text-nowrap">
              <div class="input-group input-group-sm flex-nowrap justify-content-center" style="min-width: 150px; max-width: 175px; margin: 0 auto;">
                <input
                  type="number"
                  id="${idInputMeu}"
                  class="form-control text-center fw-semibold px-1"
                  style="min-width: 60px;"
                  min="1"
                  max="${item.quantidade}"
                  value="${valorExibir}"
                />
                <button
                  type="button"
                  class="btn btn-outline-primary px-2"
                  onclick="reporEstoque('${item.codigo_sku}', ${item.quantidade}, '${idInputMeu}')"
                >
                  Repor
                </button>
              </div>
            </td>
          `;
          tbodyMeuEstoque.appendChild(tr);
        });
      }
    }
  } catch (err) {
    console.warn("Erro ao carregar tela do cliente:", err);
  }
}

window.avisarFaltaMeuEstoque = (sku) => {
  mostrarMensagem(
    `Seu "Meu Estoque" para o produto ${sku} está vazio (0 un.). Faça um pedido e aguarde a autorização para poder repor!`,
    "erro",
  );
};

document
  .getElementById("form-pedido")
  ?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      codigo_sku: document.getElementById("ped-sku").value,
      quantidade: Number(document.getElementById("ped-qtd").value),
      valor_total: Number(document.getElementById("ped-valor").value),
    };

    const res = await fetch(`${API_URL}/pedidos`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (res.ok) {
      mostrarMensagem(data.mensagem);
      e.target.reset();
      await carregarEstoque();
      await carregarTelaCliente();
    } else {
      mostrarMensagem(data.mensagem || "Erro ao criar pedido.", "erro");
    }
  });

window.cancelarPedido = (id) => {
  abrirConfirmacao(
    "Cancelar / Recusar Pedido",
    `Deseja realmente cancelar/recusar o pedido #${id}?`,
    async () => {
      const res = await fetch(`${API_URL}/pedidos/${id}/cancelar`, {
        method: "PATCH",
        headers: getHeaders(),
      });
      const data = await res.json();

      if (res.ok) {
        mostrarMensagem(data.mensagem);
        if (getPerfil() === "AUTORIZADOR") {
          await carregarTelaAutorizador();
        } else {
          await carregarEstoque();
          await carregarTelaCliente();
        }
      } else {
        mostrarMensagem(data.mensagem || "Erro ao cancelar pedido.", "erro");
      }
    },
  );
};

window.reporEstoque = async (sku, qtdNoMeuEstoque, inputId) => {
  if (Number(qtdNoMeuEstoque) <= 0) {
    avisarFaltaMeuEstoque(sku);
    return;
  }

  const inputQtd = inputId ? document.getElementById(inputId) : null;
  const qtdParaRepor = inputQtd ? Number(inputQtd.value) : 1;

  if (!qtdParaRepor || qtdParaRepor <= 0) {
    mostrarMensagem("Informe uma quantidade válida maior que zero.", "erro");
    return;
  }

  if (qtdParaRepor > Number(qtdNoMeuEstoque)) {
    mostrarMensagem(
      `Você só possui ${qtdNoMeuEstoque} un. de ${sku} no seu Meu Estoque.`,
      "erro",
    );
    return;
  }

  const resPedidos = await fetch(`${API_URL}/pedidos?_t=${Date.now()}`, {
    headers: getHeaders(),
  });
  const jsonPedidos = await resPedidos.json();
  const pedidosDisponiveis = (jsonPedidos.dados || []).filter(
    (p) => p.codigo_sku === sku && p.status === "CONFIRMADO",
  );

  if (pedidosDisponiveis.length === 0) {
    avisarFaltaMeuEstoque(sku);
    return;
  }

  let restanteEnviar = qtdParaRepor;
  let ultimaMensagem = "";

  for (const ped of pedidosDisponiveis) {
    if (restanteEnviar <= 0) break;
    const enviarNeste = Math.min(restanteEnviar, Number(ped.quantidade || 0));

    const res = await fetch(`${API_URL}/pedidos/${ped.id}/enviar-estoque`, {
      method: "PATCH",
      headers: getHeaders(),
      body: JSON.stringify({ quantidade_repor: enviarNeste }),
    });
    const data = await res.json();

    if (!res.ok) {
      mostrarMensagem(data.mensagem || "Erro ao realizar reposição.", "erro");
      return;
    }

    ultimaMensagem = data.mensagem;
    restanteEnviar -= enviarNeste;
  }

  if (inputQtd) inputQtd.value = "1";
  mostrarMensagem(ultimaMensagem);
  await carregarEstoque();
  await carregarTelaCliente();
};

// =====================================================================
// ABAS DO AUTORIZADOR: AUTORIZAÇÃO DE PEDIDOS E REPOSIÇÕES
// =====================================================================
async function carregarTelaAutorizador() {
  try {
    const [resPedidos, resProdutos] = await Promise.all([
      fetch(`${API_URL}/pedidos?_t=${Date.now()}`, {
        headers: getHeaders(),
      }),
      fetch(`${API_URL}/estoque?_t=${Date.now()}`, {
        headers: getHeaders(),
      }),
    ]);

    if (!resPedidos.ok || !resProdutos.ok) return;

    const jsonPedidos = await resPedidos.json();
    const jsonProdutos = await resProdutos.json();

    const pedidos = jsonPedidos.dados || [];
    const produtos = jsonProdutos.dados || [];

    ultimoEstoqueCache = produtos;
    ultimosPedidosCache = pedidos;
    atualizarKPIs(produtos, pedidos);

    const tbodyAuth = document.getElementById("tabela-autorizacao");
    const resumoPendentes = document.getElementById("resumo-pendentes");
    const pendentes = pedidos.filter((p) => p.status === "PENDENTE");

    if (resumoPendentes) {
      resumoPendentes.textContent = `${pendentes.length} pendente(s)`;
    }

    if (tbodyAuth) {
      tbodyAuth.innerHTML = "";
      if (pendentes.length === 0) {
        tbodyAuth.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4">Nenhum pedido aguardando autorização no momento.</td></tr>`;
      } else {
        pendentes.forEach((ped) => {
          const infoProd = produtos.find(
            (item) => item.codigo_sku === ped.codigo_sku,
          );
          const nomeProduto = infoProd ? infoProd.nome_produto : "Produto";

          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td class="text-muted fw-semibold">#${ped.id}</td>
            <td class="text-nowrap">Cliente #${ped.cliente_id}</td>
            <td class="text-nowrap fw-semibold">${ped.codigo_sku}</td>
            <td>${nomeProduto}</td>
            <td class="text-nowrap">${ped.quantidade} un.</td>
            <td class="text-nowrap fw-semibold">R$ ${Number(ped.valor_total).toFixed(2)}</td>
            <td class="text-nowrap">
              <div class="d-flex justify-content-center gap-1">
                <button class="btn btn-success btn-sm" onclick="autorizarPedido(${ped.id})">
                  Autorizar p/ Meu Estoque
                </button>
                <button class="btn btn-outline-danger btn-sm" onclick="cancelarPedido(${ped.id})">
                  Recusar
                </button>
              </div>
            </td>
          `;
          tbodyAuth.appendChild(tr);
        });
      }
    }

    const tbodyReposicoes = document.getElementById("tabela-reposicoes");
    const resumoReposicoes = document.getElementById("resumo-reposicoes");
    const repostos = pedidos.filter((p) => p.status === "EM_ESTOQUE");

    const totalUnidadesRepostas = repostos.reduce(
      (soma, p) => soma + Number(p.quantidade || 0),
      0,
    );

    if (resumoReposicoes) {
      resumoReposicoes.textContent = `${totalUnidadesRepostas} un. repostas em ${repostos.length} pedido(s)`;
    }

    if (tbodyReposicoes) {
      tbodyReposicoes.innerHTML = "";
      if (repostos.length === 0) {
        tbodyReposicoes.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4">Nenhum pedido foi enviado para reabastecer o estoque ainda.</td></tr>`;
      } else {
        repostos.forEach((ped) => {
          const infoProd = produtos.find(
            (item) => item.codigo_sku === ped.codigo_sku,
          );
          const nomeProduto = infoProd ? infoProd.nome_produto : "Produto";
          const corredor = infoProd ? infoProd.localizacao_corredor : "—";

          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td class="text-muted fw-semibold">#${ped.id}</td>
            <td class="text-nowrap fw-semibold">${ped.codigo_sku}</td>
            <td>${nomeProduto}</td>
            <td class="text-nowrap text-muted">${corredor}</td>
            <td class="text-nowrap">
              <span class="badge bg-success-subtle text-success-emphasis rounded-pill px-3 py-2">+${ped.quantidade} un.</span>
            </td>
            <td class="text-nowrap fw-semibold">R$ ${Number(ped.valor_total).toFixed(2)}</td>
            <td class="text-nowrap">
              <span class="badge bg-success text-white px-3 py-1">REABASTECIDO NO ESTOQUE</span>
            </td>
          `;
          tbodyReposicoes.appendChild(tr);
        });
      }
    }
  } catch (err) {
    console.warn("Erro ao carregar tela do autorizador:", err);
  }
}

window.autorizarPedido = async (id) => {
  const res = await fetch(`${API_URL}/pedidos/${id}/aprovar`, {
    method: "PATCH",
    headers: getHeaders(),
  });
  const data = await res.json();

  if (res.ok) {
    mostrarMensagem(data.mensagem);
    await carregarTelaAutorizador();
  } else {
    mostrarMensagem(data.mensagem || "Erro ao autorizar pedido.", "erro");
  }
};

// =====================================================================
// SINCRONIZAÇÃO EM TEMPO REAL E MEMÓRIA DA ABA ATIVA
// =====================================================================
let sincronizando = false;

async function sincronizarDadosAutomaticamente() {
  if (!getToken() || sincronizando) return;
  sincronizando = true;

  try {
    const perfil = getPerfil();
    if (perfil === "AUTORIZADOR") {
      await carregarTelaAutorizador();
    } else {
      await carregarEstoque();
      await carregarTelaCliente();
    }
  } finally {
    sincronizando = false;
  }
}

document
  .querySelectorAll('#painelTabs button[data-bs-toggle="pill"]')
  .forEach((botaoAba) => {
    botaoAba.addEventListener("shown.bs.tab", (e) => {
      if (e.target?.id) {
        sessionStorage.setItem("aba_ativa", e.target.id);
      }
      sincronizarDadosAutomaticamente();
    });
  });

setInterval(() => {
  if (!getToken()) return;
  const elAtivo = document.activeElement;
  if (
    elAtivo &&
    (elAtivo.tagName === "INPUT" || elAtivo.tagName === "SELECT")
  ) {
    return;
  }
  sincronizarDadosAutomaticamente();
}, 2500);

atualizarTela();
