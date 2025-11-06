const API_URL = 'http://localhost:3000/api';

let map;
let selectedCompany = null;
let person1Coords = null;
let person2Coords = null;
let markersLayer;
let linesLayer;
let autocompleteTimeout = null;
let editingCouple = null;
let pickingLocationFor = null; // 1 или 2 - для какого человека выбираем место
let tempMarker = null; // Временный маркер при выборе места

// Инициализация карты
function initMap() {
  map = L.map('map').setView([42.8746, 74.5698], 6);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors',
    maxZoom: 18,
  }).addTo(map);

  markersLayer = L.layerGroup().addTo(map);
  linesLayer = L.layerGroup().addTo(map);

  // Обработчик клика по карте для выбора места
  map.on('click', onMapClick);
}

// Обработчик клика по карте
function onMapClick(e) {
  if (!pickingLocationFor) return;

  const { lat, lng } = e.latlng;

  // Удалить временный маркер если есть
  if (tempMarker) {
    map.removeLayer(tempMarker);
  }

  // Создать новый временный маркер
  tempMarker = L.marker([lat, lng], {
    icon: L.divIcon({
      className: 'temp-marker',
      html: '<div style="background: #9b59b6; width: 30px; height: 30px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 5px rgba(0,0,0,0.3);"></div>',
      iconSize: [30, 30],
      iconAnchor: [15, 15]
    })
  }).addTo(map);

  // Сохранить координаты
  if (pickingLocationFor === 1) {
    person1Coords = { lat, lon: lng };
    document.getElementById('person1-coords-display').innerHTML =
      `✓ Выбрано: ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    document.getElementById('pick-location1-btn').style.background = '#27ae60';
    document.getElementById('pick-location1-btn').textContent = '✓ Место выбрано';
  } else {
    person2Coords = { lat, lon: lng };
    document.getElementById('person2-coords-display').innerHTML =
      `✓ Выбрано: ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    document.getElementById('pick-location2-btn').style.background = '#27ae60';
    document.getElementById('pick-location2-btn').textContent = '✓ Место выбрано';
  }

  // Отключить режим выбора
  setTimeout(() => {
    pickingLocationFor = null;
    map.getContainer().style.cursor = '';
    if (tempMarker) {
      map.removeLayer(tempMarker);
      tempMarker = null;
    }
  }, 500);
}

// Создание кастомной иконки с фотографией
function createPhotoMarker(photoUrl) {
  const imgUrl = photoUrl ? `${API_URL.replace('/api', '')}${photoUrl}` : null;

  if (imgUrl) {
    return L.divIcon({
      className: 'photo-marker',
      html: `<div style="width: 50px; height: 50px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.3); background: white; overflow: hidden;">
        <img src="${imgUrl}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><circle cx=%2250%22 cy=%2250%22 r=%2240%22 fill=%22%23667eea%22/><text x=%2250%22 y=%2260%22 text-anchor=%22middle%22 fill=%22white%22 font-size=%2240%22>👤</text></svg>'">
      </div>`,
      iconSize: [50, 50],
      iconAnchor: [25, 50],
      popupAnchor: [0, -50]
    });
  } else {
    return L.divIcon({
      className: 'default-marker',
      html: '<div style="width: 40px; height: 40px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.3); background: #667eea; display: flex; align-items: center; justify-content: center; font-size: 20px;">👤</div>',
      iconSize: [40, 40],
      iconAnchor: [20, 40],
      popupAnchor: [0, -40]
    });
  }
}

// Добавить небольшое случайное смещение к координатам
function addRandomOffset(lat, lon) {
  const offset = 0.01; // Примерно 1км
  return {
    lat: lat + (Math.random() - 0.5) * offset,
    lon: lon + (Math.random() - 0.5) * offset
  };
}

