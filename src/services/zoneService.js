const ZoneModel = require('../models/zoneModel');

class ZoneService {
  static async getAll() {
    return ZoneModel.getAll();
  }

  static async getById(id) {
    const zone = await ZoneModel.getById(id);
    if (!zone) {
      const error = new Error(`Zone introuvable avec l'identifiant ${id}.`);
      error.statusCode = 404;
      throw error;
    }
    return zone;
  }

  static async create(data) {
    return ZoneModel.create(data);
  }

  static async update(id, data) {
    await this.getById(id);
    return ZoneModel.update(id, data);
  }

  static async delete(id) {
    await this.getById(id);
    return ZoneModel.delete(id);
  }

  static async getAllAeroports() {
    return ZoneModel.getAllAeroports();
  }

  static async createAeroport(data) {
    return ZoneModel.createAeroport(data);
  }

  static async deleteAeroport(id) {
    return ZoneModel.deleteAeroport(id);
  }

  static async getAllPerimetres() {
    return ZoneModel.getAllPerimetres();
  }

  static async createPerimetre(data) {
    return ZoneModel.createPerimetre(data);
  }

  static async deletePerimetre(id) {
    return ZoneModel.deletePerimetre(id);
  }
}

module.exports = ZoneService;
