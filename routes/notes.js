const express = require('express');
const pool = require('../db');
const requireAuth = require('../middleware/auth');

const router = express.Router();

// Protect every route in this router with JWT authentication.
router.use(requireAuth);

function parseNoteId(rawId) {
  if (!/^\d+$/.test(rawId)) {
    return null;
  }
  const id = Number(rawId);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validateNoteInput(body) {
  const { title, content } = body || {};
  if (typeof title !== 'string' || !title.trim()) {
    return { error: 'Title is required' };
  }
  if (typeof content !== 'string') {
    return { error: 'Content must be a string' };
  }
  return { title: title.trim(), content };
}

router.post('/', async (req, res, next) => {
  try {
    const validated = validateNoteInput(req.body);
    if (validated.error) {
      return res.status(400).json({ error: validated.error });
    }

    const result = await pool.query(
      `INSERT INTO notes (user_id, title, content)
       VALUES ($1, $2, $3)
       RETURNING id, user_id, title, content, created_at, updated_at`,
      [req.userId, validated.title, validated.content]
    );

    return res.status(201).json({ note: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, user_id, title, content, created_at, updated_at
       FROM notes
       WHERE user_id = $1
       ORDER BY updated_at DESC, id DESC`,
      [req.userId]
    );

    return res.status(200).json({ notes: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const noteId = parseNoteId(req.params.id);
    if (!noteId) {
      return res.status(400).json({ error: 'Invalid note id' });
    }

    // Filter by both note id and user_id so users cannot read others' notes.
    const result = await pool.query(
      `SELECT id, user_id, title, content, created_at, updated_at
       FROM notes
       WHERE id = $1 AND user_id = $2`,
      [noteId, req.userId]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Note not found' });
    }

    return res.status(200).json({ note: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const noteId = parseNoteId(req.params.id);
    if (!noteId) {
      return res.status(400).json({ error: 'Invalid note id' });
    }

    const validated = validateNoteInput(req.body);
    if (validated.error) {
      return res.status(400).json({ error: validated.error });
    }

    const result = await pool.query(
      `UPDATE notes
       SET title = $1, content = $2, updated_at = NOW()
       WHERE id = $3 AND user_id = $4
       RETURNING id, user_id, title, content, created_at, updated_at`,
      [validated.title, validated.content, noteId, req.userId]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Note not found' });
    }

    return res.status(200).json({ note: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const noteId = parseNoteId(req.params.id);
    if (!noteId) {
      return res.status(400).json({ error: 'Invalid note id' });
    }

    const result = await pool.query(
      `DELETE FROM notes
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [noteId, req.userId]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Note not found' });
    }

    return res.status(200).json({ message: 'Note deleted' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
