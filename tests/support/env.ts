// Variables de entorno de prueba. Se importa PRIMERO en cada prueba: los módulos
// del servidor leen JWT_SECRET y las variables del OTP al cargarse, y estos
// valores (falsos) evitan depender del .env real o de secretos verdaderos.
process.env.JWT_SECRET = "test-only-secret-not-used-anywhere-else";
process.env.OTP_EMAIL = "otp-tests@example.test";
process.env.OTP_PASSWORD = "otp-tests-password";
process.env.OTP_URL = "http://localhost:9";
process.env.NODE_ENV = "test";
