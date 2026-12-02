const jwt = require("jsonwebtoken");

function autenticarToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res
      .status(401)
      .json({ status: "erro", mensagem: "Token não fornecido." });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, usuario) => {
    if (err) {
      return res
        .status(403)
        .json({ status: "erro", mensagem: "Token inválido ou expirado." });
    }
    req.usuario = usuario;
    next();
  });
}

function apenasAutorizador(req, res, next) {
  const perfil = (req.usuario?.perfil || "").toUpperCase();
  if (perfil !== "AUTORIZADOR") {
    return res.status(403).json({
      status: "erro",
      mensagem: "Acesso restrito ao perfil AUTORIZADOR.",
    });
  }
  next();
}

module.exports = { autenticarToken, apenasAutorizador };
