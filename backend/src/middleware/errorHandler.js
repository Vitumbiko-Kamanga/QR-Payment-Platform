function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const statusCode = Number(error.statusCode || error.status);

  const validStatusCode =
    Number.isInteger(statusCode) &&
    statusCode >= 400 &&
    statusCode <= 599;

  const status = validStatusCode ? statusCode : 500;

  let message = "An unexpected server error occurred.";

  if (error.type === "entity.parse.failed") {
    message = "Invalid JSON in request body.";
  } else if (status < 500 && error.message) {
    message = error.message;
  }

  console.error("Application error:", error.message);

  const response = {
    success: false,
    message,
  };

  if (process.env.NODE_ENV === "development") {
    response.stack = error.stack;
  }

  res.status(status).json(response);
}

export { errorHandler };