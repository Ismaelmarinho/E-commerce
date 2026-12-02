const errorMiddleware = (err, req, res, next) => {
    console.error("Erro capturado:", err);

    const statusCode = err.statusCode || 500; 
    const mensagem = err.mensagem || "Ocorreu um erro interno no servidor";

    return res.status(statusCode).json({
        status: "erro",
        mensagem,
    });
};

module.exports = errorMiddleware;