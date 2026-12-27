function getHealth(req, res) {
  res.status(200).json({
    success: true,
    status: "healthy",
    message: "Backend API is operational.",
    timestamp: new Date().toISOString(),
  });
}

export { getHealth };