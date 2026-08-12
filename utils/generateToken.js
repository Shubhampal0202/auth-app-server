const JWT = require("jsonwebtoken");
const secretKey = process.env.JWT_SECRET;
function generateToken(payload, validity) {
  return JWT.sign(payload, secretKey, validity);
}

function verifyToken(token) {
  const decoded = JWT.verify(token, secretKey);
  return decoded;
}
module.exports = { generateToken, verifyToken };
