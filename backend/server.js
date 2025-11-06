const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('./database');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Настройка multer для загрузки файлов
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Только изображения разрешены!'));
    }
  }
});

// API эндпоинты для компаний
app.get('/api/companies', (req, res) => {
  try {
    const companies = db.companies.getAll();
    res.json(companies);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/companies/:id', (req, res) => {
  try {
    const company = db.companies.getById(req.params.id);
    if (!company) {
      return res.status(404).json({ error: 'Компания не найдена' });
    }
    res.json(company);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/companies', (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Название компании обязательно' });
    }
    const result = db.companies.create(name, description || '');
    res.status(201).json({ id: result.lastInsertRowid, name, description });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/companies/:id', (req, res) => {
  try {
    db.companies.delete(req.params.id);
    res.json({ message: 'Компания удалена' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API эндпоинты для людей
app.get('/api/people', (req, res) => {
  try {
    const people = db.people.getAll();
    res.json(people);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/people/:id', (req, res) => {
  try {
    const person = db.people.getById(req.params.id);
    if (!person) {
      return res.status(404).json({ error: 'Человек не найден' });
    }
    res.json(person);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/people', upload.single('photo'), async (req, res) => {
  try {
    const { name, region, latitude, longitude } = req.body;

    if (!name || !region) {
      return res.status(400).json({ error: 'Имя и регион обязательны' });
    }

    const photo = req.file ? `/uploads/${req.file.filename}` : null;

    const result = db.people.create(
      name,
      region,
      latitude ? parseFloat(latitude) : null,
      longitude ? parseFloat(longitude) : null,
      photo
    );

    const person = db.people.getById(result.lastInsertRowid);
    res.status(201).json(person);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/people/:id', upload.single('photo'), async (req, res) => {
  try {
    const { name, region, latitude, longitude } = req.body;

    if (!name || !region) {
      return res.status(400).json({ error: 'Имя и регион обязательны' });
    }

    const existingPerson = db.people.getById(req.params.id);
    if (!existingPerson) {
      return res.status(404).json({ error: 'Человек не найден' });
    }

    let photo = existingPerson.photo;

    // Если загружено новое фото, удалить старое
    if (req.file) {
      if (existingPerson.photo) {
        const oldPhotoPath = path.join(__dirname, existingPerson.photo);
        if (fs.existsSync(oldPhotoPath)) {
          fs.unlinkSync(oldPhotoPath);
        }
      }
      photo = `/uploads/${req.file.filename}`;
    }

    db.people.update(
      req.params.id,
      name,
      region,
      latitude ? parseFloat(latitude) : null,
      longitude ? parseFloat(longitude) : null,
      photo
    );

    const updatedPerson = db.people.getById(req.params.id);
    res.json(updatedPerson);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/people/:id', (req, res) => {
  try {
    const person = db.people.getById(req.params.id);
    if (person && person.photo) {
      const photoPath = path.join(__dirname, person.photo);
      if (fs.existsSync(photoPath)) {
        fs.unlinkSync(photoPath);
      }
    }
    db.people.delete(req.params.id);
    res.json({ message: 'Человек удален' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API эндпоинты для пар
app.get('/api/couples', (req, res) => {
  try {
    const companyId = req.query.companyId;
    const couples = companyId
      ? db.couples.getByCompany(companyId)
      : db.couples.getAll();
    res.json(couples);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/couples/:id', (req, res) => {
  try {
    const couple = db.couples.getById(req.params.id);
    if (!couple) {
      return res.status(404).json({ error: 'Пара не найдена' });
    }
    res.json(couple);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/couples', (req, res) => {
  try {
    const { companyId, person1Id, person2Id, color } = req.body;

    if (!companyId || !person1Id || !person2Id) {
      return res.status(400).json({ error: 'Все поля обязательны' });
    }

    const result = db.couples.create(companyId, person1Id, person2Id, color || '#667eea');
    res.status(201).json({ id: result.lastInsertRowid });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/couples/:id/color', (req, res) => {
  try {
    const { color } = req.body;
    if (!color) {
      return res.status(400).json({ error: 'Цвет обязателен' });
    }
    db.couples.updateColor(req.params.id, color);
    res.json({ message: 'Цвет обновлен' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/couples/:id', (req, res) => {
  try {
    db.couples.delete(req.params.id);
    res.json({ message: 'Пара удалена' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Геокодирование (получение координат по названию региона)
app.get('/api/geocode', async (req, res) => {
  try {
    const { query } = req.query;
    if (!query) {
      return res.status(400).json({ error: 'Параметр query обязателен' });
    }

    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5&addressdetails=1`,
      {
        headers: {
          'User-Agent': 'RegionConnectionsApp/1.0'
        }
      }
    );

    if (!response.ok) {
      throw new Error(`Nominatim API error: ${response.status}`);
    }

    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error('Geocoding error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Сервер запущен на http://localhost:${PORT}`);
});
