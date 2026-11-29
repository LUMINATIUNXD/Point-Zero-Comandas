import type { ErrorRequestHandler } from "express";

/**
 * Error personalizado de la aplicación.
 * Permite enviar un mensaje y un código HTTP específico.
 */
export class AppError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;

    Object.setPrototypeOf(this, AppError.prototype);
  }
}

/**
 * Middleware para manejar errores de toda la aplicación.
 */
export const errorHandler: ErrorRequestHandler = (
  error,
  _req,
  res,
  _next
) => {
  console.error("Error:", error);

  // Si el error tiene un código válido, lo usamos.
  // Si no, respondemos con 500.
  const statusCode =
    typeof error?.statusCode === "number"
      ? error.statusCode
      : typeof error?.status === "number"
        ? error.status
        : 500;

  let message = "Ocurrió un error interno en el servidor.";

  if (statusCode >= 400 && statusCode < 500) {
    message = error?.message || "La solicitud no es válida.";
  }

  if (statusCode === 404) {
    message = error?.message || "Recurso no encontrado.";
  }

  if (statusCode === 401) {
    message = error?.message || "No estás autorizado.";
  }

  if (statusCode === 403) {
    message = error?.message || "No tienes permiso para realizar esta acción.";
  }

  if (statusCode === 409) {
    message = error?.message || "El recurso ya existe.";
  }

  res.status(statusCode).json({
    success: false,
    statusCode,
    message,
  });
};