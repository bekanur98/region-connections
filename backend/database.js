const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'database.db'));

// Создание таблиц
db.exec(`
  CREATE TABLE IF NOT EXISTS companies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS people (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    region TEXT NOT NULL,
    latitude REAL,
    longitude REAL,
    photo TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS couples (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id INTEGER NOT NULL,
    person1_id INTEGER NOT NULL,
    person2_id INTEGER NOT NULL,
    color TEXT DEFAULT '#667eea',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (person1_id) REFERENCES people(id) ON DELETE CASCADE,
    FOREIGN KEY (person2_id) REFERENCES people(id) ON DELETE CASCADE
  );
`);

// Добавить колонку color если её нет (для существующих баз данных)
try {
  db.exec('ALTER TABLE couples ADD COLUMN color TEXT DEFAULT \'#667eea\'');
} catch (e) {
  // Колонка уже существует
}

// Функции для работы с компаниями
const createCompany = db.prepare('INSERT INTO companies (name, description) VALUES (?, ?)');
const getCompanies = db.prepare('SELECT * FROM companies ORDER BY created_at DESC');
const getCompany = db.prepare('SELECT * FROM companies WHERE id = ?');
const deleteCompany = db.prepare('DELETE FROM companies WHERE id = ?');

// Функции для работы с людьми
const createPerson = db.prepare('INSERT INTO people (name, region, latitude, longitude, photo) VALUES (?, ?, ?, ?, ?)');
const getPerson = db.prepare('SELECT * FROM people WHERE id = ?');
const getAllPeople = db.prepare('SELECT * FROM people');
const updatePerson = db.prepare('UPDATE people SET name = ?, region = ?, latitude = ?, longitude = ?, photo = ? WHERE id = ?');
const deletePerson = db.prepare('DELETE FROM people WHERE id = ?');

// Функции для работы с парами
const createCouple = db.prepare('INSERT INTO couples (company_id, person1_id, person2_id, color) VALUES (?, ?, ?, ?)');
const updateCoupleColor = db.prepare('UPDATE couples SET color = ? WHERE id = ?');
const getCoupleById = db.prepare(`
  SELECT
    couples.id,
    couples.company_id,
    couples.color,
    p1.id as person1_id,
    p1.name as person1_name,
    p1.region as person1_region,
    p1.latitude as person1_lat,
    p1.longitude as person1_lon,
    p1.photo as person1_photo,
    p2.id as person2_id,
    p2.name as person2_name,
    p2.region as person2_region,
    p2.latitude as person2_lat,
    p2.longitude as person2_lon,
    p2.photo as person2_photo
  FROM couples
  JOIN people p1 ON couples.person1_id = p1.id
  JOIN people p2 ON couples.person2_id = p2.id
  WHERE couples.id = ?
`);
const getCouplesByCompany = db.prepare(`
  SELECT
    couples.id,
    couples.company_id,
    couples.color,
    p1.id as person1_id,
    p1.name as person1_name,
    p1.region as person1_region,
    p1.latitude as person1_lat,
    p1.longitude as person1_lon,
    p1.photo as person1_photo,
    p2.id as person2_id,
    p2.name as person2_name,
    p2.region as person2_region,
    p2.latitude as person2_lat,
    p2.longitude as person2_lon,
    p2.photo as person2_photo
  FROM couples
  JOIN people p1 ON couples.person1_id = p1.id
  JOIN people p2 ON couples.person2_id = p2.id
  WHERE couples.company_id = ?
`);
const getAllCouples = db.prepare(`
  SELECT
    couples.id,
    couples.company_id,
    couples.color,
    companies.name as company_name,
    p1.id as person1_id,
    p1.name as person1_name,
    p1.region as person1_region,
    p1.latitude as person1_lat,
    p1.longitude as person1_lon,
    p1.photo as person1_photo,
    p2.id as person2_id,
    p2.name as person2_name,
    p2.region as person2_region,
    p2.latitude as person2_lat,
    p2.longitude as person2_lon,
    p2.photo as person2_photo
  FROM couples
  JOIN people p1 ON couples.person1_id = p1.id
  JOIN people p2 ON couples.person2_id = p2.id
  JOIN companies ON couples.company_id = companies.id
`);
const deleteCouple = db.prepare('DELETE FROM couples WHERE id = ?');

module.exports = {
  db,
  companies: {
    create: (name, description) => createCompany.run(name, description),
    getAll: () => getCompanies.all(),
    getById: (id) => getCompany.get(id),
    delete: (id) => deleteCompany.run(id)
  },
  people: {
    create: (name, region, lat, lon, photo) => createPerson.run(name, region, lat, lon, photo),
    getById: (id) => getPerson.get(id),
    getAll: () => getAllPeople.all(),
    update: (id, name, region, lat, lon, photo) => updatePerson.run(name, region, lat, lon, photo, id),
    delete: (id) => deletePerson.run(id)
  },
  couples: {
    create: (companyId, person1Id, person2Id, color) => createCouple.run(companyId, person1Id, person2Id, color || '#667eea'),
    getById: (id) => getCoupleById.get(id),
    getByCompany: (companyId) => getCouplesByCompany.all(companyId),
    getAll: () => getAllCouples.all(),
    updateColor: (id, color) => updateCoupleColor.run(color, id),
    delete: (id) => deleteCouple.run(id)
  }
};