// Загрузка компаний
async function loadCompanies() {
  try {
    const response = await fetch(`${API_URL}/companies`);
    const companies = await response.json();

    const companiesList = document.getElementById('companies-list');
    companiesList.innerHTML = '';

    companies.forEach(company => {
      const div = document.createElement('div');
      div.className = 'company-item';
      div.innerHTML = `
        <h3>${company.name}</h3>
        <p>${company.description || 'Без описания'}</p>
      `;
      div.onclick = () => selectCompany(company);
      companiesList.appendChild(div);
    });
  } catch (error) {
    console.error('Ошибка загрузки компаний:', error);
    alert('Не удалось загрузить компании');
  }
}

// Выбор компании
async function selectCompany(company) {
  selectedCompany = company;

  document.querySelectorAll('.company-item').forEach(item => {
    item.classList.remove('active');
  });
  event.target.closest('.company-item').classList.add('active');

  document.getElementById('couple-section').style.display = 'block';
  document.getElementById('couples-list-section').style.display = 'block';

  await loadCouples(company.id);
}

// Загрузка пар для компании
async function loadCouples(companyId) {
  try {
    const response = await fetch(`${API_URL}/couples?companyId=${companyId}`);
    const couples = await response.json();

    const couplesList = document.getElementById('couples-list');
    couplesList.innerHTML = '';

    markersLayer.clearLayers();
    linesLayer.clearLayers();

    couples.forEach(couple => {
      const div = document.createElement('div');
      div.className = 'couple-item';
      div.style.borderLeft = `4px solid ${couple.color || '#667eea'}`;
      div.innerHTML = `
        <div class="person">
          ${couple.person1_photo ? `<img src="${API_URL.replace('/api', '')}${couple.person1_photo}" alt="${couple.person1_name}">` : ''}
          <span><strong>${couple.person1_name}</strong> - ${couple.person1_region}</span>
        </div>
        <div class="arrow" style="color: ${couple.color || '#667eea'}">↓↑</div>
        <div class="person">
          ${couple.person2_photo ? `<img src="${API_URL.replace('/api', '')}${couple.person2_photo}" alt="${couple.person2_name}">` : ''}
          <span><strong>${couple.person2_name}</strong> - ${couple.person2_region}</span>
        </div>
        <div style="display: flex; gap: 5px; margin-top: 10px;">
          <button class="btn btn-small" style="background: #3498db; color: white; width: auto; flex: 1;" onclick="editCouple(${couple.id})">Редактировать</button>
          <input type="color" value="${couple.color || '#667eea'}" onchange="updateCoupleColor(${couple.id}, this.value)" style="width: 40px; height: 32px; border: none; cursor: pointer; border-radius: 5px;" title="Изменить цвет">
          <button class="btn btn-small btn-danger" style="width: auto; flex: 1;" onclick="deleteCouple(${couple.id})">Удалить</button>
        </div>
      `;
      couplesList.appendChild(div);

      // Добавить маркеры и линию на карту
      if (couple.person1_lat && couple.person1_lon && couple.person2_lat && couple.person2_lon) {
        // Добавить небольшое смещение для каждого маркера
        const offset1 = addRandomOffset(couple.person1_lat, couple.person1_lon);
        const offset2 = addRandomOffset(couple.person2_lat, couple.person2_lon);

        const marker1 = L.marker([offset1.lat, offset1.lon], {
          icon: createPhotoMarker(couple.person1_photo)
        }).addTo(markersLayer);

        const marker2 = L.marker([offset2.lat, offset2.lon], {
          icon: createPhotoMarker(couple.person2_photo)
        }).addTo(markersLayer);

        marker1.bindPopup(`
          ${couple.person1_photo ? `<img src="${API_URL.replace('/api', '')}${couple.person1_photo}" alt="${couple.person1_name}">` : ''}
          <h3>${couple.person1_name}</h3>
          <p>${couple.person1_region}</p>
        `);

        marker2.bindPopup(`
          ${couple.person2_photo ? `<img src="${API_URL.replace('/api', '')}${couple.person2_photo}" alt="${couple.person2_name}">` : ''}
          <h3>${couple.person2_name}</h3>
          <p>${couple.person2_region}</p>
        `);

        // Линия между регионами с выбранным цветом
        const line = L.polyline(
          [[offset1.lat, offset1.lon], [offset2.lat, offset2.lon]],
          { color: couple.color || '#667eea', weight: 3, opacity: 0.7 }
        ).addTo(linesLayer);

        line.bindPopup(`
          <strong style="color: ${couple.color || '#667eea'}">Связь:</strong><br>
          ${couple.person1_name} (${couple.person1_region})<br>
          ↕<br>
          ${couple.person2_name} (${couple.person2_region})
        `);
      }
    });

    if (couples.length > 0) {
      const bounds = markersLayer.getBounds();
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [50, 50] });
      }
    }
  } catch (error) {
    console.error('Ошибка загрузки пар:', error);
    alert('Не удалось загрузить пары');
  }
}

