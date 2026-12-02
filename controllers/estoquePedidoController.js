const supabase = require("../config/database");

// POST /estoque - Cadastrar novo produto ou reativar/atualizar se o SKU já existir
exports.cadastrarEstoque = async (req, res, next) => {
  try {
    const {
      codigo_sku,
      nome_produto,
      preco,
      quantidade_disponivel,
      localizacao_corredor,
    } = req.body;

    if (!codigo_sku || !nome_produto || quantidade_disponivel === undefined) {
      return res.status(400).json({
        status: "erro",
        mensagem: "Informe codigo_sku, nome_produto e quantidade_disponivel.",
      });
    }

    const skuLimpo = codigo_sku.trim().toUpperCase();
    const precoNumerico = Number(preco || 0);
    const qtdNumerica = Number(quantidade_disponivel || 0);

    const { data: existente } = await supabase
      .from("tb_produtos_estoque")
      .select("*")
      .eq("codigo_sku", skuLimpo)
      .single();

    if (existente) {
      const saldoBase =
        existente.ativo === false
          ? 0
          : Number(existente.quantidade_disponivel || 0);
      const novoSaldo = saldoBase + qtdNumerica;
      const precoAtualizado =
        precoNumerico > 0 ? precoNumerico : Number(existente.preco || 0);

      const { data, error } = await supabase
        .from("tb_produtos_estoque")
        .update({
          nome_produto: nome_produto.trim() || existente.nome_produto,
          preco: precoAtualizado,
          quantidade_disponivel: novoSaldo,
          localizacao_corredor:
            localizacao_corredor?.trim() || existente.localizacao_corredor,
          ativo: true,
          atualizado_em: new Date(),
        })
        .eq("codigo_sku", skuLimpo)
        .select()
        .single();

      if (error) throw error;

      return res.status(200).json({
        status: "sucesso",
        mensagem: `Produto ${skuLimpo} atualizado (Saldo: ${novoSaldo} un.).`,
        dados: data,
      });
    }

    const { data, error } = await supabase
      .from("tb_produtos_estoque")
      .insert([
        {
          codigo_sku: skuLimpo,
          nome_produto: nome_produto.trim(),
          preco: precoNumerico,
          quantidade_disponivel: qtdNumerica,
          localizacao_corredor: (localizacao_corredor || "A1").trim(),
          ativo: true,
        },
      ])
      .select()
      .single();

    if (error) throw error;

    return res.status(201).json({
      status: "sucesso",
      mensagem: "Produto cadastrado no estoque!",
      dados: data,
    });
  } catch (error) {
    next(error);
  }
};

// GET /estoque - Listar apenas produtos ativos
exports.listarEstoque = async (req, res, next) => {
  try {
    const { nome, corredor } = req.query;
    let query = supabase
      .from("tb_produtos_estoque")
      .select("*")
      .eq("ativo", true)
      .order("codigo_sku", { ascending: true });

    if (nome) query = query.ilike("nome_produto", `%${nome}%`);
    if (corredor) query = query.ilike("localizacao_corredor", `%${corredor}%`);

    const { data, error } = await query;
    if (error) throw error;

    return res.status(200).json({ status: "sucesso", dados: data });
  } catch (error) {
    next(error);
  }
};

// GET /estoque/:sku
exports.consultarEstoquePorSku = async (req, res, next) => {
  try {
    const sku = req.params.sku.trim().toUpperCase();
    const { data, error } = await supabase
      .from("tb_produtos_estoque")
      .select("*")
      .eq("codigo_sku", sku)
      .eq("ativo", true)
      .single();

    if (error || !data) {
      return res
        .status(404)
        .json({ status: "erro", mensagem: "Produto não encontrado." });
    }

    return res.status(200).json({ status: "sucesso", dados: data });
  } catch (error) {
    next(error);
  }
};

