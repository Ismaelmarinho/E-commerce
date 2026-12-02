const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const supabase = require("../config/database");

const JWT_SECRET = process.env.JWT_SECRET || "sua_chave_secreta_jwt";

// POST /auth/cadastro (Nome alinhado com clienteRoutes.js)
exports.cadastrarCliente = async (req, res, next) => {
  try {
    const { nome, email, cpf, senha, perfil } = req.body;

    if (!nome || !email || !cpf || !senha) {
      return res.status(400).json({
        status: "erro",
        mensagem: "Preencha nome, email, cpf e senha.",
      });
    }

    const perfilEscolhido =
      String(perfil || "").toUpperCase() === "AUTORIZADOR"
        ? "AUTORIZADOR"
        : "CLIENTE";

    const senhaHash = await bcrypt.hash(senha, 10);

    const { data, error } = await supabase
      .from("tb_clientes")
      .insert([
        {
          nome: nome.trim(),
          email: email.trim().toLowerCase(),
          cpf: cpf.trim(),
          senha_hash: senhaHash,
          perfil: perfilEscolhido,
        },
      ])
      .select("id, nome, email, cpf, perfil")
      .single();

    if (error) {
      return res.status(400).json({
        status: "erro",
        mensagem: error.message || "Erro ao cadastrar usuário.",
      });
    }

    return res.status(201).json({
      status: "sucesso",
      mensagem: "Usuário cadastrado com sucesso.",
      usuario: data,
    });
  } catch (error) {
    next(error);
  }
};

// POST /auth/login
exports.login = async (req, res, next) => {
  try {
    const { email, senha } = req.body;

    if (!email || !senha) {
      return res.status(400).json({
        status: "erro",
        mensagem: "Informe e-mail e senha.",
      });
    }

    const { data: usuario, error } = await supabase
      .from("tb_clientes")
      .select("*")
      .eq("email", email.trim().toLowerCase())
      .single();

    if (error || !usuario) {
      return res.status(401).json({
        status: "erro",
        mensagem: "E-mail ou senha inválidos.",
      });
    }

    const senhaValida = await bcrypt.compare(
      senha,
      usuario.senha_hash || usuario.senha,
    );

    if (!senhaValida) {
      return res.status(401).json({
        status: "erro",
        mensagem: "E-mail ou senha inválidos.",
      });
    }

    const perfilUsuario = (usuario.perfil || "CLIENTE").toUpperCase();

    const token = jwt.sign(
      {
        id: usuario.id,
        email: usuario.email,
        perfil: perfilUsuario,
      },
      JWT_SECRET,
      { expiresIn: "8h" },
    );

    return res.status(200).json({
      status: "sucesso",
      token,
      perfil: perfilUsuario,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        perfil: perfilUsuario,
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /clientes/:id
exports.obterClientePorId = async (req, res, next) => {
  try {
    const { id } = req.params;

    const { data, error } = await supabase
      .from("tb_clientes")
      .select("id, nome, email, cpf, perfil, criado_em")
      .eq("id", id)
      .single();

    if (error || !data) {
      return res
        .status(404)
        .json({ status: "erro", mensagem: "Cliente não encontrado." });
    }

    return res.status(200).json({ status: "sucesso", dados: data });
  } catch (error) {
    next(error);
  }
};

// PUT /clientes/:id
exports.atualizarCliente = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { nome, email, perfil } = req.body;

    const campos = {};
    if (nome) campos.nome = nome.trim();
    if (email) campos.email = email.trim().toLowerCase();
    if (perfil) {
      campos.perfil =
        String(perfil).toUpperCase() === "AUTORIZADOR"
          ? "AUTORIZADOR"
          : "CLIENTE";
    }

    const { data, error } = await supabase
      .from("tb_clientes")
      .update(campos)
      .eq("id", id)
      .select("id, nome, email, cpf, perfil")
      .single();

    if (error) {
      return res.status(400).json({ status: "erro", mensagem: error.message });
    }

    return res.status(200).json({ status: "sucesso", dados: data });
  } catch (error) {
    next(error);
  }
};

// DELETE /clientes/:id
exports.deletarCliente = async (req, res, next) => {
  try {
    const { id } = req.params;

    const { error } = await supabase.from("tb_clientes").delete().eq("id", id);

    if (error) {
      return res.status(400).json({ status: "erro", mensagem: error.message });
    }

    return res
      .status(200)
      .json({ status: "sucesso", mensagem: "Cliente removido com sucesso." });
  } catch (error) {
    next(error);
  }
};