// Обновление цвета пары
async function updateCoupleColor(coupleId, color) {
  try {
    await fetch(`${API_URL}/couples/${coupleId}/color`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ color })
    });
    await loadCouples(selectedCompany.id);
  } catch (error) {
    console.error('Ошибка обновления цвета:', error);
    alert('Не удалось обновить цвет');
  }
}

// Автокомплит для поиска мест
async function searchPlaces(query, resultsElementId, personNumber) {
  if (query.length < 2) {
    const resultsElement = document.getElementById(resultsElementId);
    resultsElement.classList.remove('show');
    return;
  }

  try {
    const response = await fetch(`${API_URL}/geocode?query=${encodeURIComponent(query)}`);
    const results = await response.json();

    const resultsElement = document.getElementById(resultsElementId);
    resultsElement.innerHTML = '';

    if (results.length === 0) {
      resultsElement.innerHTML = '<div class="autocomplete-item">Ничего не найдено</div>';
      resultsElement.classList.add('show');
      return;
    }

    results.forEach(result => {
      const div = document.createElement('div');
      div.className = 'autocomplete-item';

      div.innerHTML = `
        <div class="location-name">${result.display_name.split(',')[0]}</div>
        <div class="location-type">${result.display_name}</div>
      `;

      div.onclick = () => {
        if (personNumber === 1) {
          person1Coords = { lat: parseFloat(result.lat), lon: parseFloat(result.lon) };
          document.getElementById('person1-region').value = result.display_name;
          document.getElementById('person1-coords-display').innerHTML =
            `✓ ${result.display_name}`;
        } else {
          person2Coords = { lat: parseFloat(result.lat), lon: parseFloat(result.lon) };
          document.getElementById('person2-region').value = result.display_name;
          document.getElementById('person2-coords-display').innerHTML =
            `✓ ${result.display_name}`;
        }

        resultsElement.classList.remove('show');
      };

      resultsElement.appendChild(div);
    });

    resultsElement.classList.add('show');
  } catch (error) {
    console.error('Ошибка поиска:', error);
  }
}

function debounce(func, wait) {
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(autocompleteTimeout);
      func(...args);
    };
    clearTimeout(autocompleteTimeout);
    autocompleteTimeout = setTimeout(later, wait);
  };
}

async function deleteCouple(coupleId) {
  if (!confirm('Вы уверены, что хотите удалить эту пару?')) {
    return;
  }

  try {
    await fetch(`${API_URL}/couples/${coupleId}`, { method: 'DELETE' });
    await loadCouples(selectedCompany.id);
  } catch (error) {
    console.error('Ошибка удаления пары:', error);
    alert('Не удалось удалить пару');
  }
}

