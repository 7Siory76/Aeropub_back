const db = require('../config/db');
const JournalNotificationModel = require('./journalNotificationModel');

class ZoneModel {
  static async getAll() {
    const query = `
      SELECT 
        zt.id,
        zt.nom_zone,
        zt.nom_zone AS type_zone,
        zt.nom_zone AS nom_lieu,
        zt.id_aeroport,
        zt.id_perimetre,
        aero.nom AS nom_aeroport,
        peri.nom AS nom_perimetre,
        CONCAT(aero.nom, ' (', peri.nom, ')') AS designation_complete
      FROM Zone_Terminal zt
      LEFT JOIN Aeroport aero ON zt.id_aeroport = aero.id
      LEFT JOIN Perimetre peri ON zt.id_perimetre = peri.id
      ORDER BY zt.id ASC
    `;
    const { rows } = await db.query(query);
    return rows;
  }

  static async getById(id) {
    const query = `
      SELECT 
        zt.id,
        zt.nom_zone,
        zt.nom_zone AS type_zone,
        zt.nom_zone AS nom_lieu,
        zt.id_aeroport,
        zt.id_perimetre,
        aero.nom AS nom_aeroport,
        peri.nom AS nom_perimetre
      FROM Zone_Terminal zt
      LEFT JOIN Aeroport aero ON zt.id_aeroport = aero.id
      LEFT JOIN Perimetre peri ON zt.id_perimetre = peri.id
      WHERE zt.id = $1
    `;
    const { rows } = await db.query(query, [id]);
    return rows[0];
  }

  static async create({ nom_zone, type_zone, id_aeroport, id_perimetre }) {
    const finalNom = nom_zone || type_zone;
    const query = `
      INSERT INTO Zone_Terminal (nom_zone, id_aeroport, id_perimetre)
      VALUES ($1, $2, $3)
      RETURNING *
    `;
    const values = [finalNom, parseInt(id_aeroport || 1, 10), parseInt(id_perimetre || 1, 10)];
    const { rows } = await db.query(query, values);
    const created = await this.getById(rows[0].id);

    await JournalNotificationModel.logAction({
      categorie_action: 'CREATION',
      entite_concernee: 'ZONE',
      reference_entite: String(created.id),
      valeur_apres: created,
      message_notification: `Nouvelle zone "${created.nom_zone}" (ID: ${created.id}) créée.`
    });

    return created;
  }

  static async update(id, { nom_zone, type_zone, id_aeroport, id_perimetre }) {
    const finalNom = nom_zone || type_zone;
    const query = `
      UPDATE Zone_Terminal
      SET nom_zone = COALESCE($1, nom_zone),
          id_aeroport = COALESCE($2, id_aeroport),
          id_perimetre = COALESCE($3, id_perimetre)
      WHERE id = $4
      RETURNING *
    `;
    const values = [
      finalNom || null,
      id_aeroport ? parseInt(id_aeroport, 10) : null,
      id_perimetre ? parseInt(id_perimetre, 10) : null,
      id
    ];
    const { rows } = await db.query(query, values);
    const updated = await this.getById(id);

    await JournalNotificationModel.logAction({
      categorie_action: 'MODIFICATION',
      entite_concernee: 'ZONE',
      reference_entite: String(id),
      valeur_apres: updated,
      message_notification: `Mise à jour de la zone "${updated.nom_zone}" (ID: ${id}).`
    });

    return updated;
  }

  static async delete(id) {
    const current = await this.getById(id);
    if (!current) {
      const error = new Error(`Zone introuvable avec l'identifiant ${id}.`);
      error.statusCode = 404;
      throw error;
    }

    // Vérifier si des supports publicitaires sont rattachés à cette zone
    const supportCheck = await db.query('SELECT COUNT(*) FROM Support WHERE id_zone = $1', [id]);
    const supportCount = parseInt(supportCheck.rows[0].count, 10);
    if (supportCount > 0) {
      const error = new Error(`Impossible de supprimer la zone "${current.nom_zone}" car ${supportCount} support(s) y sont rattaché(s).`);
      error.statusCode = 400;
      throw error;
    }

    const { rows } = await db.query('DELETE FROM Zone_Terminal WHERE id = $1 RETURNING *', [id]);

    await JournalNotificationModel.logAction({
      categorie_action: 'SUPPRESSION',
      entite_concernee: 'ZONE',
      reference_entite: String(id),
      valeur_apres: current,
      message_notification: `Suppression de la zone "${current?.nom_zone || id}".`
    });

    return rows[0];
  }

  // --- Référentiels Aéroports & Périmètres ---
  static async getAllAeroports() {
    const { rows } = await db.query('SELECT id, nom FROM Aeroport ORDER BY nom ASC');
    return rows;
  }

