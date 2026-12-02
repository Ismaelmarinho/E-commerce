const express = require("express");
const router = express.Router();
const controller = require("../controllers/estoquePedidoController");
const {autenticarToken, apenasAutorizador} = require("../middlewares/authMiddleware");

// Rotas de Estoque
router.post("/estoque", autenticarToken, controller.cadastrarEstoque);
router.get("/estoque", autenticarToken, controller.listarEstoque);
router.get("/estoque/:sku", autenticarToken, controller.consultarEstoquePorSku);
router.put("/estoque/:sku", autenticarToken, controller.atualizarEstoque);
router.delete("/estoque/:sku", autenticarToken, controller.deletarEstoque);

// Rotas de Pedidos e Reposição
router.post("/pedidos", autenticarToken, controller.criarPedido);
router.get("/pedidos", autenticarToken, controller.listarMeusPedidos);
router.patch("/pedidos/:id/aprovar", autenticarToken, apenasAutorizador, controller.aprovarParaMeuEstoque);
router.patch("/pedidos/:id/cancelar", autenticarToken, controller.cancelarPedido);
router.patch("/pedidos/:id/enviar-estoque", autenticarToken, controller.enviarPedidoParaEstoque);

module.exports = router;