// PUT /estoque/:sku
exports.atualizarEstoque = async (req, res, next) => {
  try {
    const sku = req.params.sku.trim().toUpperCase();
    const { nome_produto, preco, quantidade_disponivel, localizacao_corredor } =
      req.body;

    const campos = { atualizado_em: new Date() };
    if (nome_produto !== undefined) campos.nome_produto = nome_produto.trim();
    if (preco !== undefined) campos.preco = Number(preco);
    if (quantidade_disponivel !== undefined)
      campos.quantidade_disponivel = Number(quantidade_disponivel);
    if (localizacao_corredor !== undefined)
      campos.localizacao_corredor = localizacao_corredor.trim();

    const { data, error } = await supabase
      .from("tb_produtos_estoque")
      .update(campos)
      .eq("codigo_sku", sku)
      .select()
      .single();

    if (error || !data) {
      return res
        .status(404)
        .json({ status: "erro", mensagem: "Produto não encontrado." });
    }

    return res.status(200).json({
      status: "sucesso",
      mensagem: "Produto atualizado com sucesso.",
      dados: data,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /estoque/:sku - Soft Delete (preserva histórico de pedidos antigos)
exports.deletarEstoque = async (req, res, next) => {
  try {
    const sku = req.params.sku.trim().toUpperCase();

    const { data, error } = await supabase
      .from("tb_produtos_estoque")
      .update({ ativo: false, atualizado_em: new Date() })
      .eq("codigo_sku", sku)
      .select()
      .single();

    if (error || !data) {
      return res
        .status(404)
        .json({ status: "erro", mensagem: "Produto não encontrado." });
    }

    return res.status(200).json({
      status: "sucesso",
      mensagem: `Produto ${sku} removido da listagem com sucesso.`,
    });
  } catch (error) {
    next(error);
  }
};

// POST /pedidos - Cria pedido PENDENTE sem subtrair do estoque geral
exports.criarPedido = async (req, res, next) => {
  try {
    const { codigo_sku, quantidade, valor_total } = req.body;
    const cliente_id = req.usuario.id;

    if (
      !codigo_sku ||
      typeof quantidade !== "number" ||
      quantidade <= 0 ||
      typeof valor_total !== "number" ||
      valor_total <= 0
    ) {
      return res.status(400).json({
        status: "erro",
        mensagem:
          "Informe o produto, uma quantidade maior que zero e o valor total.",
      });
    }

    const skuLimpo = codigo_sku.trim().toUpperCase();

    const { data: produto, error: erroBusca } = await supabase
      .from("tb_produtos_estoque")
      .select("*")
      .eq("codigo_sku", skuLimpo)
      .eq("ativo", true)
      .single();

    if (erroBusca || !produto) {
      return res.status(404).json({
        status: "erro",
        mensagem: "Produto não encontrado ou inativo.",
      });
    }

    const { data: pedido, error: erroPedido } = await supabase
      .from("tb_pedidos")
      .insert([
        {
          cliente_id,
          codigo_sku: skuLimpo,
          quantidade,
          valor_total,
          status: "PENDENTE",
        },
      ])
      .select()
      .single();

    if (erroPedido) throw erroPedido;

    return res.status(201).json({
      status: "sucesso",
      mensagem: `Pedido de ${quantidade} un. (${skuLimpo}) enviado para autorização!`,
      pedido,
    });
  } catch (error) {
    next(error);
  }
};

// GET /pedidos - Listar pedidos
exports.listarMeusPedidos = async (req, res, next) => {
  try {
    const perfil = (req.usuario.perfil || "CLIENTE").toUpperCase();
    let query = supabase
      .from("tb_pedidos")
      .select("*")
      .order("id", { ascending: false });

    if (perfil !== "AUTORIZADOR") {
      query = query.eq("cliente_id", req.usuario.id);
    }

    const { data, error } = await query;
    if (error) throw error;

    return res.status(200).json({ status: "sucesso", dados: data });
  } catch (error) {
    next(error);
  }
};

// PATCH /pedidos/:id/aprovar - Autorizador libera pedido para o Meu Estoque
exports.aprovarParaMeuEstoque = async (req, res, next) => {
  try {
    const { id } = req.params;

    const { data: pedido, error: erroBusca } = await supabase
      .from("tb_pedidos")
      .select("*")
      .eq("id", id)
      .single();

    if (erroBusca || !pedido) {
      return res
        .status(404)
        .json({ status: "erro", mensagem: "Pedido não encontrado." });
    }

    if (pedido.status !== "PENDENTE") {
      return res.status(400).json({
        status: "erro",
        mensagem: "Este pedido já foi avaliado anteriormente.",
      });
    }

    const { error: erroUpdate } = await supabase
      .from("tb_pedidos")
      .update({ status: "CONFIRMADO" })
      .eq("id", id);

    if (erroUpdate) throw erroUpdate;

    return res.status(200).json({
      status: "sucesso",
      mensagem: `Pedido #${id} autorizado! ${pedido.quantidade} un. de ${pedido.codigo_sku} adicionada(s) ao Meu Estoque.`,
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /pedidos/:id/cancelar - Cancela ou recusa o pedido
exports.cancelarPedido = async (req, res, next) => {
  try {
    const { id } = req.params;
    const perfil = (req.usuario.perfil || "CLIENTE").toUpperCase();

    const { data: pedido, error: erroBusca } = await supabase
      .from("tb_pedidos")
      .select("*")
      .eq("id", id)
      .single();

    if (erroBusca || !pedido) {
      return res
        .status(404)
        .json({ status: "erro", mensagem: "Pedido não encontrado." });
    }

    if (perfil !== "AUTORIZADOR" && pedido.cliente_id !== req.usuario.id) {
      return res.status(403).json({
        status: "erro",
        mensagem: "Você não tem permissão para cancelar este pedido.",
      });
    }

    if (pedido.status !== "PENDENTE") {
      return res.status(400).json({
        status: "erro",
        mensagem: "Apenas pedidos pendentes podem ser cancelados ou recusados.",
      });
    }

    const { error } = await supabase
      .from("tb_pedidos")
      .update({ status: "CANCELADO" })
      .eq("id", id);

    if (error) throw error;

    return res.status(200).json({
      status: "sucesso",
      mensagem: "Pedido cancelado/recusado com sucesso.",
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /pedidos/:id/enviar-estoque - Repõe quantidade parcial ou total no estoque geral
exports.enviarPedidoParaEstoque = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { quantidade_repor } = req.body || {};

    const { data: pedido, error: erroPed } = await supabase
      .from("tb_pedidos")
      .select("*")
      .eq("id", id)
      .single();

    if (erroPed || !pedido) {
      return res
        .status(404)
        .json({ status: "erro", mensagem: "Pedido não encontrado." });
    }

    if (pedido.status !== "CONFIRMADO") {
      return res.status(400).json({
        status: "erro",
        mensagem: "Este pedido não está disponível no Meu Estoque.",
      });
    }

    const qtdDisponivelNoPedido = Number(pedido.quantidade || 0);
    const qtdRepor =
      quantidade_repor !== undefined && Number(quantidade_repor) > 0
        ? Math.min(Number(quantidade_repor), qtdDisponivelNoPedido)
        : qtdDisponivelNoPedido;

    const { data: produto } = await supabase
      .from("tb_produtos_estoque")
      .select("quantidade_disponivel")
      .eq("codigo_sku", pedido.codigo_sku)
      .single();

    const novoSaldo = Number(produto?.quantidade_disponivel || 0) + qtdRepor;

    await supabase
      .from("tb_produtos_estoque")
      .update({ quantidade_disponivel: novoSaldo, atualizado_em: new Date() })
      .eq("codigo_sku", pedido.codigo_sku);

    const restante = qtdDisponivelNoPedido - qtdRepor;

    if (restante > 0) {
      const valorUnitario =
        Number(pedido.valor_total || 0) / qtdDisponivelNoPedido;

      await supabase
        .from("tb_pedidos")
        .update({
          quantidade: restante,
          valor_total: Number((valorUnitario * restante).toFixed(2)),
        })
        .eq("id", id);

      await supabase.from("tb_pedidos").insert([
        {
          cliente_id: pedido.cliente_id,
          codigo_sku: pedido.codigo_sku,
          quantidade: qtdRepor,
          valor_total: Number((valorUnitario * qtdRepor).toFixed(2)),
          status: "EM_ESTOQUE",
        },
      ]);
    } else {
      await supabase
        .from("tb_pedidos")
        .update({ status: "EM_ESTOQUE" })
        .eq("id", id);
    }

    return res.status(200).json({
      status: "sucesso",
      mensagem: `${qtdRepor} un. de ${pedido.codigo_sku} enviada(s) para repor o estoque!`,
    });
  } catch (error) {
    next(error);
  }
};
