const express = require("express");
const clienteController = require("../controllers/clienteController");
const authMiddleware = require("../middlewares/authMiddleware");
const { autenticarToken } = require("../middlewares/authMiddleware");

const auth =
  typeof authMiddleware === "function"
    ? authMiddleware
    : authMiddleware.auth ||
      authMiddleware.autenticar ||
      authMiddleware.verificarToken ||
      Object.values(authMiddleware).find((fn) => typeof fn === "function");

const router = express.Router();

// Rotas públicas de autenticação
router.post("/auth/cadastro", clienteController.cadastrarCliente);
router.post("/auth/login", clienteController.login);

// Rotas protegidas de gerenciamento de clientes
router.get("/clientes/:id", auth, clienteController.obterClientePorId);
router.put("/clientes/:id", auth, clienteController.atualizarCliente);
router.delete("/clientes/:id", auth, clienteController.deletarCliente);

module.exports = router;
