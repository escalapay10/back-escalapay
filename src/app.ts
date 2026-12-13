import express from "express";
import cors from "cors";
import errorHandler from "./middleware/errorHandler.js";
import authRoutes from "./modules/auth/routes/auth.routes.js";
import walletRoutes from "./modules/wallet/routes/wallet.routes.js";
import ratesRoutes from "./modules/rates/routes/rates.routes.js";
import quoteRoutes from "./modules/quotes/routes/quote.routes.js";
import transactionRoutes from "./modules/wallet/routes/transaction.routes.js";
import chatRoutes from "./modules/chat/routes/chat.routes.js";

const app = express();

// Configuración de CORS para frontend local y despliegues Vercel.
app.use(
  cors({
    origin: (origin, callback) => {
      // Permite solicitudes sin Origin, como herramientas de backend.
      if (!origin) {
        return callback(null, true);
      }

      const isLocal = origin === "http://localhost:5173";

      const isProduction =
        origin === "https://frontend-escalapay.vercel.app";

      if (isLocal || isProduction) {
        return callback(null, true);
      }

      return callback(new Error("Origin not allowed by CORS"));
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type"],
  })
);

app.use(express.json());

// Verificación del estado de la API.
app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    message: "Escala Pay API is running",
  });
});

// Rutas de autenticación.
app.use("/api/auth", authRoutes);

// Rutas de billetera, depósitos y retiros.
app.use("/api", walletRoutes);

// Rutas de tasas de cambio.
app.use("/api/rates", ratesRoutes);

// Rutas de cotizaciones.
app.use("/api/quotes", quoteRoutes);

// Rutas de transacciones y movimientos.
app.use("/api/transactions", transactionRoutes);
app.use("/api/chat", chatRoutes);

// Middleware global de errores.
app.use(errorHandler);

export default app;