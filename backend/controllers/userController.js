const pool = require('../config/db');
const bcrypt = require('bcryptjs');

// Get all users (Admin only)
exports.getAllUsers = async (req, res) => {
  const client = await pool.connect();
  try {
    const result = await client.query(
      'SELECT id, name, email, role, phone, address, created_at FROM users ORDER BY created_at DESC'
    );
    res.json({ users: result.rows, total: result.rows.length });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};

// Get user by ID
exports.getUserById = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const result = await client.query(
      'SELECT id, name, email, role, phone, address, created_at FROM users WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ user: result.rows[0] });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};

// Create user (Admin only)
exports.createUser = async (req, res) => {
  const client = await pool.connect();
  try {
    const { name, email, password, role, phone, address } = req.body;

    // Validation
    if (!name || !email || !password || !role) {
      return res.status(400).json({ message: 'Please provide all required fields' });
    }

    // Check if user exists
    const userExists = await client.query('SELECT * FROM users WHERE email = $1', [email]);
    if (userExists.rows.length > 0) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user
    const result = await client.query(
      'INSERT INTO users (name, email, password, role, phone, address) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, name, email, role, phone, address, created_at',
      [name, email, hashedPassword, role, phone, address]
    );

    res.status(201).json({
      message: 'User created successfully',
      user: result.rows[0]
    });
  } catch (error) {
    console.error('Create user error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};

// Update user
exports.updateUser = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { name, email, role, phone, address, password } = req.body;

    // Check if user exists
    const userExists = await client.query('SELECT * FROM users WHERE id = $1', [id]);
    if (userExists.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    let updateQuery = 'UPDATE users SET name = $1, email = $2, role = $3, phone = $4, address = $5, updated_at = CURRENT_TIMESTAMP';
    let values = [name, email, role, phone, address];

    // If password is provided, hash and update it
    if (password) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);
      updateQuery += ', password = $6 WHERE id = $7 RETURNING id, name, email, role, phone, address, updated_at';
      values.push(hashedPassword, id);
    } else {
      updateQuery += ' WHERE id = $6 RETURNING id, name, email, role, phone, address, updated_at';
      values.push(id);
    }

    const result = await client.query(updateQuery, values);

    res.json({
      message: 'User updated successfully',
      user: result.rows[0]
    });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};

// Delete user (Admin only)
exports.deleteUser = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;

    // Prevent admin from deleting themselves
    if (parseInt(id) === req.user.id) {
      return res.status(400).json({ message: 'You cannot delete your own account' });
    }

    const result = await client.query('DELETE FROM users WHERE id = $1 RETURNING id', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};

// Get users by role
exports.getUsersByRole = async (req, res) => {
  const client = await pool.connect();
  try {
    const { role } = req.params;
    const result = await client.query(
      'SELECT id, name, email, role, phone, address, created_at FROM users WHERE role = $1 ORDER BY created_at DESC',
      [role]
    );
    res.json({ users: result.rows, total: result.rows.length });
  } catch (error) {
    console.error('Get users by role error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};