async function editCouple(coupleId) {
  try {
    const response = await fetch(`${API_URL}/couples/${coupleId}`);
    const couple = await response.json();

    editingCouple = couple;

    document.getElementById('person1-name').value = couple.person1_name;
    document.getElementById('person1-region').value = couple.person1_region;
    person1Coords = { lat: couple.person1_lat, lon: couple.person1_lon };

    document.getElementById('person2-name').value = couple.person2_name;
    document.getElementById('person2-region').value = couple.person2_region;
    person2Coords = { lat: couple.person2_lat, lon: couple.person2_lon };

    document.getElementById('couple-color').value = couple.color || '#667eea';
    document.getElementById('color-label').textContent = couple.color || '#667eea';

    if (couple.person1_photo) {
      document.getElementById('person1-current-photo').innerHTML =
        `<small>Текущее фото:</small><br><img src="${API_URL.replace('/api', '')}${couple.person1_photo}" style="width: 60px; height: 60px; border-radius: 50%; object-fit: cover;">`;
    }
    if (couple.person2_photo) {
      document.getElementById('person2-current-photo').innerHTML =
        `<small>Текущее фото:</small><br><img src="${API_URL.replace('/api', '')}${couple.person2_photo}" style="width: 60px; height: 60px; border-radius: 50%; object-fit: cover;">`;
    }

    document.getElementById('couple-form-title').textContent = 'Редактировать пару';
    document.getElementById('submit-btn').textContent = 'Сохранить изменения';
    document.getElementById('cancel-edit-btn').style.display = 'block';

    document.getElementById('couple-section').scrollIntoView({ behavior: 'smooth' });
  } catch (error) {
    console.error('Ошибка загрузки пары:', error);
    alert('Не удалось загрузить данные пары');
  }
}

function cancelEdit() {
  editingCouple = null;
  document.getElementById('couple-form').reset();
  document.getElementById('couple-form-title').textContent = 'Добавить пару';
  document.getElementById('submit-btn').textContent = 'Добавить пару';
  document.getElementById('cancel-edit-btn').style.display = 'none';
  document.getElementById('person1-current-photo').innerHTML = '';
  document.getElementById('person2-current-photo').innerHTML = '';
  document.getElementById('person1-coords-display').innerHTML = '';
  document.getElementById('person2-coords-display').innerHTML = '';
  document.getElementById('couple-color').value = '#667eea';
  document.getElementById('color-label').textContent = '#667eea';
  person1Coords = null;
  person2Coords = null;

  // Сбросить кнопки выбора места
  document.getElementById('pick-location1-btn').style.background = '#9b59b6';
  document.getElementById('pick-location1-btn').textContent = '📍 Выбрать на карте';
  document.getElementById('pick-location2-btn').style.background = '#9b59b6';
  document.getElementById('pick-location2-btn').textContent = '📍 Выбрать на карте';
}

