const pool = require('../config/db');

// Get all orders
exports.getAllOrders = async (req, res) => {
  const client = await pool.connect();
  try {
    const result = await client.query(`
      SELECT o.*, 
             c.name as crop_name, c.type as crop_type, c.price as crop_price,
             u.name as client_name, u.email as client_email, u.phone as client_phone,
             f.name as farmer_name
      FROM orders o
      LEFT JOIN crops c ON o.crop_id = c.id
      LEFT JOIN users u ON o.client_id = u.id
      LEFT JOIN users f ON c.farmer_id = f.id
      ORDER BY o.created_at DESC
    `);
    res.json({ orders: result.rows, total: result.rows.length });
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};

// Get order by ID
exports.getOrderById = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const result = await client.query(`
      SELECT o.*, 
             c.name as crop_name, c.type as crop_type, c.price as crop_price,
             u.name as client_name, u.email as client_email, u.phone as client_phone,
             f.name as farmer_name, f.email as farmer_email
      FROM orders o
      LEFT JOIN crops c ON o.crop_id = c.id
      LEFT JOIN users u ON o.client_id = u.id
      LEFT JOIN users f ON c.farmer_id = f.id
      WHERE o.id = $1
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }

    res.json({ order: result.rows[0] });
  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};

// Get orders by client
exports.getOrdersByClient = async (req, res) => {
  const client = await pool.connect();
  try {
    const clientId = req.user.role === 'client' ? req.user.id : req.params.clientId;
    
    const result = await client.query(`
      SELECT o.*, 
             c.name as crop_name, c.type as crop_type, c.price as crop_price,
             f.name as farmer_name, f.phone as farmer_phone
      FROM orders o
      LEFT JOIN crops c ON o.crop_id = c.id
      LEFT JOIN users f ON c.farmer_id = f.id
      WHERE o.client_id = $1
      ORDER BY o.created_at DESC
    `, [clientId]);

    res.json({ orders: result.rows, total: result.rows.length });
  } catch (error) {
    console.error('Get client orders error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};

// Get orders for farmer's crops
exports.getOrdersByFarmer = async (req, res) => {
  const client = await pool.connect();
  try {
    const farmerId = req.user.role === 'farmer' ? req.user.id : req.params.farmerId;
    
    const result = await client.query(`
      SELECT o.*, 
             c.name as crop_name, c.type as crop_type, c.price as crop_price,
             u.name as client_name, u.email as client_email, u.phone as client_phone
      FROM orders o
      LEFT JOIN crops c ON o.crop_id = c.id
      LEFT JOIN users u ON o.client_id = u.id
      WHERE c.farmer_id = $1
      ORDER BY o.created_at DESC
    `, [farmerId]);

    res.json({ orders: result.rows, total: result.rows.length });
  } catch (error) {
    console.error('Get farmer orders error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};

// Create order
exports.createOrder = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { crop_id, quantity, delivery_address } = req.body;
    const client_id = req.user.id;

    // Validation
    if (!crop_id || !quantity || !delivery_address) {
      return res.status(400).json({ message: 'Please provide all required fields' });
    }

    // Check if crop exists and is available
    const cropResult = await client.query(
      'SELECT * FROM crops WHERE id = $1 AND status = $2',
      [crop_id, 'available']
    );

    if (cropResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Crop not found or not available' });
    }

    const crop = cropResult.rows[0];

    // Check if enough quantity available
    if (crop.quantity < quantity) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: `Only ${crop.quantity} units available` });
    }

    // Calculate total price
    const total_price = crop.price * quantity;

    // Create order
    const orderResult = await client.query(
      `INSERT INTO orders (crop_id, client_id, quantity, total_price, delivery_address)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [crop_id, client_id, quantity, total_price, delivery_address]
    );

    // Update crop quantity
    const newQuantity = crop.quantity - quantity;
    const newStatus = newQuantity === 0 ? 'sold' : 'available';
    
    await client.query(
      'UPDATE crops SET quantity = $1, status = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3',
      [newQuantity, newStatus, crop_id]
    );

    await client.query('COMMIT');

    res.status(201).json({
      message: 'Order placed successfully',
      order: orderResult.rows[0]
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create order error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};

// Update order status
exports.updateOrderStatus = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ message: 'Please provide status' });
    }

    const result = await client.query(
      `UPDATE orders 
       SET status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *`,
      [status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }

    res.json({
      message: 'Order status updated successfully',
      order: result.rows[0]
    });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};

// Cancel order
exports.cancelOrder = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { id } = req.params;

    // Get order details
    const orderResult = await client.query('SELECT * FROM orders WHERE id = $1', [id]);
    
    if (orderResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Order not found' });
    }

    const order = orderResult.rows[0];

    // Check if order can be cancelled
    if (order.status === 'delivered' || order.status === 'cancelled') {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Order cannot be cancelled' });
    }

    // Update order status
    await client.query(
      'UPDATE orders SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      ['cancelled', id]
    );

    // Restore crop quantity
    await client.query(
      `UPDATE crops 
       SET quantity = quantity + $1, status = 'available', updated_at = CURRENT_TIMESTAMP 
       WHERE id = $2`,
      [order.quantity, order.crop_id]
    );

    await client.query('COMMIT');

    res.json({ message: 'Order cancelled successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Cancel order error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};

// Get dashboard statistics
exports.getDashboardStats = async (req, res) => {
  const client = await pool.connect();
  try {
    let stats = {};

    if (req.user.role === 'admin') {
      const usersCount = await client.query('SELECT COUNT(*) FROM users');
      const cropsCount = await client.query('SELECT COUNT(*) FROM crops');
      const ordersCount = await client.query('SELECT COUNT(*) FROM orders');
      const totalRevenue = await client.query('SELECT SUM(total_price) FROM orders WHERE status != $1', ['cancelled']);

      stats = {
        totalUsers: parseInt(usersCount.rows[0].count),
        totalCrops: parseInt(cropsCount.rows[0].count),
        totalOrders: parseInt(ordersCount.rows[0].count),
        totalRevenue: parseFloat(totalRevenue.rows[0].sum) || 0
      };
    } else if (req.user.role === 'farmer') {
      const cropsCount = await client.query('SELECT COUNT(*) FROM crops WHERE farmer_id = $1', [req.user.id]);
      const ordersCount = await client.query(
        'SELECT COUNT(*) FROM orders o JOIN crops c ON o.crop_id = c.id WHERE c.farmer_id = $1',
        [req.user.id]
      );
      const totalRevenue = await client.query(
        `SELECT SUM(o.total_price) FROM orders o 
         JOIN crops c ON o.crop_id = c.id 
         WHERE c.farmer_id = $1 AND o.status != $2`,
        [req.user.id, 'cancelled']
      );

      stats = {
        totalCrops: parseInt(cropsCount.rows[0].count),
        totalOrders: parseInt(ordersCount.rows[0].count),
        totalRevenue: parseFloat(totalRevenue.rows[0].sum) || 0
      };
    } else if (req.user.role === 'client') {
      const ordersCount = await client.query('SELECT COUNT(*) FROM orders WHERE client_id = $1', [req.user.id]);
      const totalSpent = await client.query(
        'SELECT SUM(total_price) FROM orders WHERE client_id = $1 AND status != $2',
        [req.user.id, 'cancelled']
      );

      stats = {
        totalOrders: parseInt(ordersCount.rows[0].count),
        totalSpent: parseFloat(totalSpent.rows[0].sum) || 0
      };
    }

    res.json({ stats });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    client.release();
  }
};