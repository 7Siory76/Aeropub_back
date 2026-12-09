const express = require('express');
const router = express.Router();
const ZoneController = require('../controllers/zoneController');

router.get('/', ZoneController.getAll);
router.get('/aeroports', ZoneController.getAllAeroports);
router.post('/aeroports', ZoneController.createAeroport);
router.delete('/aeroports/:id', ZoneController.deleteAeroport);

router.get('/perimetres', ZoneController.getAllPerimetres);
router.post('/perimetres', ZoneController.createPerimetre);
router.delete('/perimetres/:id', ZoneController.deletePerimetre);

router.get('/:id', ZoneController.getById);
router.post('/', ZoneController.create);
router.put('/:id', ZoneController.update);
router.delete('/:id', ZoneController.delete);

module.exports = router;
