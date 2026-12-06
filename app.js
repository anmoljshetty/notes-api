require('dotenv').config();

const express = require('express');
const authRoutes = require('./routes/auth');
const notesRoutes = require('./routes/notes');
const errorHandler = require('./middleware/errorHandler');

if (!process.env.DATABASE_URL || !process.env.JWT_SECRET) {
  console.error('Missing required env vars: DATABASE_URL and JWT_SECRET');
  process.exit(1);
}

const app = express();

// Parse incoming JSON request bodies into req.body.
app.use(express.json());

app.use(authRoutes);
app.use('/notes', notesRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use(errorHandler);

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

module.exports = app;