  static async createAeroport({ nom }) {
    if (!nom || !String(nom).trim()) {
      const error = new Error("Le nom de l'aéroport est obligatoire.");
      error.statusCode = 400;
      throw error;
    }
    const cleanNom = String(nom).trim();
    const check = await db.query('SELECT id FROM Aeroport WHERE LOWER(nom) = LOWER($1)', [cleanNom]);
    if (check.rows.length > 0) {
      const error = new Error(`L'aéroport « ${cleanNom} » existe déjà.`);
      error.statusCode = 409;
      throw error;
    }

    const { rows } = await db.query('INSERT INTO Aeroport (nom) VALUES ($1) RETURNING *', [cleanNom]);
    await db.query("SELECT setval(pg_get_serial_sequence('aeroport', 'id'), COALESCE((SELECT MAX(id) FROM Aeroport), 1));");
    const created = rows[0];

    await JournalNotificationModel.logAction({
      categorie_action: 'CREATION',
      entite_concernee: 'AEROPORT',
      reference_entite: String(created.id),
      valeur_apres: created,
      message_notification: `Nouvel aéroport "${created.nom}" (ID: ${created.id}) créé.`
    });

    return created;
  }

  static async deleteAeroport(id) {
    const numId = parseInt(id, 10);
    const aero = await db.query('SELECT * FROM Aeroport WHERE id = $1', [numId]);
    if (aero.rows.length === 0) {
      const error = new Error(`Aéroport introuvable avec l'identifiant ${id}.`);
      error.statusCode = 404;
      throw error;
    }

    // Vérifier si des zones sont rattachées à cet aéroport
    const zoneCountRes = await db.query('SELECT COUNT(*) FROM Zone_Terminal WHERE id_aeroport = $1', [numId]);
    const zoneCount = parseInt(zoneCountRes.rows[0].count, 10);
    if (zoneCount > 0) {
      const error = new Error(`Impossible de supprimer l'aéroport « ${aero.rows[0].nom} » car ${zoneCount} zone(s) y sont rattachée(s).`);
      error.statusCode = 400;
      throw error;
    }

    const { rows } = await db.query('DELETE FROM Aeroport WHERE id = $1 RETURNING *', [numId]);

    await JournalNotificationModel.logAction({
      categorie_action: 'SUPPRESSION',
      entite_concernee: 'AEROPORT',
      reference_entite: String(numId),
      valeur_apres: rows[0],
      message_notification: `Suppression de l'aéroport "${rows[0].nom}".`
    });

    return rows[0];
  }

  static async getAllPerimetres() {
    const { rows } = await db.query('SELECT id, nom FROM Perimetre ORDER BY nom ASC');
    return rows;
  }

  static async createPerimetre({ nom }) {
    if (!nom || !String(nom).trim()) {
      const error = new Error("Le nom du périmètre est obligatoire.");
      error.statusCode = 400;
      throw error;
    }
    const cleanNom = String(nom).trim();
    const check = await db.query('SELECT id FROM Perimetre WHERE LOWER(nom) = LOWER($1)', [cleanNom]);
    if (check.rows.length > 0) {
      const error = new Error(`Le périmètre « ${cleanNom} » existe déjà.`);
      error.statusCode = 409;
      throw error;
    }

    const { rows } = await db.query('INSERT INTO Perimetre (nom) VALUES ($1) RETURNING *', [cleanNom]);
    await db.query("SELECT setval(pg_get_serial_sequence('perimetre', 'id'), COALESCE((SELECT MAX(id) FROM Perimetre), 1));");
    const created = rows[0];

    await JournalNotificationModel.logAction({
      categorie_action: 'CREATION',
      entite_concernee: 'PERIMETRE',
      reference_entite: String(created.id),
      valeur_apres: created,
      message_notification: `Nouveau périmètre "${created.nom}" (ID: ${created.id}) créé.`
    });

    return created;
  }

  static async deletePerimetre(id) {
    const numId = parseInt(id, 10);
    const peri = await db.query('SELECT * FROM Perimetre WHERE id = $1', [numId]);
    if (peri.rows.length === 0) {
      const error = new Error(`Périmètre introuvable avec l'identifiant ${id}.`);
      error.statusCode = 404;
      throw error;
    }

    // Vérifier si des zones sont rattachées à ce périmètre
    const zoneCountRes = await db.query('SELECT COUNT(*) FROM Zone_Terminal WHERE id_perimetre = $1', [numId]);
    const zoneCount = parseInt(zoneCountRes.rows[0].count, 10);
    if (zoneCount > 0) {
      const error = new Error(`Impossible de supprimer le périmètre « ${peri.rows[0].nom} » car ${zoneCount} zone(s) y sont rattachée(s).`);
      error.statusCode = 400;
      throw error;
    }

    const { rows } = await db.query('DELETE FROM Perimetre WHERE id = $1 RETURNING *', [numId]);

    await JournalNotificationModel.logAction({
      categorie_action: 'SUPPRESSION',
      entite_concernee: 'PERIMETRE',
      reference_entite: String(numId),
      valeur_apres: rows[0],
      message_notification: `Suppression du périmètre "${rows[0].nom}".`
    });

    return rows[0];
  }
}

module.exports = ZoneModel;
