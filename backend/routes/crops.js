const express = require('express');
const router = express.Router();
const {
  getAllCrops,
  getCropById,
  getCropsByFarmer,
  createCrop,
  updateCrop,
  deleteCrop,
  getAvailableCrops
} = require('../controllers/cropController');
const { auth, authorize } = require('../middleware/auth');

router.get('/', auth, getAllCrops);
router.get('/available', auth, getAvailableCrops);
router.get('/farmer/:farmerId', auth, getCropsByFarmer);
router.get('/my-crops', auth, authorize('farmer'), getCropsByFarmer);
router.get('/:id', auth, getCropById);
router.post('/', auth, authorize('farmer', 'admin'), createCrop);
router.put('/:id', auth, authorize('farmer', 'admin'), updateCrop);
router.delete('/:id', auth, authorize('farmer', 'admin'), deleteCrop);

module.exports = router;