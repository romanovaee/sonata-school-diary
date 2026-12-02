const { Client } = require('pg');
require('dotenv').config(); // Если используешь dotenv, или вставь строку подключения прямо сюда

// Вставь сюда свою строку подключения к базе данных
const connectionString = 'postgresql://postgres01:4z51UdDrvmC1AjRTTjcT8Q45byrJnSv4@dpg-dc7ut1l9el5s739afhcg-a/sonata_db_or9r';

const client = new Client({
  connectionString: connectionString,
  ssl: { rejectUnauthorized: false }
});

async function createTables() {
  try {
    await client.connect();
    console.log('Подключение к БД успешно!');

    // Создаем таблицу ролей
    await client.query(`
      CREATE TABLE IF NOT EXISTS roles (
        id SERIAL PRIMARY KEY,
        code VARCHAR(50) UNIQUE NOT NULL
      );
    `);

    // Добавляем базовые роли
    await client.query(`
      INSERT INTO roles (code) VALUES ('student'), ('teacher'), ('admin') ON CONFLICT (code) DO NOTHING;
    `);

    // Создаем таблицу пользователей
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role_id INTEGER REFERENCES roles(id),
        instrument VARCHAR(100)
      );
    `);

    // Создаем таблицу расписания (школьного)
    await client.query(`
      CREATE TABLE IF NOT EXISTS schedule (
        id SERIAL PRIMARY KEY,
        day VARCHAR(50) NOT NULL,
        time VARCHAR(50) NOT NULL,
        subject VARCHAR(100) NOT NULL,
        teacher VARCHAR(100) NOT NULL,
        room VARCHAR(50)
      );
    `);

    // Создаем таблицу заданий
    await client.query(`
      CREATE TABLE IF NOT EXISTS assignments (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        title VARCHAR(255) NOT NULL,
        subject VARCHAR(100) NOT NULL,
        due VARCHAR(50),
        description TEXT,
        done BOOLEAN DEFAULT FALSE
      );
    `);

    // Создаем таблицу оценок
    await client.query(`
      CREATE TABLE IF NOT EXISTS grades (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        date VARCHAR(50) NOT NULL,
        subject VARCHAR(100) NOT NULL,
        work VARCHAR(255) NOT NULL,
        grade INTEGER NOT NULL,
        comment TEXT
      );
    `);

    // Создаем таблицу посещаемости
    await client.query(`
      CREATE TABLE IF NOT EXISTS attendance (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        date VARCHAR(50) NOT NULL,
        subject VARCHAR(100) NOT NULL,
        teacher VARCHAR(100) NOT NULL,
        status VARCHAR(50) NOT NULL,
        comment TEXT
      );
    `);

    // Создаем таблицу личного расписания
    await client.query(`
      CREATE TABLE IF NOT EXISTS user_schedule (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        day VARCHAR(50) NOT NULL,
        time VARCHAR(50) NOT NULL,
        title VARCHAR(255) NOT NULL
      );
    `);

    // Создаем админа по умолчанию (пароль: sonata2026)
    // Хеш для пароля sonata2026 (сгенерирован через bcrypt)
    const adminHash = '$2b$10$wT7p2j4QxZ8n5Z2mQxZ8n.7QxZ8n5Z2mQxZ8n5Z2mQxZ8n5Z2mQxZ8n'; // Заглушка, лучше сгенерировать реальный
    // (Если нужно, я могу дать код, который сгенерирует хеш правильно, но пока пропустим, создадим потом через регистрацию).
    
    console.log('Все таблицы успешно созданы!');
  } catch (err) {
    console.error('Ошибка при создании таблиц:', err);
  } finally {
    await client.end();
  }
}

createTables();