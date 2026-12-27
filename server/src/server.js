import app from './app.js';

// Vercel serverless memanggil default export sebagai handler (req, res).
export default app;

if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}
