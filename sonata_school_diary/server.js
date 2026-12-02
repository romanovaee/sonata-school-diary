const express = require('express');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});
// АВТОМАТИЧЕСКОЕ СОЗДАНИЕ ТАБЛИЦ ПРИ СТАРТЕ
async function initDB() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS roles (id SERIAL PRIMARY KEY, code VARCHAR(50) UNIQUE NOT NULL);
      INSERT INTO roles (code) VALUES ('student'), ('teacher'), ('admin') ON CONFLICT (code) DO NOTHING;
      CREATE TABLE IF NOT EXISTS users (id SERIAL PRIMARY KEY, name VARCHAR(255) NOT NULL, email VARCHAR(255) UNIQUE NOT NULL, password_hash VARCHAR(255) NOT NULL, role_id INTEGER REFERENCES roles(id), instrument VARCHAR(100));
      CREATE TABLE IF NOT EXISTS schedule (id SERIAL PRIMARY KEY, day VARCHAR(50) NOT NULL, time VARCHAR(50) NOT NULL, subject VARCHAR(100) NOT NULL, teacher VARCHAR(100) NOT NULL, room VARCHAR(50));
      CREATE TABLE IF NOT EXISTS assignments (id SERIAL PRIMARY KEY, user_id INTEGER REFERENCES users(id), title VARCHAR(255) NOT NULL, subject VARCHAR(100) NOT NULL, due VARCHAR(50), description TEXT, done BOOLEAN DEFAULT FALSE);
      CREATE TABLE IF NOT EXISTS grades (id SERIAL PRIMARY KEY, user_id INTEGER REFERENCES users(id), date VARCHAR(50) NOT NULL, subject VARCHAR(100) NOT NULL, work VARCHAR(255) NOT NULL, grade INTEGER NOT NULL, comment TEXT);
      CREATE TABLE IF NOT EXISTS attendance (id SERIAL PRIMARY KEY, user_id INTEGER REFERENCES users(id), date VARCHAR(50) NOT NULL, subject VARCHAR(100) NOT NULL, teacher VARCHAR(100) NOT NULL, status VARCHAR(50) NOT NULL, comment TEXT);
      CREATE TABLE IF NOT EXISTS user_schedule (id SERIAL PRIMARY KEY, user_id INTEGER REFERENCES users(id), day VARCHAR(50) NOT NULL, time VARCHAR(50) NOT NULL, title VARCHAR(255) NOT NULL);
    `);
    // Создание администратора при первом запуске
const adminEmail = process.env.ADMIN_EMAIL || 'admin@sonata.ru';
const adminPassword = process.env.ADMIN_PASSWORD;

if (adminPassword) {
    const existingAdmin = await pool.query(
        'SELECT id FROM users WHERE email = $1',
        [adminEmail]
    );

    if (existingAdmin.rows.length === 0) {
        const hash = await bcrypt.hash(adminPassword, 10);

        const role = await pool.query(
            "SELECT id FROM roles WHERE code = 'admin'"
        );

        await pool.query(
            `INSERT INTO users (name, email, password_hash, role_id)
             VALUES ($1, $2, $3, $4)`,
            ['Администратор', adminEmail, hash, role.rows[0].id]
        );

        console.log('Администратор создан!');
    }
}
    console.log("Таблицы успешно проверены/созданы!");
  } catch (err) {
    console.error("Ошибка при создании таблиц:", err);
  }
}
initDB();

// РЕГИСТРАЦИЯ
app.post('/api/register', async (req, res) => {
  try {
    const { name, email, password, instrument } = req.body;
    const userExists = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (userExists.rows.length > 0) return res.status(400).json({ error: 'Пользователь уже существует' });
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const roleResult = await pool.query('SELECT id FROM roles WHERE code = $1', ['student']);
    const roleId = roleResult.rows[0].id;
    await pool.query('INSERT INTO users (name, email, password_hash, role_id, instrument) VALUES ($1, $2, $3, $4, $5)', [name, email, passwordHash, roleId, instrument]);
    res.status(201).json({ message: 'Успешная регистрация' });
  } catch (err) { res.status(500).json({ error: 'Ошибка при регистрации' }); }
});

// ВХОД
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        const result = await pool.query(
            `SELECT u.*, r.code AS role_code
             FROM users u
             JOIN roles r ON u.role_id = r.id
             WHERE u.email = $1`,
            [email]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                error: 'Неверная почта или пароль'
            });
        }

        const user = result.rows[0];

        const passwordValid = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordValid) {
            return res.status(401).json({
                error: 'Неверная почта или пароль'
            });
        }

        res.json({
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role_code
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({
            error: 'Ошибка при входе'
        });
    }
});

// ДАННЫЕ
app.get('/api/schedule', async (req, res) => { const r = await pool.query('SELECT * FROM schedule ORDER BY id'); res.json(r.rows); });
app.get('/api/assignments', async (req, res) => { const r = await pool.query('SELECT * FROM assignments ORDER BY id DESC'); res.json(r.rows); });
app.get('/api/grades', async (req, res) => { const r = await pool.query('SELECT * FROM grades ORDER BY id DESC'); res.json(r.rows); });
app.get('/api/attendance', async (req, res) => { const r = await pool.query('SELECT * FROM attendance ORDER BY id DESC'); res.json(r.rows); });

// АДМИН
const checkAdmin = (req, res, next) => {
    if (req.body.email !== 'admin@sonata.ru') return res.status(403).json({ error: 'Доступ запрещен' });
    next();
};
app.post('/api/admin/add-task', checkAdmin, async (req, res) => { try { const { title, subject, due, description } = req.body; await pool.query('INSERT INTO assignments (user_id, title, subject, due, description, done) VALUES ($1, $2, $3, $4, $5, $6)', [1, title, subject, due, description, false]); res.status(201).json({ message: 'OK' }); } catch (err) { res.status(500).json({ error: 'Ошибка' }); } });
app.post('/api/admin/add-grade', checkAdmin, async (req, res) => { try { const { date, subject, work, grade, comment } = req.body; await pool.query('INSERT INTO grades (user_id, date, subject, work, grade, comment) VALUES ($1, $2, $3, $4, $5, $6)', [1, date, subject, work, grade, comment]); res.status(201).json({ message: 'OK' }); } catch (err) { res.status(500).json({ error: 'Ошибка' }); } });
app.post('/api/admin/add-schedule', checkAdmin, async (req, res) => { try { const { day, time, subject, teacher, room } = req.body; await pool.query('INSERT INTO schedule (day, time, subject, teacher, room) VALUES ($1, $2, $3, $4, $5)', [day, time, subject, teacher, room]); res.status(201).json({ message: 'OK' }); } catch (err) { res.status(500).json({ error: 'Ошибка' }); } });
app.post('/api/admin/add-attendance', checkAdmin, async (req, res) => { try { const { date, subject, teacher, status, comment } = req.body; await pool.query('INSERT INTO attendance (user_id, date, subject, teacher, status, comment) VALUES ($1, $2, $3, $4, $5, $6)', [1, date, subject, teacher, status, comment]); res.status(201).json({ message: 'OK' }); } catch (err) { res.status(500).json({ error: 'Ошибка' }); } });
app.delete('/api/admin/:table/:id', checkAdmin, async (req, res) => { const { table, id } = req.params; const allowedTables = ['assignments', 'grades', 'schedule', 'attendance']; if (!allowedTables.includes(table)) return res.status(400).json({ error: 'Неверная таблица' }); try { await pool.query(`DELETE FROM ${table} WHERE id = $1`, [id]); res.json({ message: 'Удалено' }); } catch (err) { res.status(500).json({ error: 'Ошибка при удалении' }); } });

// ЛИЧНОЕ РАСПИСАНИЕ
app.get('/api/user/schedule/:userId', async (req, res) => {
  try { const result = await pool.query('SELECT * FROM user_schedule WHERE user_id = $1 ORDER BY id ASC', [req.params.userId]); res.json(result.rows); } catch (err) { res.status(500).json({ error: 'Ошибка' }); }
});
app.post('/api/user/schedule', async (req, res) => {
  try { const { userId, day, time, title } = req.body; const result = await pool.query('INSERT INTO user_schedule (user_id, day, time, title) VALUES ($1, $2, $3, $4) RETURNING *', [userId, day, time, title]); res.status(201).json(result.rows[0]); } catch (err) { res.status(500).json({ error: 'Ошибка' }); }
});
app.delete('/api/user/schedule/:id', async (req, res) => {
  try { await pool.query('DELETE FROM user_schedule WHERE id = $1', [req.params.id]); res.json({ message: 'Удалено' }); } catch (err) { res.status(500).json({ error: 'Ошибка' }); }
});

// КНОПКА В ЗАДАНИЯХ
app.patch('/api/assignments/:id/toggle', async (req, res) => {
    try { await pool.query('UPDATE assignments SET done = NOT done WHERE id = $1', [req.params.id]); res.json({ message: 'OK' }); } catch (err) { res.status(500).json({ error: 'Ошибка' }); }
});

// ОШИБКИ
app.use((req, res) => res.status(404).sendFile(path.join(__dirname, '404.html')));
app.use((err, req, res, next) => res.status(500).sendFile(path.join(__dirname, '500.html')));

const PORT = process.env.PORT || 3000;

initDB().then(() => {
    app.listen(PORT, () => {
        console.log(`СЕРВЕР РАБОТАЕТ: ${PORT}`);
    });
});