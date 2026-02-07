const express = require('express');
const router = express.Router();
const {
  getAllOrders,
  getOrderById,
  getOrdersByClient,
  getOrdersByFarmer,
  createOrder,
  updateOrderStatus,
  cancelOrder,
  getDashboardStats
} = require('../controllers/orderController');
const { auth, authorize } = require('../middleware/auth');

router.get('/stats/dashboard', auth, getDashboardStats);
router.get('/', auth, authorize('admin', 'broker'), getAllOrders);
router.get('/my-orders', auth, authorize('client'), getOrdersByClient);
router.get('/farmer-orders', auth, authorize('farmer'), getOrdersByFarmer);
router.get('/client/:clientId', auth, getOrdersByClient);
router.get('/farmer/:farmerId', auth, getOrdersByFarmer);
router.get('/:id', auth, getOrderById);
router.post('/', auth, authorize('client'), createOrder);
router.put('/:id/status', auth, authorize('admin', 'broker', 'farmer'), updateOrderStatus);
router.put('/:id/cancel', auth, cancelOrder);

module.exports = router;