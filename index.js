const express = require("express");
const cors = require("cors");
require("dotenv").config();

// Importações do Swagger e do Middleware de Erros
const swaggerUi = require("swagger-ui-express");
const swaggerDocument = require("./swagger.json");
const errorMiddleware = require("./middlewares/errorMiddleware");

// Importação das rotas separadas
const clienteRoutes = require("./rotas/clienteRoutes");
const estoqueRoutes = require("./rotas/estoqueRoutes");

const app = express();
app.use(cors());
app.use(express.json());

// Rota da documentação interativa
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// Registro das rotas na aplicação
app.use(clienteRoutes);
app.use(estoqueRoutes);

// Middleware global de erros
app.use(errorMiddleware);

const porta = process.env.PORTA || 3010;

app.listen(porta, () => {
  console.log(`Servidor em execução: http://localhost:${porta}`);
  console.log(`Documentação Swagger: http://localhost:${porta}/api-docs`);
});
