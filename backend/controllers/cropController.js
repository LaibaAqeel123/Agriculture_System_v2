const pool = require('../config/db');

// Get all crops
exports.getAllCrops = async (req, res) => {
  const client = await pool.connect();
  try {
    const result = await client.query(`
      SELECT c.*, u.name as farmer_name, u.email as farmer_email, u.phone as farmer_phone
      FROM crops c
      LEFT JOIN users u ON c.farmer_id = u.id
      ORDER BY c.created_at DESC
    `);
    res.json({ crops: result.rows, total: result.rows.length });
  } catch (error) {
    console.error('Get crops error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};

// Get crop by ID
exports.getCropById = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const result = await client.query(`
      SELECT c.*, u.name as farmer_name, u.email as farmer_email, u.phone as farmer_phone
      FROM crops c
      LEFT JOIN users u ON c.farmer_id = u.id
      WHERE c.id = $1
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Crop not found' });
    }

    res.json({ crop: result.rows[0] });
  } catch (error) {
    console.error('Get crop error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};

// Get crops by farmer
exports.getCropsByFarmer = async (req, res) => {
  const client = await pool.connect();
  try {
    const farmerId = req.user.role === 'farmer' ? req.user.id : req.params.farmerId;
    
    const result = await client.query(`
      SELECT c.*, u.name as farmer_name, u.email as farmer_email, u.phone as farmer_phone
      FROM crops c
      LEFT JOIN users u ON c.farmer_id = u.id
      WHERE c.farmer_id = $1
      ORDER BY c.created_at DESC
    `, [farmerId]);

    res.json({ crops: result.rows, total: result.rows.length });
  } catch (error) {
    console.error('Get farmer crops error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};

// Create crop
exports.createCrop = async (req, res) => {
  const client = await pool.connect();
  try {
    const { name, type, quantity, price, location, description, image_url, status } = req.body;
    const farmer_id = req.user.role === 'farmer' ? req.user.id : req.body.farmer_id;

    // Validation
    if (!name || !type || !quantity || !price) {
      return res.status(400).json({ message: 'Please provide all required fields' });
    }

    const result = await client.query(
      `INSERT INTO crops (name, type, quantity, price, farmer_id, location, description, image_url, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [name, type, quantity, price, farmer_id, location, description, image_url, status || 'available']
    );

    res.status(201).json({
      message: 'Crop created successfully',
      crop: result.rows[0]
    });
  } catch (error) {
    console.error('Create crop error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};

// Update crop
exports.updateCrop = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { name, type, quantity, price, location, description, image_url, status } = req.body;

    // Check if crop exists
    const cropExists = await client.query('SELECT * FROM crops WHERE id = $1', [id]);
    if (cropExists.rows.length === 0) {
      return res.status(404).json({ message: 'Crop not found' });
    }

    // If farmer, check ownership
    if (req.user.role === 'farmer' && cropExists.rows[0].farmer_id !== req.user.id) {
      return res.status(403).json({ message: 'You can only update your own crops' });
    }

    const result = await client.query(
      `UPDATE crops 
       SET name = $1, type = $2, quantity = $3, price = $4, location = $5, 
           description = $6, image_url = $7, status = $8, updated_at = CURRENT_TIMESTAMP
       WHERE id = $9
       RETURNING *`,
      [name, type, quantity, price, location, description, image_url, status, id]
    );

    res.json({
      message: 'Crop updated successfully',
      crop: result.rows[0]
    });
  } catch (error) {
    console.error('Update crop error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};

// Delete crop
exports.deleteCrop = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;

    // Check if crop exists
    const cropExists = await client.query('SELECT * FROM crops WHERE id = $1', [id]);
    if (cropExists.rows.length === 0) {
      return res.status(404).json({ message: 'Crop not found' });
    }

    // If farmer, check ownership
    if (req.user.role === 'farmer' && cropExists.rows[0].farmer_id !== req.user.id) {
      return res.status(403).json({ message: 'You can only delete your own crops' });
    }

    await client.query('DELETE FROM crops WHERE id = $1', [id]);

    res.json({ message: 'Crop deleted successfully' });
  } catch (error) {
    console.error('Delete crop error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};

// Get available crops (for clients)
exports.getAvailableCrops = async (req, res) => {
  const client = await pool.connect();
  try {
    const result = await client.query(`
      SELECT c.*, u.name as farmer_name, u.email as farmer_email, u.phone as farmer_phone
      FROM crops c
      LEFT JOIN users u ON c.farmer_id = u.id
      WHERE c.status = 'available' AND c.quantity > 0
      ORDER BY c.created_at DESC
    `);
    res.json({ crops: result.rows, total: result.rows.length });
  } catch (error) {
    console.error('Get available crops error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};