// Обработчики событий
document.addEventListener('DOMContentLoaded', () => {
  initMap();
  loadCompanies();

  const modal = document.getElementById('company-modal');
  const addCompanyBtn = document.getElementById('add-company-btn');
  const closeBtn = document.querySelector('.close');

  addCompanyBtn.onclick = () => {
    modal.style.display = 'block';
  };

  closeBtn.onclick = () => {
    modal.style.display = 'none';
  };

  window.onclick = (event) => {
    if (event.target === modal) {
      modal.style.display = 'none';
    }
  };

  document.getElementById('company-form').onsubmit = async (e) => {
    e.preventDefault();

    const name = document.getElementById('company-name').value;
    const description = document.getElementById('company-description').value;

    try {
      await fetch(`${API_URL}/companies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description })
      });

      modal.style.display = 'none';
      document.getElementById('company-form').reset();
      await loadCompanies();
    } catch (error) {
      console.error('Ошибка создания компании:', error);
      alert('Не удалось создать компанию');
    }
  };

  // Обновление метки цвета
  document.getElementById('couple-color').addEventListener('input', (e) => {
    document.getElementById('color-label').textContent = e.target.value;
  });

  // Кнопки выбора места на карте
  document.getElementById('pick-location1-btn').onclick = () => {
    pickingLocationFor = 1;
    map.getContainer().style.cursor = 'crosshair';
    alert('Кликните на карте, чтобы выбрать место для Человека 1');
  };

  document.getElementById('pick-location2-btn').onclick = () => {
    pickingLocationFor = 2;
    map.getContainer().style.cursor = 'crosshair';
    alert('Кликните на карте, чтобы выбрать место для Человека 2');
  };

  // Автокомплит для регионов
  const debouncedSearch1 = debounce((query) => searchPlaces(query, 'autocomplete-results-1', 1), 500);
  const debouncedSearch2 = debounce((query) => searchPlaces(query, 'autocomplete-results-2', 2), 500);

  document.getElementById('person1-region').addEventListener('input', (e) => {
    const query = e.target.value;
    person1Coords = null;
    document.getElementById('person1-coords-display').innerHTML = '';
    debouncedSearch1(query);
  });

  document.getElementById('person2-region').addEventListener('input', (e) => {
    const query = e.target.value;
    person2Coords = null;
    document.getElementById('person2-coords-display').innerHTML = '';
    debouncedSearch2(query);
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.autocomplete-wrapper')) {
      document.querySelectorAll('.autocomplete-results').forEach(el => {
        el.classList.remove('show');
      });
    }
  });

  document.getElementById('cancel-edit-btn').onclick = cancelEdit;

  // Форма создания/редактирования пары
  document.getElementById('couple-form').onsubmit = async (e) => {
    e.preventDefault();

    if (!selectedCompany) {
      alert('Сначала выберите компанию');
      return;
    }

    if (!person1Coords || !person2Coords) {
      alert('Пожалуйста, выберите регионы из списка подсказок или на карте');
      return;
    }

    const formData1 = new FormData();
    formData1.append('name', document.getElementById('person1-name').value);
    formData1.append('region', document.getElementById('person1-region').value);
    formData1.append('latitude', person1Coords.lat);
    formData1.append('longitude', person1Coords.lon);

    const photo1 = document.getElementById('person1-photo').files[0];
    if (photo1) {
      formData1.append('photo', photo1);
    }

    const formData2 = new FormData();
    formData2.append('name', document.getElementById('person2-name').value);
    formData2.append('region', document.getElementById('person2-region').value);
    formData2.append('latitude', person2Coords.lat);
    formData2.append('longitude', person2Coords.lon);

    const photo2 = document.getElementById('person2-photo').files[0];
    if (photo2) {
      formData2.append('photo', photo2);
    }

    const coupleColor = document.getElementById('couple-color').value;

    try {
      if (editingCouple) {
        const response1 = await fetch(`${API_URL}/people/${editingCouple.person1_id}`, {
          method: 'PUT',
          body: formData1
        });
        await response1.json();

        const response2 = await fetch(`${API_URL}/people/${editingCouple.person2_id}`, {
          method: 'PUT',
          body: formData2
        });
        await response2.json();

        // Обновить цвет пары
        await fetch(`${API_URL}/couples/${editingCouple.id}/color`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ color: coupleColor })
        });

        cancelEdit();
      } else {
        const response1 = await fetch(`${API_URL}/people`, {
          method: 'POST',
          body: formData1
        });
        const person1 = await response1.json();

        const response2 = await fetch(`${API_URL}/people`, {
          method: 'POST',
          body: formData2
        });
        const person2 = await response2.json();

        await fetch(`${API_URL}/couples`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            companyId: selectedCompany.id,
            person1Id: person1.id,
            person2Id: person2.id,
            color: coupleColor
          })
        });

        document.getElementById('couple-form').reset();
        document.getElementById('couple-color').value = '#667eea';
        document.getElementById('color-label').textContent = '#667eea';
        document.getElementById('person1-coords-display').innerHTML = '';
        document.getElementById('person2-coords-display').innerHTML = '';
        person1Coords = null;
        person2Coords = null;

        // Сбросить кнопки
        document.getElementById('pick-location1-btn').style.background = '#9b59b6';
        document.getElementById('pick-location1-btn').textContent = '📍 Выбрать на карте';
        document.getElementById('pick-location2-btn').style.background = '#9b59b6';
        document.getElementById('pick-location2-btn').textContent = '📍 Выбрать на карте';
      }

      await loadCouples(selectedCompany.id);
    } catch (error) {
      console.error('Ошибка сохранения пары:', error);
      alert('Не удалось сохранить пару');
    }
  };
});
